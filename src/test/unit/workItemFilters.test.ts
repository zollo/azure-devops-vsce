import './vscodeMock';
import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import type * as vscode from 'vscode';
import { ASSIGNED_TO_ME_FILTER_KEY, WorkItemProvider } from '../../views/workItemProvider';
import type { AuthenticationManager } from '../../authentication/authenticationManager';

function fakeContext(saved: Record<string, unknown> = {}) {
    const store = new Map<string, unknown>(Object.entries(saved));
    const context = {
        extensionUri: { fsPath: '/ext' },
        globalState: {
            get: <T>(key: string, defaultValue?: T) => (store.has(key) ? store.get(key) : defaultValue) as T,
            update: (key: string, value: unknown) => { store.set(key, value); return Promise.resolve(); }
        }
    } as unknown as vscode.ExtensionContext;
    return { context, store };
}

const auth = { isConnected: () => false } as unknown as AuthenticationManager;

test('the Work Items view shows items assigned to me by default', () => {
    const { context } = fakeContext();
    const provider = new WorkItemProvider(context, auth);
    assert.deepEqual(provider.getCurrentFilters(), { state: null, type: null, assignedToMe: true });
});

test('a saved choice to see everyone\'s work items is kept', () => {
    const { context } = fakeContext({ [ASSIGNED_TO_ME_FILTER_KEY]: false });
    const provider = new WorkItemProvider(context, auth);
    assert.equal(provider.getCurrentFilters().assignedToMe, false);
});

test('turning "Assigned to Me" off is remembered for next time', () => {
    const { context, store } = fakeContext();
    new WorkItemProvider(context, auth).setFilter(null, null, false);
    assert.equal(store.get(ASSIGNED_TO_ME_FILTER_KEY), false);
    assert.equal(new WorkItemProvider(context, auth).getCurrentFilters().assignedToMe, false);
});

test('state and type filters still reset on reload', () => {
    const { context } = fakeContext();
    new WorkItemProvider(context, auth).setFilter('Active', 'Bug', true);
    assert.deepEqual(new WorkItemProvider(context, auth).getCurrentFilters(), { state: null, type: null, assignedToMe: true });
});
