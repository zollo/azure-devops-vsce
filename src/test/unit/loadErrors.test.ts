import './vscodeMock';
import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { describeKeptLoadError, describeLoadError, staleAge, staleLabel } from '../../views/loadErrors';

test('401 and 403 point to signing in again', () => {
    const expired = describeLoadError({ response: { status: 401 }, message: 'Request failed with status code 401' }, 'sprints');
    assert.equal(expired.label, "Couldn't load sprints: sign-in expired");
    assert.equal(expired.signInAgain, true);
    assert.equal(describeLoadError({ response: { status: 403, data: { message: 'TF401019' } } }, 'boards').signInAgain, true);
});

test('uses the server message when there is one', () => {
    const info = describeLoadError({ response: { status: 400, data: { message: 'VS402337: too many items' } }, message: 'Bad request' }, 'work items');
    assert.equal(info.label, "Couldn't load work items");
    assert.equal(info.detail, 'VS402337: too many items');
    assert.equal(info.signInAgain, false);
});

test('network failures say Azure DevOps cannot be reached', () => {
    const info = describeLoadError({ code: 'ENOTFOUND', message: 'getaddrinfo ENOTFOUND dev.azure.com' }, 'queries');
    assert.equal(info.label, "Couldn't load queries: can't reach Azure DevOps");
    assert.equal(info.signInAgain, false);
});

test('handles plain values', () => {
    assert.equal(describeLoadError('boom', 'backlogs').detail, 'boom');
    assert.equal(describeLoadError(undefined, 'backlogs').detail, 'Unknown error');
});

test('the sign-in page served instead of data points to signing in again', () => {
    const info = describeLoadError({
        code: 'ADO_SIGN_IN_PAGE',
        message: 'Azure DevOps returned its sign-in page instead of data',
        response: { status: 203, data: { message: 'Azure DevOps returned its sign-in page instead of data' } }
    }, 'work items');
    assert.equal(info.label, "Couldn't load work items: sign-in expired");
    assert.equal(info.signInAgain, true);
});

test('a failed IPv4 and IPv6 connect reads as a connection problem', () => {
    const error = Object.assign(new Error('connect ETIMEDOUT 150.171.75.16:443; connect ENETUNREACH 2603:1061:10:2::16:443'), {
        errors: [Object.assign(new Error('connect ETIMEDOUT'), { code: 'ETIMEDOUT' })]
    });
    const info = describeLoadError(error, 'work items');
    assert.equal(info.label, "Couldn't load work items: can't reach Azure DevOps");
    assert.match(info.detail, /network or VPN/);
    assert.equal(info.signInAgain, false);
});

test('stale labels say how old the kept results are', () => {
    const info = describeLoadError({ code: 'ETIMEDOUT', message: 'connect ETIMEDOUT' }, 'work items');
    const now = 10 * 60 * 60_000;
    assert.equal(staleLabel(info, now - 20_000, now), "Couldn't load work items: can't reach Azure DevOps (showing results from just now)");
    assert.equal(staleAge(now - 12 * 60_000, now), '12 min ago');
    assert.equal(staleAge(now - 3 * 60 * 60_000, now), '3 h ago');
});

test('a kept-results error says how old the results are, and plain errors stay as they are', () => {
    const now = 10 * 60 * 60_000;
    const error = { code: 'ADO_SIGN_IN_PAGE', message: 'sign-in page', response: { status: 203 } };
    assert.equal(describeKeptLoadError(error, 'boards').label, "Couldn't load boards: sign-in expired");
    const kept = describeKeptLoadError(error, 'boards', now - 5 * 60_000, now);
    assert.equal(kept.label, "Couldn't load boards: sign-in expired (showing results from 5 min ago)");
    assert.equal(kept.signInAgain, true);
});
