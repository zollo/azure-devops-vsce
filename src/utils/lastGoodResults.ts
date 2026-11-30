import { log } from './logger';

/**
 * Azure DevOps sometimes answers a list request with `{"count": 0, "value": []}`, or leaves out
 * items it should have returned, without any error. Shown as is, that blanks a view that had
 * items a moment ago, even though nothing changed.
 *
 * `LastGoodResults` remembers the last list that had items for each key (a query, a sprint, a
 * board...). When a new load comes back empty but the last one for the same key had items, the
 * load is tried once more, and if it is still empty the last good list is shown instead. An
 * empty answer is believed once it repeats on `acceptEmptyAfter` loads in a row (2 by default,
 * so four empty responses counting the retries), so a list that really became empty (every item
 * closed, a filter that now matches nothing) clears on the next refresh.
 *
 * Keys should include the organization, project, team and filters they belong to, so a
 * different query never borrows another query's items.
 */

export interface GuardedResult<T> {
    items: T[];
    /** True when `items` is the last good list, kept because the new load came back empty. */
    stale: boolean;
}

/** A result that may be the last good list kept after the load failed. */
export interface KeptResult<T> extends GuardedResult<T> {
    /** Set when the load failed and `items` is the last good list. */
    error?: unknown;
    /** When the kept list was loaded (ms since the epoch); set together with `error`. */
    savedAt?: number;
}

export interface LastGoodResultsOptions {
    /** How many empty loads in a row (each already retried) before an empty list is believed. */
    acceptEmptyAfter?: number;
    /** Wait before the retry, in milliseconds. */
    retryDelayMs?: number;
    /** Replaceable in tests. */
    sleep?: (ms: number) => Promise<void>;
    /** Replaceable in tests. */
    now?: () => number;
}

interface Entry {
    items: unknown[];
    savedAt: number;
    emptyLoads: number;
}

const defaultSleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

export class LastGoodResults {
    private readonly entries = new Map<string, Entry>();
    private readonly acceptEmptyAfter: number;
    private readonly retryDelayMs: number;
    private readonly sleep: (ms: number) => Promise<void>;
    private readonly now: () => number;

    constructor(options: LastGoodResultsOptions = {}) {
        this.acceptEmptyAfter = Math.max(1, options.acceptEmptyAfter ?? 2);
        this.retryDelayMs = options.retryDelayMs ?? 750;
        this.sleep = options.sleep ?? defaultSleep;
        this.now = options.now ?? Date.now;
    }

    /**
     * Runs `load`, retrying once when it comes back empty but the last load for `key` had items.
     * Errors from `load` are passed on unchanged, so callers keep showing them as errors.
     */
    async load<T>(key: string, label: string, load: () => Promise<T[]>): Promise<GuardedResult<T>> {
        let items = await load();
        if (items.length === 0 && this.hasItems(key)) {
            log.warn(`[Azure DevOps] ${label}: the response was empty but the last one had items; trying again`);
            await this.sleep(this.retryDelayMs);
            items = await load();
            if (items.length > 0) {
                log.info(`[Azure DevOps] ${label}: the retry returned ${items.length} item(s)`);
            }
        }
        return this.check(key, label, items);
    }

    /**
     * Like `load`, but when the load fails (offline, sign-in expired...) and an earlier load for
     * `key` had items, returns those items with the error, so the view can keep showing them
     * under an error row instead of going blank. A failure never counts as an empty answer.
     * Without earlier items the error is thrown as before.
     */
    async loadKeepingLastOnError<T>(key: string, label: string, load: () => Promise<T[]>): Promise<KeptResult<T>> {
        try {
            return await this.load(key, label, load);
        } catch (error) {
            const entry = this.entries.get(key);
            if (!entry || entry.items.length === 0) {
                throw error;
            }
            const ageSeconds = Math.round((this.now() - entry.savedAt) / 1000);
            log.warn(`[Azure DevOps] ${label}: the load failed; keeping the ${entry.items.length} item(s) loaded ${ageSeconds}s ago:`, error);
            return { items: entry.items as T[], stale: true, error, savedAt: entry.savedAt };
        }
    }

    /**
     * Records `items` as the latest result for `key`, without retrying. When `items` is empty
     * but the last result had items, returns the last result instead, marked stale.
     */
    check<T>(key: string, label: string, items: T[]): GuardedResult<T> {
        const entry = this.entries.get(key);
        if (items.length > 0) {
            this.entries.set(key, { items, savedAt: this.now(), emptyLoads: 0 });
            return { items, stale: false };
        }
        if (!entry || entry.items.length === 0) {
            this.entries.set(key, { items, savedAt: this.now(), emptyLoads: 0 });
            return { items, stale: false };
        }
        entry.emptyLoads++;
        if (entry.emptyLoads >= this.acceptEmptyAfter) {
            log.info(`[Azure DevOps] ${label}: empty on ${entry.emptyLoads} loads in a row; showing it as empty`);
            this.entries.set(key, { items, savedAt: this.now(), emptyLoads: 0 });
            return { items, stale: false };
        }
        const ageSeconds = Math.round((this.now() - entry.savedAt) / 1000);
        log.warn(
            `[Azure DevOps] ${label}: Azure DevOps returned no items; keeping the ${entry.items.length} item(s) ` +
            `loaded ${ageSeconds}s ago (empty ${entry.emptyLoads} of ${this.acceptEmptyAfter} times before it is believed)`
        );
        return { items: entry.items as T[], stale: true };
    }

    /** True when the last result for `key` had items. */
    hasItems(key: string): boolean {
        return (this.entries.get(key)?.items.length ?? 0) > 0;
    }

    /** Forgets every key that starts with `prefix` (all keys when it is empty). */
    forget(prefix = ''): void {
        for (const key of [...this.entries.keys()]) {
            if (key.startsWith(prefix)) {
                this.entries.delete(key);
            }
        }
    }
}

/** The instance shared by the views and panels. */
export const sharedLastGoodResults = new LastGoodResults();

/** Builds a key from the kind of list and its scope (organization, project, team, filters...). */
export function resultKey(kind: string, ...scope: Array<string | number | boolean | null | undefined>): string {
    return [kind, ...scope.map(part => String(part ?? '').toLowerCase())].join('|');
}
