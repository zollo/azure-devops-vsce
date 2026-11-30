import type * as vscode from 'vscode';
import { redactSecrets } from './httpErrors';

/**
 * Extension logging. Messages go to the "Azure DevOps" output channel, where the person can
 * pick the level (Output panel > gear, or "Developer: Set Log Level"). Debug and trace
 * messages, such as every request URL, are hidden at the default Info level.
 * Before the channel exists (and in unit tests) messages go to the console.
 */
let channel: vscode.LogOutputChannel | undefined;

export function setLogChannel(logChannel: vscode.LogOutputChannel | undefined): void {
    channel = logChannel;
}

const MAX_DETAIL = 2000;

/**
 * Formats one log argument. Axios errors are summarised so tokens in request headers never reach
 * the log, and long strings (such as a response body) are cut to 2000 characters.
 */
export function formatLogArg(value: unknown): string {
    if (typeof value === 'string') {
        return value.length > MAX_DETAIL ? `${value.slice(0, MAX_DETAIL)}…` : value;
    }
    const err = value as any;
    if (err && (err.isAxiosError || (err.config && err.response !== undefined))) {
        const status = err.response?.status ? ` (HTTP ${err.response.status})` : '';
        const method = err.config?.method ? `${String(err.config.method).toUpperCase()} ` : '';
        const url = err.config?.url ? ` ${method}${err.config.url}` : '';
        const serverMessage = err.response?.data?.message ? `: ${err.response.data.message}` : '';
        return `${err.message}${status}${url}${serverMessage}`;
    }
    if (value instanceof Error) {
        return value.stack || value.message;
    }
    try {
        const text = JSON.stringify(value);
        if (text === undefined) {
            return String(value);
        }
        return text.length > MAX_DETAIL ? `${text.slice(0, MAX_DETAIL)}…` : text;
    } catch {
        return String(value);
    }
}

/** Joins the arguments into one line, with tokens, nonces and authorization headers redacted. */
function format(args: unknown[]): string {
    return redactSecrets(args.map(formatLogArg).join(' '));
}

/** VS Code's LogLevel.Debug. The enum lives in the `vscode` module, which tests don't load. */
const LOG_LEVEL_DEBUG = 2;

/** Describes a successful Azure DevOps response for the debug log: status, request and item count. */
export function describeResponse(response: { status?: number; config?: { method?: string; url?: string }; data?: unknown }): string {
    const method = String(response.config?.method || 'get').toUpperCase();
    const parts = [`${response.status ?? '?'} ${method} ${response.config?.url || ''}`];
    const data = response.data as any;
    if (data && typeof data === 'object' && !Array.isArray(data)) {
        // Lists come back as { count, value } (most APIs) or { workItems } / { workItemRelations } (WIQL, sprints, boards)
        const list = Array.isArray(data.value) ? data.value
            : Array.isArray(data.workItems) ? data.workItems
                : Array.isArray(data.workItemRelations) ? data.workItemRelations
                    : undefined;
        if (typeof data.count === 'number') {
            parts.push(`count=${data.count}`);
        }
        if (list) {
            parts.push(`items=${list.length}`);
            if (list.length === 0) {
                parts.push('(empty list)');
            }
        }
    } else if (Array.isArray(data)) {
        parts.push(`items=${data.length}`);
    }
    return parts.join(' ');
}

export const log = {
    /** True when debug messages would be shown, so callers can skip building costly ones. */
    isDebugEnabled(): boolean {
        return !channel || (channel.logLevel !== 0 && channel.logLevel <= LOG_LEVEL_DEBUG);
    },
    trace(...args: unknown[]): void {
        if (channel) { channel.trace(format(args)); }
    },
    debug(...args: unknown[]): void {
        if (channel) { channel.debug(format(args)); } else { console.debug(format(args)); }
    },
    info(...args: unknown[]): void {
        if (channel) { channel.info(format(args)); } else { console.info(format(args)); }
    },
    warn(...args: unknown[]): void {
        if (channel) { channel.warn(format(args)); } else { console.warn(format(args)); }
    },
    error(...args: unknown[]): void {
        if (channel) { channel.error(format(args)); } else { console.error(format(args)); }
    }
};
