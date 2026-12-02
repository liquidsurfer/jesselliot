/**
 * The editor's GitHub login is a popup handshake. This checks the worker
 * side of it without talking to GitHub: the redirect, the state cookie, and
 * the postMessage the editor listens for.
 */
import assert from 'node:assert/strict';
import { handleAuth } from '../worker/auth.ts';

const env = {
	OAUTH_GITHUB_CLIENT_ID: 'client-id',
	OAUTH_GITHUB_CLIENT_SECRET: 'client-secret',
};

const origin = 'https://jesselliot.samjohnhenderson.workers.dev';

const missing = await handleAuth(new Request(`${origin}/api/auth`), {});
assert.equal(missing.status, 500);
assert.equal(missing.headers.get('location'), null);

const start = await handleAuth(
	new Request(`${origin}/api/auth?provider=github&scope=repo&site_id=example`),
	env,
);
assert.equal(start.status, 302);
const location = new URL(start.headers.get('location') ?? '');
assert.equal(location.origin, 'https://github.com');
assert.equal(location.pathname, '/login/oauth/authorize');
assert.equal(location.searchParams.get('client_id'), 'client-id');
assert.equal(location.searchParams.get('scope'), 'repo');
assert.equal(location.searchParams.get('redirect_uri'), `${origin}/api/auth/callback`);
const state = location.searchParams.get('state');
assert.ok(state);
const cookie = start.headers.get('set-cookie') ?? '';
assert.ok(cookie.includes(`decap_oauth_state=${state}`));

const oddScope = await handleAuth(new Request(`${origin}/api/auth?scope=delete_repo`), env);
assert.equal(new URL(oddScope.headers.get('location') ?? '').searchParams.get('scope'), 'repo');

const originalFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
	const body = JSON.parse(String(init?.body));
	assert.equal(body.client_secret, 'client-secret');
	assert.equal(body.code, 'abc');
	assert.equal(body.redirect_uri, `${origin}/api/auth/callback`);
	return new Response(JSON.stringify({ access_token: 'gho_test' }), {
		headers: { 'content-type': 'application/json' },
	});
};

try {
	const bad = await handleAuth(
		new Request(`${origin}/api/auth/callback?code=abc&state=nope`, {
			headers: { cookie: `decap_oauth_state=${state}` },
		}),
		env,
	);
	assert.equal(bad.status, 400);
	assert.equal((await bad.text()).includes('gho_test'), false);

	const callback = await handleAuth(
		new Request(`${origin}/api/auth/callback?code=abc&state=${state}`, {
			headers: { cookie: `decap_oauth_state=${state}` },
		}),
		env,
	);
	assert.equal(callback.status, 200);
	const page = await callback.text();
	assert.match(page, /authorizing:github/);
	const assigned = page.match(/var message = (".*");/);
	assert.ok(assigned);
	const message = JSON.parse(assigned[1]);
	assert.equal(
		message,
		'authorization:github:success:{"token":"gho_test","provider":"github"}',
	);
	assert.equal(page.includes('client-secret'), false);
} finally {
	globalThis.fetch = originalFetch;
}

console.log('auth handshake ok');
