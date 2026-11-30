import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import {
    isAuthFailure,
    isNetworkError,
    isSignInPageResponse,
    redactSecrets,
    SIGN_IN_PAGE_CODE,
    signInPageError,
    summarizePayload
} from '../../utils/httpErrors';

/** Shaped like the page Azure DevOps sent back with a 203 in a user's debug log (values made up). */
const SIGN_IN_PAGE = `

<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Strict//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-strict.dtd">
<html lang="en-US">
<head><title>
            Azure DevOps Services | Sign In
</title></head>
<body>
    <input name="__RequestVerificationToken" type="hidden" value="SECRET-FORM-TOKEN-1234567890" /><input name="__RequestVerificationToken2" type="hidden" value="SECRET-FORM-TOKEN-2" />
    <script class="options" type="application/json">{"providerOptions":{"orgIdAuthUrl":"https://login.microsoftonline.com/x/oauth2/authorize?client_id=abc\\u0026nonce=SECRET-NONCE-123\\u0026state=realm%3Ddev.azure.com%26nonce%3DSECRET-NONCE-456%26protocol%3Dwsfederation"}}</script>
</body>
</html>`;

test('a 203 or an HTML body is the sign-in page, JSON and binary downloads are not', () => {
    assert.equal(isSignInPageResponse({ status: 203, data: SIGN_IN_PAGE, headers: {} }), true);
    assert.equal(isSignInPageResponse({ status: 200, data: SIGN_IN_PAGE, headers: {} }), true);
    assert.equal(isSignInPageResponse({ status: 200, data: '', headers: { 'Content-Type': 'text/html; charset=utf-8' } }), true);
    assert.equal(isSignInPageResponse({ status: 200, data: { workItems: [] }, headers: { 'content-type': 'application/json' } }), false);
    assert.equal(isSignInPageResponse({ status: 200, data: Buffer.from('<html>'), headers: {}, config: { responseType: 'arraybuffer' } }), false);
    assert.equal(isSignInPageResponse(undefined), false);
});

test('axios-style headers with get() are read too', () => {
    const headers = { get: (name: string) => (name.toLowerCase() === 'content-type' ? 'text/html' : undefined) };
    assert.equal(isSignInPageResponse({ status: 200, data: '', headers }), true);
});

test('the sign-in page error counts as an auth failure and drops the HTML', () => {
    const error = signInPageError({ status: 203, data: SIGN_IN_PAGE, headers: {}, config: { url: '/ProdDev/_apis/wit/wiql' } }) as any;
    assert.equal(error.code, SIGN_IN_PAGE_CODE);
    assert.equal(error.response.status, 203);
    assert.ok(!JSON.stringify(error.response.data).includes('SECRET'));
    assert.equal(isAuthFailure(error), true);
    assert.equal(isAuthFailure({ response: { status: 401 } }), true);
    assert.equal(isAuthFailure({ response: { status: 403 } }), false);
    assert.equal(isNetworkError(error), false);
});

test('network failures are recognised by code, message, or the parts of an AggregateError', () => {
    assert.equal(isNetworkError({ code: 'ETIMEDOUT', message: 'connect ETIMEDOUT' }), true);
    assert.equal(isNetworkError({ code: 'ERR_NETWORK', message: 'Network Error' }), true);
    // What Node reports when both the IPv4 and IPv6 connects fail, as in the user's log
    const aggregate = Object.assign(new Error(''), {
        errors: [
            Object.assign(new Error('connect ETIMEDOUT 150.171.75.16:443'), { code: 'ETIMEDOUT' }),
            Object.assign(new Error('connect ENETUNREACH 2603:1061:10:2::16:443'), { code: 'ENETUNREACH' })
        ]
    });
    assert.equal(isNetworkError(aggregate), true);
    assert.equal(isNetworkError(new Error('connect ETIMEDOUT 150.171.75.16:443; connect ENETUNREACH 2603:1061:10:2::16:443')), true);
    assert.equal(isNetworkError({ code: 'ETIMEDOUT', response: { status: 504 } }), false);
    assert.equal(isNetworkError(new Error('boom')), false);
    assert.equal(isNetworkError(undefined), false);
});

test('an HTML payload is summarised in one line with no tokens', () => {
    const summary = String(summarizePayload(SIGN_IN_PAGE));
    assert.match(summary, /^<HTML page, \d+ characters, title "Azure DevOps Services \| Sign In"; body not logged>$/);
    assert.ok(!summary.includes('SECRET'));
});

test('JSON payloads pass through, other text is redacted and cut', () => {
    const json = { count: 0, value: [] };
    assert.equal(summarizePayload(json), json);
    const long = `token=${'x'.repeat(20)} ` + 'y'.repeat(1000);
    const text = String(summarizePayload(`?${long}`));
    assert.ok(text.length < 600);
    assert.ok(!text.includes('xxxxxxxxxxxxxxxxxxxx'));
});

test('secrets are redacted from text', () => {
    const redacted = redactSecrets(SIGN_IN_PAGE);
    assert.ok(!redacted.includes('SECRET'), redacted);
    assert.match(redacted, /name="__RequestVerificationToken" type="hidden" value="\[redacted\]"/);
    assert.equal(redactSecrets('Authorization: Bearer abcdefghijklmnop'), 'Authorization: Bearer [redacted]');
    assert.equal(redactSecrets('Basic OnBhdC10b2tlbi12YWx1ZQ=='), 'Basic [redacted]');
    assert.equal(redactSecrets('jwt eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.abcdefg'), 'jwt [redacted-jwt]');
    assert.equal(redactSecrets('{"accessToken":"abc","name":"x"}'), '{"accessToken":"[redacted]","name":"x"}');
    assert.equal(redactSecrets('GET /_apis/wit/wiql?api-version=7.1'), 'GET /_apis/wit/wiql?api-version=7.1');
});
