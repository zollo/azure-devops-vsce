import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { isEmptyValue, MetadataCache, metadataKey, SUSPECT_EMPTY_TTL_MS } from '../../utils/metadataCache';

test('reuses a loaded value until it expires', async () => {
    let now = 1000;
    const cache = new MetadataCache(() => now);
    let loads = 0;
    const load = async () => ++loads;

    assert.equal(await cache.getOrLoad('k', 100, load), 1);
    assert.equal(await cache.getOrLoad('k', 100, load), 1);
    now += 101;
    assert.equal(await cache.getOrLoad('k', 100, load), 2);
});

test('callers that ask during a load share it', async () => {
    const cache = new MetadataCache();
    let loads = 0;
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const load = async () => { loads++; await gate; return 'value'; };

    const first = cache.getOrLoad('k', 1000, load);
    const second = cache.getOrLoad('k', 1000, load);
    release();
    assert.deepEqual(await Promise.all([first, second]), ['value', 'value']);
    assert.equal(loads, 1);
});

test('does not cache failures', async () => {
    const cache = new MetadataCache();
    let calls = 0;
    await assert.rejects(cache.getOrLoad('k', 1000, async () => { calls++; throw new Error('offline'); }));
    assert.equal(await cache.getOrLoad('k', 1000, async () => { calls++; return 'ok'; }), 'ok');
    assert.equal(calls, 2);
});

test('invalidate drops entries by prefix', async () => {
    const cache = new MetadataCache();
    let loads = 0;
    const load = async () => ++loads;
    await cache.getOrLoad('tags|org|a', 1000, load);
    await cache.getOrLoad('states|org|a', 1000, load);
    cache.invalidate('tags|');
    assert.equal(await cache.getOrLoad('tags|org|a', 1000, load), 3);
    assert.equal(await cache.getOrLoad('states|org|a', 1000, load), 2);
});

test('keys keep organizations, projects and teams apart, ignoring case', () => {
    assert.equal(metadataKey('members', 'https://dev.azure.com/A', 'Proj', 'Team'), metadataKey('members', 'https://dev.azure.com/a', 'proj', 'team'));
    assert.notEqual(metadataKey('members', 'org', 'p1', 't'), metadataKey('members', 'org', 'p2', 't'));
    assert.notEqual(metadataKey('members', 'org', 'p', undefined), metadataKey('members', 'org', 'p', 't'));
});

test('an empty load after one with data keeps the data, briefly, then believes a second empty load', async () => {
    let now = 0;
    const cache = new MetadataCache(() => now);
    const answers: string[][] = [['Sprint 1', 'Sprint 2'], [], []];
    let loads = 0;
    const load = async () => answers[loads++];

    assert.deepEqual(await cache.getOrLoad('k', 600_000, load), ['Sprint 1', 'Sprint 2']);
    cache.invalidate();
    assert.deepEqual(await cache.getOrLoad('k', 600_000, load), ['Sprint 1', 'Sprint 2']);
    // The kept data is checked again after a minute, not after the full TTL
    now += SUSPECT_EMPTY_TTL_MS + 1;
    assert.deepEqual(await cache.getOrLoad('k', 600_000, load), []);
    assert.equal(loads, 3);
});

test('an empty first load is cached as it is', async () => {
    const cache = new MetadataCache();
    assert.deepEqual(await cache.getOrLoad('k', 1000, async () => []), []);
});

test('callers can say what counts as empty', async () => {
    const cache = new MetadataCache();
    const isEmpty = (v: { paths: string[] }) => v.paths.length === 0;
    await cache.getOrLoad('k', 1000, async () => ({ paths: ['A'] }), isEmpty);
    cache.invalidate();
    assert.deepEqual(await cache.getOrLoad('k', 1000, async () => ({ paths: [] }), isEmpty), { paths: ['A'] });
});

test('isEmptyValue covers arrays and Maps only', () => {
    assert.equal(isEmptyValue([]), true);
    assert.equal(isEmptyValue(new Map()), true);
    assert.equal(isEmptyValue([1]), false);
    assert.equal(isEmptyValue(new Map([[1, 1]])), false);
    assert.equal(isEmptyValue(null), false);
    assert.equal(isEmptyValue({}), false);
});
