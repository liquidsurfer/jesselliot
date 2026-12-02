import assert from 'node:assert/strict';
import test from 'node:test';
import { handleAuth } from './auth.ts';
import { rewriteAdminConfig } from './config.ts';

const env = { GITHUB_CLIENT_ID: 'iv1.example', GITHUB_CLIENT_SECRET: 'secret' };

test('login redirects to GitHub and stores a state cookie', async () => {
	const response = await handleAuth(new Request('https://jesselliot.com/api/auth'), env);
	assert.equal(response.status, 302);
	const location = new URL(response.headers.get('location') ?? '');
	assert.equal(location.origin, 'https://github.com');
	assert.equal(location.pathname, '/login/oauth/authorize');
	assert.equal(location.searchParams.get('client_id'), env.GITHUB_CLIENT_ID);
	assert.equal(location.searchParams.get('redirect_uri'), 'https://jesselliot.com/api/auth/callback');
	assert.equal(location.searchParams.get('scope'), 'repo');
	const cookie = response.headers.get('set-cookie') ?? '';
	assert.match(cookie, /cms_oauth_state=/);
	assert.match(cookie, /HttpOnly/);
	assert.match(cookie, /Secure/);
	assert.equal(cookie.match(/cms_oauth_state=([^;]+)/)?.[1], location.searchParams.get('state'));
});

test('callback rejects a state that does not match the cookie', async () => {
	const response = await handleAuth(
		new Request('https://jesselliot.com/api/auth/callback?code=abc&state=nope', {
			headers: { cookie: 'cms_oauth_state=other' },
		}),
		env,
		async () => {
			throw new Error('token endpoint must not be called');
		},
	);
	assert.equal(response.status, 403);
	assert.doesNotMatch(await response.text(), /access_token|gho_/);
});

test('callback posts Decap a token and nothing else', async () => {
	const response = await handleAuth(
		new Request('https://jesselliot.com/api/auth/callback?code=abc&state=state-1', {
			headers: { cookie: 'cms_oauth_state=state-1' },
		}),
		env,
		async () =>
			new Response(JSON.stringify({ access_token: 'gho_test', token_type: 'bearer' }), {
				headers: { 'content-type': 'application/json' },
			}),
	);
	assert.equal(response.status, 200);
	const html = await response.text();
	assert.match(html, /authorizing:github/);
	assert.match(html, /authorization:github:success:/);
	assert.match(html, /gho_test/);
	assert.doesNotMatch(html, /GITHUB_CLIENT_SECRET|client_secret/);
});

test('a missing secret does not start the GitHub redirect', async () => {
	const response = await handleAuth(new Request('http://localhost/api/auth'), {});
	assert.equal(response.status, 500);
	assert.match(await response.text(), /GITHUB_CLIENT_ID/);
});

test('admin config keeps its collection settings and takes the request host', () => {
	const next = rewriteAdminConfig(
		'backend:\n  name: github\n  base_url: https://jesselliot.com\n',
		'https://jesselliot.samjohnhenderson.workers.dev',
	);
	assert.match(next, /^ {2}base_url: https:\/\/jesselliot\.samjohnhenderson\.workers\.dev$/m);
	assert.match(next, /name: github/);
});
