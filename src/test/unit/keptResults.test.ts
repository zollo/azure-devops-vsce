import { resetMock } from './vscodeMock';
import { test, beforeEach } from 'node:test';
import * as assert from 'node:assert/strict';
import { QueryProvider } from '../../views/queryProvider';
import { BoardProvider } from '../../views/boardProvider';
import { SprintProvider } from '../../views/sprintProvider';
import { initAzureDevOpsService } from '../../services/azureDevOpsService';

/**
 * The Queries, Boards and Sprints views keep their last results under an error row when a
 * refresh fails (offline, sign-in expired), instead of going blank.
 */

type Handler = (url: string) => unknown;

let orgCounter = 0;

function fakeAuth(handler: { get: Handler; post?: Handler }) {
    const config = {
        organizationUrl: `https://dev.azure.com/kept-${++orgCounter}`,
        defaultProject: 'Proj',
        defaultTeam: 'Team'
    };
    const http = {
        get: async (url: string) => ({ data: handler.get(url) }),
        post: async (url: string) => ({ data: handler.post ? handler.post(url) : {} })
    };
    const auth = {
        isConnected: () => true,
        getAxiosInstance: () => http,
        getConfig: () => config
    };
    return { auth: auth as never, http, config };
}

function networkError(): Error {
    return Object.assign(new Error('connect ETIMEDOUT 150.171.75.16:443'), { code: 'ETIMEDOUT' });
}

function labels(rows: Array<{ label?: unknown }>): string[] {
    return rows.map(row => String(row.label));
}

beforeEach(() => resetMock());

test('Queries keep the last list under an error row when a refresh fails', async () => {
    let fail = false;
    const { auth } = fakeAuth({
        get: () => {
            if (fail) {
                throw networkError();
            }
            return { value: [{ id: 'q1', name: 'My bugs', path: 'Shared/My bugs', isFolder: false }] };
        }
    });
    const provider = new QueryProvider({} as never, auth);

    assert.deepEqual(labels(await provider.getChildren()), ['My bugs']);

    fail = true;
    const rows = await provider.getChildren();
    assert.equal(rows.length, 2);
    assert.match(String(rows[0].label), /^Couldn't load queries: can't reach Azure DevOps \(showing results from just now\)$/);
    assert.equal(rows[1].label, 'My bugs');
});

test('Queries with nothing loaded before show only the error', async () => {
    const { auth } = fakeAuth({ get: () => { throw networkError(); } });
    const provider = new QueryProvider({} as never, auth);
    const rows = await provider.getChildren();
    assert.deepEqual(labels(rows), ["Couldn't load queries: can't reach Azure DevOps"]);
});

test('Boards keep the last boards and column items under error rows when a refresh fails', async () => {
    let fail = false;
    const { auth } = fakeAuth({
        get: (url: string) => {
            if (fail) {
                throw networkError();
            }
            if (url.endsWith('/_apis/work/boards')) {
                return { value: [{ id: 'b1', name: 'Stories' }] };
            }
            if (url.endsWith('/columns')) {
                return { value: [{ id: 'c1', name: 'Active', columnType: 'inProgress', stateMappings: { 'User Story': 'Active' } }] };
            }
            if (url.includes('/_apis/wit/workitems')) {
                return { value: [{ id: 7, fields: { 'System.Title': 'Ship it', 'System.WorkItemType': 'User Story', 'System.State': 'Active' } }] };
            }
            return { value: [] };
        },
        post: () => {
            if (fail) {
                throw networkError();
            }
            return { workItems: [{ id: 7 }] };
        }
    });
    // Team iterations and members aren't needed here; their lookups fail quietly
    initAzureDevOpsService({ getAxiosInstance: () => null, getConfig: () => null });
    const provider = new BoardProvider({} as never, auth);

    const root = await provider.getChildren();
    const board = root.find(row => row.label === 'Stories')!;
    assert.ok(board, 'board row');
    const [column] = await provider.getChildren(board);
    assert.equal(column.label, 'Active');
    assert.deepEqual(labels(await provider.getChildren(column)), ['#7: Ship it']);

    fail = true;
    provider.refresh();
    const rootAfter = labels(await provider.getChildren());
    assert.ok(rootAfter.some(label => /^Couldn't load boards: can't reach Azure DevOps \(showing results from/.test(label)), rootAfter.join(' | '));
    assert.ok(rootAfter.includes('Stories'));

    const columnsAfter = labels(await provider.getChildren(board));
    assert.match(columnsAfter[0], /^Couldn't load board columns: can't reach Azure DevOps \(showing results from/);
    assert.equal(columnsAfter[1], 'Active');

    const itemsAfter = labels(await provider.getChildren(column));
    assert.match(itemsAfter[0], /^Couldn't load work items: can't reach Azure DevOps \(showing results from/);
    assert.equal(itemsAfter[1], '#7: Ship it');
});

test('Sprints keep the last sprints and sprint items under error rows when a refresh fails', async () => {
    let fail = false;
    const connection = fakeAuth({
        get: (url: string) => {
            if (fail) {
                throw networkError();
            }
            if (url.endsWith('/_apis/work/teamsettings/iterations')) {
                return { value: [{ id: 's1', name: 'Sprint 1', path: 'Proj\\Sprint 1', attributes: { timeFrame: 'current' } }] };
            }
            if (url.endsWith('/workitems') && url.includes('/iterations/')) {
                return { workItemRelations: [{ target: { id: 9 } }] };
            }
            if (url.includes('/_apis/wit/workitems')) {
                return { value: [{ id: 9, fields: { 'System.Title': 'Fix it', 'System.WorkItemType': 'Bug', 'System.State': 'Active' } }] };
            }
            return { value: [] };
        }
    });
    initAzureDevOpsService({ getAxiosInstance: () => connection.http, getConfig: () => connection.config });
    const provider = new SprintProvider({} as never, connection.auth);

    const sprints = await provider.getChildren();
    assert.equal(sprints.length, 1);
    const [workItemsSection] = await provider.getChildren(sprints[0]);
    assert.deepEqual(labels(await provider.getChildren(workItemsSection)), ['Bug (1)']);

    fail = true;
    provider.refresh();
    const itemsAfter = labels(await provider.getChildren(workItemsSection));
    assert.match(itemsAfter[0], /^Couldn't load sprint work items: can't reach Azure DevOps \(showing results from/);
    assert.equal(itemsAfter[1], 'Bug (1)');
});
