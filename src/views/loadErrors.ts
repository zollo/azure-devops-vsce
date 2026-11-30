import * as vscode from 'vscode';
import { isAuthFailure, isNetworkError } from '../utils/httpErrors';

/** What a tree shows when its data can't be loaded. */
export interface LoadErrorInfo {
    /** Short label for the tree row. */
    label: string;
    /** The underlying error, for the tooltip. */
    detail: string;
    /** True when signing in again is the fix (401, 403, or the sign-in page instead of data). */
    signInAgain: boolean;
}

/**
 * Turns a failed request into something a person can act on, so a failure shows up as an
 * error with a way forward instead of looking like an empty list.
 */
export function describeLoadError(error: unknown, what: string): LoadErrorInfo {
    const err = error as any;
    const status: number | undefined = err?.response?.status;
    const serverMessage: string | undefined = err?.response?.data?.message;
    const detail = String(serverMessage || err?.message || err || 'Unknown error');

    if (isAuthFailure(err)) {
        return { label: `Couldn't load ${what}: sign-in expired`, detail, signInAgain: true };
    }
    if (status === 403) {
        return { label: `Couldn't load ${what}: access denied`, detail, signInAgain: true };
    }
    if (status === 404) {
        return { label: `Couldn't load ${what}: not found`, detail, signInAgain: false };
    }
    if (isNetworkError(err) || (!err?.response && (err?.code || /network|timeout|ENOTFOUND|ECONN/i.test(detail)))) {
        return {
            label: `Couldn't load ${what}: can't reach Azure DevOps`,
            detail: `${detail}\n\nCheck your network or VPN connection. The extension retries in the background.`,
            signInAgain: false
        };
    }
    return { label: `Couldn't load ${what}`, detail, signInAgain: false };
}

/**
 * The error row's label when the view keeps showing the items from an earlier load, such as
 * "Couldn't load work items: can't reach Azure DevOps (showing results from 12 min ago)".
 */
export function staleLabel(info: LoadErrorInfo, savedAt: number, now = Date.now()): string {
    return `${info.label} (showing results from ${staleAge(savedAt, now)})`;
}

/** How long ago `savedAt` was, in words: "just now", "12 min ago", "3 h ago". */
export function staleAge(savedAt: number, now = Date.now()): string {
    const minutes = Math.round((now - savedAt) / 60_000);
    if (minutes < 1) {
        return 'just now';
    }
    return minutes < 60 ? `${minutes} min ago` : `${Math.round(minutes / 60)} h ago`;
}

/**
 * Describes a failed load, and when earlier results are still shown (`keptSince` is when they
 * were loaded), says so in the label.
 */
export function describeKeptLoadError(error: unknown, what: string, keptSince?: number, now = Date.now()): LoadErrorInfo {
    const info = describeLoadError(error, what);
    return keptSince === undefined ? info : { ...info, label: staleLabel(info, keptSince, now) };
}

/**
 * Fills in a tree item as an error row. Clicking it retries with `retryCommand`, or opens
 * Sign In Again when that is the fix.
 */
export function applyLoadError<T extends vscode.TreeItem>(item: T, info: LoadErrorInfo, retryCommand: string): T {
    item.label = info.label;
    item.description = info.signInAgain ? 'Sign in again' : 'Click to retry';
    item.tooltip = info.detail;
    item.iconPath = new vscode.ThemeIcon('error', new vscode.ThemeColor('errorForeground'));
    item.contextValue = 'loadError';
    item.collapsibleState = vscode.TreeItemCollapsibleState.None;
    item.command = info.signInAgain
        ? { command: 'azureDevOps.reauthenticate', title: 'Sign In Again' }
        : { command: retryCommand, title: 'Retry' };
    return item;
}
