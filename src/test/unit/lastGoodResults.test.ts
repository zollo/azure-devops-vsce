import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { LastGoodResults, resultKey } from '../../utils/lastGoodResults';

/** A guard that doesn't wait before retrying, and a loader that answers from a list of responses. */
function setup(responses: Array<number[] | Error>, acceptEmptyAfter?: number) {
    const sleeps: number[] = [];
    const guard = new LastGoodResults({ acceptEmptyAfter, sleep: async ms => { sleeps.push(ms); } });
    let calls = 0;
    const load = async () => {
        const next = responses[calls++];
        if (next instanceof Error) {
            throw next;
        }
        return next ?? [];
    };
    return { guard, load, sleeps, calls: () => calls };
}

test('a full load is returned as is and remembered', async () => {
    const { guard, load, calls } = setup([[1, 2]]);
    assert.deepEqual(await guard.load('k', 'Test', load), { items: [1, 2], stale: false });
    assert.equal(calls(), 1);
    assert.ok(guard.hasItems('k'));
});

test('an empty first load is believed without a retry', async () => {
    const { guard, load, calls } = setup([[]]);
    assert.deepEqual(await guard.load('k', 'Test', load), { items: [], stale: false });
    assert.equal(calls(), 1);
});

test('an empty load after a full one is retried, and a full retry wins', async () => {
    const { guard, load, calls, sleeps } = setup([[1, 2], [], [1, 2, 3]]);
    await guard.load('k', 'Test', load);
    assert.deepEqual(await guard.load('k', 'Test', load), { items: [1, 2, 3], stale: false });
    assert.equal(calls(), 3);
    assert.equal(sleeps.length, 1);
});

test('when the retry is empty too, the last good items are kept and marked stale', async () => {
    const { guard, load } = setup([[1, 2], [], []]);
    await guard.load('k', 'Test', load);
    assert.deepEqual(await guard.load('k', 'Test', load), { items: [1, 2], stale: true });
});

test('an empty list is believed once it repeats on enough loads in a row', async () => {
    const { guard, load } = setup([[1], [], [], [], []]);
    await guard.load('k', 'Test', load);
    assert.equal((await guard.load('k', 'Test', load)).stale, true);
    assert.deepEqual(await guard.load('k', 'Test', load), { items: [], stale: false });
    assert.ok(!guard.hasItems('k'));
});

test('a full load in between resets the count of empty loads', async () => {
    const { guard } = setup([], 2);
    assert.equal(guard.check('k', 'Test', [1]).stale, false);
    assert.equal(guard.check('k', 'Test', []).stale, true);
    assert.equal(guard.check('k', 'Test', [2]).stale, false);
    assert.deepEqual(guard.check('k', 'Test', []), { items: [2], stale: true });
    assert.deepEqual(guard.check('k', 'Test', []), { items: [], stale: false });
});

test('errors are passed on, and do not count as empty loads', async () => {
    const { guard, load } = setup([[1], new Error('offline'), [], []], 2);
    await guard.load('k', 'Test', load);
    await assert.rejects(guard.load('k', 'Test', load), /offline/);
    assert.deepEqual(await guard.load('k', 'Test', load), { items: [1], stale: true });
});

test('keys are kept apart and can be forgotten by prefix', async () => {
    const guard = new LastGoodResults({ sleep: async () => {} });
    guard.check('a|1', 'Test', [1]);
    guard.check('b|1', 'Test', [2]);
    assert.deepEqual(guard.check('b|1', 'Test', []).items, [2]);
    guard.forget('a|');
    assert.ok(!guard.hasItems('a|1'));
    assert.ok(guard.hasItems('b|1'));
});

test('result keys are lower case and keep empty parts', () => {
    assert.equal(resultKey('work-items', 'https://dev.azure.com/Org', 'Proj', null, undefined, true, 200),
        'work-items|https://dev.azure.com/org|proj|||true|200');
});

test('a failed load keeps the last good list and returns the error with its age', async () => {
    const failure = new Error('connect ETIMEDOUT');
    const { guard, load } = setup([[1, 2], failure]);
    await guard.load('k', 'view', load);

    const kept = await guard.loadKeepingLastOnError('k', 'view', load);
    assert.deepEqual(kept.items, [1, 2]);
    assert.equal(kept.stale, true);
    assert.equal(kept.error, failure);
    assert.equal(typeof kept.savedAt, 'number');
});

test('a failed load with nothing to keep throws', async () => {
    const failure = new Error('sign-in page');
    const { guard, load } = setup([failure]);
    await assert.rejects(guard.loadKeepingLastOnError('k', 'view', load), failure);
});

test('failed loads never count towards believing an empty answer', async () => {
    const failure = new Error('sign-in page');
    // full, then failures, then one empty load (and its retry): still only the first empty in a row
    const { guard, load } = setup([[1], failure, failure, failure, [], []]);
    await guard.load('k', 'view', load);
    for (let i = 0; i < 3; i++) {
        const kept = await guard.loadKeepingLastOnError('k', 'view', load);
        assert.deepEqual(kept.items, [1]);
    }
    const afterEmpty = await guard.loadKeepingLastOnError('k', 'view', load);
    assert.deepEqual(afterEmpty.items, [1]);
    assert.equal(afterEmpty.stale, true);
    assert.equal(afterEmpty.error, undefined);
});
