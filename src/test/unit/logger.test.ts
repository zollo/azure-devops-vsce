import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { describeResponse, formatLogArg, log, setLogChannel } from '../../utils/logger';

test('axios errors are summarised without request headers', () => {
    const error = {
        isAxiosError: true,
        message: 'Request failed with status code 401',
        config: { method: 'get', url: '/_apis/projects', headers: { Authorization: 'Bearer secret-token' } },
        response: { status: 401, data: { message: 'TF400813: not authorized' } }
    };
    const text = formatLogArg(error);
    assert.equal(text, 'Request failed with status code 401 (HTTP 401) GET /_apis/projects: TF400813: not authorized');
    assert.ok(!text.includes('secret-token'));
});

test('strings pass through, errors show their stack, objects become JSON', () => {
    assert.equal(formatLogArg('hello'), 'hello');
    assert.match(formatLogArg(new Error('boom')), /^Error: boom/);
    assert.equal(formatLogArg({ a: 1 }), '{"a":1}');
    assert.equal(formatLogArg(undefined), 'undefined');
});

test('long values are truncated', () => {
    const text = formatLogArg({ big: 'x'.repeat(5000) });
    assert.ok(text.length <= 2001);
});

test('circular values do not throw', () => {
    const value: any = {};
    value.self = value;
    assert.equal(formatLogArg(value), '[object Object]');
});

test('responses are described with their status, request and item count', () => {
    assert.equal(
        describeResponse({ status: 200, config: { method: 'get', url: '/_apis/wit/workitems' }, data: { count: 0, value: [] } }),
        '200 GET /_apis/wit/workitems count=0 items=0 (empty list)'
    );
    assert.equal(
        describeResponse({ status: 200, config: { method: 'post', url: '/Proj/_apis/wit/wiql' }, data: { workItems: [{ id: 1 }, { id: 2 }] } }),
        '200 POST /Proj/_apis/wit/wiql items=2'
    );
    assert.equal(
        describeResponse({ status: 200, config: { url: '/x' }, data: { workItemRelations: [] } }),
        '200 GET /x items=0 (empty list)'
    );
    assert.equal(describeResponse({ status: 204, config: { method: 'delete', url: '/y' }, data: '' }), '204 DELETE /y');
});

test('debug logging is on below Info and off at Info, Off or above', () => {
    const levels: Array<[number, boolean]> = [[0, false], [1, true], [2, true], [3, false], [4, false]];
    for (const [logLevel, enabled] of levels) {
        setLogChannel({ logLevel } as any);
        assert.equal(log.isDebugEnabled(), enabled, `level ${logLevel}`);
    }
    setLogChannel(undefined);
    assert.equal(log.isDebugEnabled(), true);
});

test('long strings are cut and secrets are redacted from log lines', () => {
    assert.equal(formatLogArg('a'.repeat(3000)).length, 2001);
    const lines: string[] = [];
    setLogChannel({ logLevel: 2, debug: (line: string) => lines.push(line) } as never);
    try {
        log.debug('payload:', '<input name="__RequestVerificationToken" type="hidden" value="SECRET" /> Bearer abcdefghijkl');
    } finally {
        setLogChannel(undefined);
    }
    assert.equal(lines.length, 1);
    assert.ok(!lines[0].includes('SECRET'));
    assert.ok(!lines[0].includes('abcdefghijkl'));
});
