import { log } from './logger';

/** Default test for an empty load: an empty array or Map. Other values are never empty. */
export function isEmptyValue(value: unknown): boolean {
    if (Array.isArray(value)) {
        return value.length === 0;
    }
    if (value instanceof Map) {
        return value.size === 0;
    }
    return false;
}

/** How long a kept value is reused before the empty load is checked again. */
export const SUSPECT_EMPTY_TTL_MS = 60 * 1000;

/**
 * Shared cache for Azure DevOps data that rarely changes while the extension runs, such as a
 * team's iterations, areas and members, a project's tags, or a work item type's states.
 *
 * Every panel and view used to fetch these on its own, every time it rendered. With this cache
 * they share one copy per key for `ttlMs`, and callers that ask while a load is still running
 * share that load instead of starting another. Failed loads are not cached.
 *
 * Keys should include the organization, project and team they belong to (see `metadataKey`),
 * so switching any of them never returns another project's data.
 *
 * Azure DevOps sometimes answers with an empty list (`{"count": 0, "value": []}`) that isn't
 * true, which would leave the views without sprints, areas or people for the whole TTL. When a
 * load comes back empty but the last load for that key had data, the last data is kept and
 * checked again after a minute. A second empty load in a row is believed. The last data
 * survives `invalidate()`, so a refresh during an outage doesn't throw it away.
 */
export class MetadataCache {
    private readonly entries = new Map<string, { value: unknown; expires: number }>();
    private readonly pending = new Map<string, Promise<unknown>>();
    /** The last value with data for each key, and how many empty loads in a row followed it. */
    private readonly lastGood = new Map<string, { value: unknown; emptyLoads: number }>();

    constructor(private readonly now: () => number = Date.now) {}

    /**
     * Returns the cached value for `key`, or runs `load` once and caches its result.
     * `isEmpty` says whether a loaded value has no data; by default empty arrays and Maps.
     */
    getOrLoad<T>(key: string, ttlMs: number, load: () => Promise<T>, isEmpty: (value: T) => boolean = isEmptyValue): Promise<T> {
        const entry = this.entries.get(key);
        if (entry && entry.expires > this.now()) {
            return Promise.resolve(entry.value as T);
        }
        const inFlight = this.pending.get(key);
        if (inFlight) {
            return inFlight as Promise<T>;
        }
        const promise = (async () => {
            try {
                const value = await load();
                const previous = this.lastGood.get(key);
                if (!isEmpty(value)) {
                    this.lastGood.set(key, { value, emptyLoads: 0 });
                } else if (previous && previous.emptyLoads === 0) {
                    previous.emptyLoads++;
                    log.warn(`[Azure DevOps] ${key}: the response was empty but the last one had data; keeping the last data for now`);
                    this.entries.set(key, { value: previous.value, expires: this.now() + Math.min(ttlMs, SUSPECT_EMPTY_TTL_MS) });
                    return previous.value as T;
                } else if (previous) {
                    log.info(`[Azure DevOps] ${key}: empty again; showing it as empty`);
                    this.lastGood.delete(key);
                }
                this.entries.set(key, { value, expires: this.now() + ttlMs });
                return value;
            } finally {
                this.pending.delete(key);
            }
        })();
        this.pending.set(key, promise);
        return promise;
    }

    /** Drops every entry whose key starts with `prefix` (all entries when it is empty). */
    invalidate(prefix = ''): void {
        for (const key of [...this.entries.keys()]) {
            if (key.startsWith(prefix)) {
                this.entries.delete(key);
            }
        }
    }
}

/** Builds a cache key from its scope (organization, project, team...) and the kind of data. */
export function metadataKey(kind: string, ...scope: Array<string | undefined>): string {
    return [kind, ...scope.map(part => (part ?? '').toLowerCase())].join('|');
}

/** The cache shared by all views and panels. */
export const sharedMetadataCache = new MetadataCache();

/** How long team and project metadata is reused before it is fetched again. */
export const METADATA_TTL_MS = 10 * 60 * 1000;
