/**
 * Recognises the ways an Azure DevOps request can fail without a clean HTTP error, so a
 * failure never looks like an empty list:
 *
 * - When the token has expired or isn't accepted, Azure DevOps may answer a REST call with
 *   HTTP 203 (or 200) and its HTML "Sign In" page instead of a 401. Read as JSON, that page has
 *   no `value` or `workItems`, so every view would quietly show "no items".
 * - When the network is down, axios fails with a Node error code (ETIMEDOUT, ENETUNREACH...)
 *   and no response.
 *
 * This module has no `vscode` import so it can be unit tested in plain Node.
 */

/** `code` of the error raised when Azure DevOps answers with its sign-in page. */
export const SIGN_IN_PAGE_CODE = 'ADO_SIGN_IN_PAGE';

const SIGN_IN_PAGE_MESSAGE =
    'Azure DevOps returned its sign-in page instead of data, so the sign-in has expired or is no longer accepted';

interface ResponseLike {
    status?: number;
    headers?: unknown;
    data?: unknown;
    config?: { responseType?: string; url?: string; method?: string };
}

function headerValue(headers: unknown, name: string): string {
    if (!headers || typeof headers !== 'object') {
        return '';
    }
    const h = headers as any;
    if (typeof h.get === 'function') {
        const value = h.get(name);
        if (value !== undefined && value !== null) {
            return String(value);
        }
    }
    const key = Object.keys(h).find(k => k.toLowerCase() === name.toLowerCase());
    return key ? String(h[key] ?? '') : '';
}

/** True when `text` is an HTML document rather than JSON. */
export function looksLikeHtml(text: unknown): boolean {
    return typeof text === 'string' && /^\s*(<!doctype\s+html|<html[\s>]|<\?xml[^>]*>\s*<!doctype\s+html)/i.test(text);
}

/**
 * True when a "successful" response from the REST API is really the sign-in page: HTTP 203
 * (Non-Authoritative Information, which Azure DevOps uses for it), or an HTML body. Binary
 * downloads (attachments) are never treated as the sign-in page.
 */
export function isSignInPageResponse(response: ResponseLike | undefined): boolean {
    if (!response) {
        return false;
    }
    const responseType = response.config?.responseType;
    if (responseType && responseType !== 'json' && responseType !== 'text') {
        return false;
    }
    if (response.status === 203) {
        return true;
    }
    if (/text\/html/i.test(headerValue(response.headers, 'content-type'))) {
        return true;
    }
    return looksLikeHtml(response.data);
}

/**
 * The error raised in place of a sign-in page response. It looks like an axios error with a
 * response, so existing handlers and log formatting work, but the HTML body is dropped.
 */
export function signInPageError(response: ResponseLike & { request?: unknown }): Error {
    const error = new Error(SIGN_IN_PAGE_MESSAGE) as Error & Record<string, unknown>;
    error.name = 'AzureDevOpsSignInRequired';
    error.code = SIGN_IN_PAGE_CODE;
    error.isAxiosError = true;
    error.config = response.config;
    error.request = response.request;
    error.response = { ...response, data: { message: SIGN_IN_PAGE_MESSAGE } };
    return error;
}

/** True when the fix is to sign in again: a 401, or the sign-in page served instead of data. */
export function isAuthFailure(error: unknown): boolean {
    const err = error as any;
    return err?.code === SIGN_IN_PAGE_CODE || err?.response?.status === 401;
}

const NETWORK_CODES = new Set([
    'ETIMEDOUT', 'ENETUNREACH', 'EHOSTUNREACH', 'ECONNREFUSED', 'ECONNRESET', 'ECONNABORTED',
    'ENOTFOUND', 'EAI_AGAIN', 'EPIPE', 'ENETDOWN', 'ERR_NETWORK', 'ERR_SOCKET_CONNECTION_TIMEOUT'
]);

const NETWORK_MESSAGE = /\b(ETIMEDOUT|ENETUNREACH|EHOSTUNREACH|ECONNREFUSED|ECONNRESET|ENOTFOUND|EAI_AGAIN|ENETDOWN)\b|network error|socket hang up|timeout of \d+ms exceeded/i;

/** True when the request never got an answer: offline, DNS failure, timeout, refused connection. */
export function isNetworkError(error: unknown): boolean {
    const err = error as any;
    if (!err || err.response) {
        return false;
    }
    if (typeof err.code === 'string' && NETWORK_CODES.has(err.code)) {
        return true;
    }
    // Node reports a failed IPv4 + IPv6 connect as an AggregateError whose parts carry the codes.
    if (Array.isArray(err.errors) && err.errors.some((inner: unknown) => isNetworkError(inner))) {
        return true;
    }
    if (err.cause && err.cause !== err && isNetworkError(err.cause)) {
        return true;
    }
    return NETWORK_MESSAGE.test(String(err.message ?? ''));
}

const MAX_TEXT_PAYLOAD = 500;

/**
 * Hides secrets that can appear in response bodies and messages: anti-forgery tokens, nonces,
 * authorization headers, JWTs and token query parameters.
 */
export function redactSecrets(text: string): string {
    return text
        // <input name="__RequestVerificationToken" value="..."> and similar hidden fields, in either attribute order
        .replace(/(name=["']?(?:__RequestVerificationToken|[\w-]*(?:token|nonce|csrf|state|code)[\w-]*)["']?[^>]*?\bvalue=)(["'])[^"']*\2/gi, '$1$2[redacted]$2')
        .replace(/(value=)(["'])[^"']*\2([^>]*?\bname=["']?(?:__RequestVerificationToken|[\w-]*(?:token|nonce|csrf)[\w-]*)["']?)/gi, '$1$2[redacted]$2$3')
        .replace(/(\bnonce=)(["'])[^"']*\2/gi, '$1$2[redacted]$2')
        .replace(/("(?:__RequestVerificationToken|[\w-]*(?:token|nonce|csrf|secret|password)[\w-]*)"\s*:\s*")[^"]*(")/gi, '$1[redacted]$2')
        .replace(/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{8,}/g, '$1 [redacted]')
        .replace(/\beyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]*/g, '[redacted-jwt]')
        // token=..., also inside JSON-escaped (\u0026) or URL-encoded (%26 ... %3D) redirect URLs
        .replace(
            /((?:[?&#]|\\u0026|%26)(?:access_token|id_token|refresh_token|code|client_secret|sig|token|nonce|state)(?:=|%3D))[^&#\s"'<>\\]+?(?=\\u0026|%26|[&#\s"'<>]|$)/gi,
            '$1[redacted]'
        );
}

/**
 * A response body made safe and short for the debug log. JSON is passed on as is (the logger
 * cuts it to 2000 characters); an HTML page becomes a one-line summary with its title; other
 * text is cut to 500 characters. Secrets are redacted either way.
 */
export function summarizePayload(data: unknown): unknown {
    if (typeof data !== 'string') {
        return data;
    }
    if (looksLikeHtml(data)) {
        const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(data)?.[1]?.replace(/\s+/g, ' ').trim();
        return `<HTML page, ${data.length} characters${title ? `, title "${redactSecrets(title)}"` : ''}; body not logged>`;
    }
    const text = redactSecrets(data);
    return text.length > MAX_TEXT_PAYLOAD ? `${text.slice(0, MAX_TEXT_PAYLOAD)}… (${data.length} characters)` : text;
}
