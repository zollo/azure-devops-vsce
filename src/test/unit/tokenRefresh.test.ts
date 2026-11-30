import { mock, resetMock } from './vscodeMock';
import { test, beforeEach } from 'node:test';
import * as assert from 'node:assert/strict';
import type { AxiosAdapter, AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { AuthenticationManager } from '../../authentication/authenticationManager';

const ORG = 'https://dev.azure.com/contoso';

function fakeContext(secrets: Record<string, string>) {
    return {
        secrets: {
            get: async (key: string) => secrets[key],
            store: async (key: string, value: string) => { secrets[key] = value; },
            delete: async (key: string) => { delete secrets[key]; }
        }
    } as never;
}

function session(accessToken: string) {
    return { id: 'ms-session', accessToken, account: { id: 'user@contoso.com', label: 'User' }, scopes: [] };
}

/** Answers 200 for `validToken` and 401 for anything else, recording the Authorization headers it saw. */
function adapterAccepting(validToken: string, seen: string[]): AxiosAdapter {
    return async (config: InternalAxiosRequestConfig) => {
        const auth = String(config.headers?.Authorization ?? config.headers?.get?.('Authorization') ?? '');
        seen.push(auth);
        const ok = auth === `Bearer ${validToken}`;
        const response: AxiosResponse = {
            data: ok ? { value: [] } : {},
            status: ok ? 200 : 401,
            statusText: ok ? 'OK' : 'Unauthorized',
            headers: {},
            config
        };
        if (ok) {
            return response;
        }
        const error = Object.assign(new Error('Request failed with status code 401'), { config, response, isAxiosError: true });
        throw error;
    };
}

async function oauthManager(initialToken: string): Promise<AuthenticationManager> {
    mock.settings = { 'azureDevOps.authenticationMethod': 'oauth', 'azureDevOps.organizationUrl': ORG };
    mock.authSession = session(initialToken);
    const manager = new AuthenticationManager(fakeContext({ 'ado-session-id': 'ms-session' }));
    // The constructor loads configuration asynchronously.
    for (let i = 0; i < 20 && !manager.getAxiosInstance(); i++) {
        await new Promise(resolve => setImmediate(resolve));
    }
    assert.ok(manager.getAxiosInstance(), 'manager should be configured');
    return manager;
}

beforeEach(() => resetMock());

test('a 401 triggers a silent refresh and one retry with the new token', async () => {
    const manager = await oauthManager('old-token');
    const seen: string[] = [];
    manager.getAxiosInstance()!.defaults.adapter = adapterAccepting('new-token', seen);
    let failures = 0;
    manager.onDidDetectAuthFailure(() => failures++);

    // VS Code now has a refreshed token for the same session.
    mock.authSession = session('new-token');
    const response = await manager.getAxiosInstance()!.get('/_apis/projects');

    assert.equal(response.status, 200);
    assert.deepEqual(seen, ['Bearer old-token', 'Bearer new-token']);
    assert.equal(manager.getConfig()?.personalAccessToken, 'new-token');
    assert.equal(failures, 0);
    assert.deepEqual(mock.errorMessages, []);
    const lastCall = mock.getSessionCalls.at(-1)!;
    assert.deepEqual(lastCall[2], { silent: true });
});

test('when no newer token exists the request fails once and reports an auth failure without a popup', async () => {
    const manager = await oauthManager('old-token');
    const seen: string[] = [];
    manager.getAxiosInstance()!.defaults.adapter = adapterAccepting('something-else', seen);
    let failures = 0;
    manager.onDidDetectAuthFailure(() => failures++);

    await assert.rejects(manager.getAxiosInstance()!.get('/_apis/projects'));

    assert.deepEqual(seen, ['Bearer old-token']);
    assert.equal(failures, 1);
    assert.deepEqual(mock.errorMessages, []);
    assert.equal(manager.isConnected(), false);
});

test('concurrent 401s share one silent refresh', async () => {
    const manager = await oauthManager('old-token');
    const seen: string[] = [];
    manager.getAxiosInstance()!.defaults.adapter = adapterAccepting('new-token', seen);
    mock.authSession = session('new-token');
    const before = mock.getSessionCalls.length;

    const results = await Promise.all([
        manager.getAxiosInstance()!.get('/a'),
        manager.getAxiosInstance()!.get('/b'),
        manager.getAxiosInstance()!.get('/c')
    ]);

    assert.ok(results.every(r => r.status === 200));
    assert.equal(mock.getSessionCalls.length - before, 1);
});

test('a PAT is not refreshable unless it was replaced in secret storage', async () => {
    mock.settings = { 'azureDevOps.authenticationMethod': 'pat', 'azureDevOps.organizationUrl': ORG };
    const secrets: Record<string, string> = { 'ado-pat': 'pat-1' };
    const manager = new AuthenticationManager(fakeContext(secrets));
    for (let i = 0; i < 20 && !manager.getAxiosInstance(); i++) {
        await new Promise(resolve => setImmediate(resolve));
    }

    assert.equal(await manager.refreshSessionSilently(), false);
    secrets['ado-pat'] = 'pat-2';
    assert.equal(await manager.refreshSessionSilently(), true);
    assert.equal(manager.getConfig()?.personalAccessToken, 'pat-2');
    assert.equal(manager.getAuthorizationHeader(), `Basic ${Buffer.from(':pat-2').toString('base64')}`);
});

test('a 401 for a token another request already replaced is retried without another refresh', async () => {
    const manager = await oauthManager('old-token');
    const seen: string[] = [];
    const instance = manager.getAxiosInstance()!;
    mock.authSession = session('new-token');

    // The first request refreshes the token; the second was sent with the old one before that.
    let release: () => void = () => {};
    const gate = new Promise<void>(resolve => { release = resolve; });
    const accept = adapterAccepting('new-token', seen);
    instance.defaults.adapter = async (config) => {
        if (config.url === '/slow' && !seen.includes('slow-sent')) {
            seen.push('slow-sent');
            await gate;
            const response = { data: {}, status: 401, statusText: 'Unauthorized', headers: {}, config };
            throw Object.assign(new Error('401'), { config, response, isAxiosError: true });
        }
        return accept(config);
    };

    const slow = instance.get('/slow');
    await instance.get('/fast');
    const before = mock.getSessionCalls.length;
    release();
    const response = await slow;

    assert.equal(response.status, 200);
    assert.equal(mock.getSessionCalls.length, before, 'no second refresh');
    assert.equal(seen.at(-1), 'Bearer new-token');
});

/** Answers 200 JSON for `validToken`, and a 203 with the HTML sign-in page for anything else. */
function adapterServingSignInPage(validToken: string, seen: string[]): AxiosAdapter {
    return async (config: InternalAxiosRequestConfig) => {
        const auth = String(config.headers?.Authorization ?? config.headers?.get?.('Authorization') ?? '');
        seen.push(auth);
        const ok = auth === `Bearer ${validToken}`;
        return {
            data: ok ? { workItems: [{ id: 1 }] } : '<!DOCTYPE html><html><head><title>Azure DevOps Services | Sign In</title></head></html>',
            status: ok ? 200 : 203,
            statusText: ok ? 'OK' : 'Non-Authoritative Information',
            headers: { 'content-type': ok ? 'application/json' : 'text/html; charset=utf-8' },
            config
        };
    };
}

test('a 203 sign-in page is treated as a 401: silent refresh, then one retry', async () => {
    const manager = await oauthManager('old-token');
    const seen: string[] = [];
    manager.getAxiosInstance()!.defaults.adapter = adapterServingSignInPage('new-token', seen);
    mock.authSession = session('new-token');

    const response = await manager.getAxiosInstance()!.post('/ProdDev/_apis/wit/wiql', { query: 'x' });

    assert.equal(response.status, 200);
    assert.deepEqual(response.data, { workItems: [{ id: 1 }] });
    assert.deepEqual(seen, ['Bearer old-token', 'Bearer new-token']);
});

test('a 203 sign-in page that a refresh cannot fix fails as an auth failure, never as an empty answer', async () => {
    const manager = await oauthManager('old-token');
    const seen: string[] = [];
    manager.getAxiosInstance()!.defaults.adapter = adapterServingSignInPage('something-else', seen);
    let failures = 0;
    manager.onDidDetectAuthFailure(() => failures++);

    await assert.rejects(manager.getAxiosInstance()!.post('/ProdDev/_apis/wit/wiql', { query: 'x' }), (error: any) => {
        assert.equal(error.code, 'ADO_SIGN_IN_PAGE');
        assert.equal(error.response.status, 203);
        return true;
    });
    assert.equal(failures, 1);
    assert.equal(manager.isConnected(), false);
});

test('requests ask Azure DevOps for a 401 instead of the sign-in page', async () => {
    const manager = await oauthManager('token');
    let header: unknown;
    manager.getAxiosInstance()!.defaults.adapter = async (config) => {
        header = config.headers?.get?.('X-TFS-FedAuthRedirect') ?? (config.headers as any)?.['X-TFS-FedAuthRedirect'];
        return { data: {}, status: 200, statusText: 'OK', headers: {}, config };
    };
    await manager.getAxiosInstance()!.get('/_apis/projects');
    assert.equal(header, 'Suppress');
});

test('a network failure is reported once per request and passed on', async () => {
    const manager = await oauthManager('token');
    manager.getAxiosInstance()!.defaults.adapter = async (config) => {
        throw Object.assign(new Error('connect ETIMEDOUT 150.171.75.16:443'), { code: 'ETIMEDOUT', config, isAxiosError: true });
    };
    let networkFailures = 0;
    let authFailures = 0;
    manager.onDidDetectNetworkFailure(() => networkFailures++);
    manager.onDidDetectAuthFailure(() => authFailures++);

    await assert.rejects(manager.getAxiosInstance()!.get('/_apis/projects'), /ETIMEDOUT/);
    assert.equal(networkFailures, 1);
    assert.equal(authFailures, 0);
});
