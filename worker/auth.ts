/**
 * GitHub OAuth for Decap CMS.
 *
 * Decap cannot hold the client secret, so the popup opens /api/auth on this
 * Worker. GitHub sends the browser back to /api/auth/callback, and that page
 * posts the token to the CMS with the handshake Decap's authenticator expects:
 * the popup says "authorizing:github", and only answers the echo of that
 * string from its opener.
 *
 * Secrets, set with `wrangler secret put` or in the dashboard under
 * Workers → jesselliot → Settings → Variables and Secrets:
 *
 *   GITHUB_CLIENT_ID
 *   GITHUB_CLIENT_SECRET
 */

export interface AuthEnv {
	GITHUB_CLIENT_ID?: string;
	GITHUB_CLIENT_SECRET?: string;
}

const STATE_COOKIE = 'cms_oauth_state';

function readCookie(header: string | null, name: string): string | null {
	if (!header) return null;
	for (const part of header.split(';')) {
		const [key, ...rest] = part.trim().split('=');
		if (key === name) return decodeURIComponent(rest.join('='));
	}
	return null;
}

/** Decap parses `authorization:github:<status>:<json>`. */
export function authMessage(status: 'success' | 'error', content: unknown): string {
	return `authorization:github:${status}:${JSON.stringify(content)}`;
}

function handshake(message: string): Response {
	const embedded = JSON.stringify(message).replace(/</g, '\\u003c');
	const html = `<!doctype html>
<meta charset="utf-8" />
<title>Signing in</title>
<script>
	const allowed = window.location.origin;
	const message = ${embedded};
	window.addEventListener("message", (event) => {
		if (event.origin !== allowed || event.source !== window.opener) return;
		if (event.data !== "authorizing:github") return;
		window.opener.postMessage(message, allowed);
	});
	if (window.opener) window.opener.postMessage("authorizing:github", allowed);
</script>`;
	return new Response(html, {
		headers: {
			'content-type': 'text/html; charset=utf-8',
			'cache-control': 'no-store',
		},
	});
}

function missingConfig(): Response {
	return new Response(
		'GitHub login is not configured yet. Sam still needs to set GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET on the Worker.',
		{ status: 500, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } },
	);
}

export async function handleAuth(
	request: Request,
	env: AuthEnv,
	fetchImpl: typeof fetch = fetch,
): Promise<Response> {
	const url = new URL(request.url);
	if (request.method !== 'GET') {
		return new Response('Method not allowed', { status: 405, headers: { allow: 'GET' } });
	}

	if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) return missingConfig();

	if (url.pathname === '/api/auth') {
		const state = crypto.randomUUID();
		const authorize = new URL('https://github.com/login/oauth/authorize');
		authorize.searchParams.set('client_id', env.GITHUB_CLIENT_ID);
		authorize.searchParams.set('redirect_uri', `${url.origin}/api/auth/callback`);
		authorize.searchParams.set('scope', 'repo');
		authorize.searchParams.set('state', state);
		const secure = url.protocol === 'https:' ? '; Secure' : '';
		return new Response(null, {
			status: 302,
			headers: {
				location: authorize.toString(),
				'set-cookie': `${STATE_COOKIE}=${state}; Path=/; HttpOnly; SameSite=Lax; Max-Age=600${secure}`,
				'cache-control': 'no-store',
			},
		});
	}

	if (url.pathname === '/api/auth/callback') {
		const state = url.searchParams.get('state');
		const expected = readCookie(request.headers.get('cookie'), STATE_COOKIE);
		if (!state || state !== expected) {
			return new Response('Sign-in could not be checked. Close this window and try again.', {
				status: 403,
				headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
			});
		}

		const code = url.searchParams.get('code');
		const denied = url.searchParams.get('error');
		if (!code || denied) {
			return handshake(authMessage('error', { message: denied || 'GitHub did not return a code.' }));
		}

		const tokenResponse = await fetchImpl('https://github.com/login/oauth/access_token', {
			method: 'POST',
			headers: { accept: 'application/json', 'content-type': 'application/json' },
			body: JSON.stringify({
				client_id: env.GITHUB_CLIENT_ID,
				client_secret: env.GITHUB_CLIENT_SECRET,
				code,
				redirect_uri: `${url.origin}/api/auth/callback`,
			}),
		});
		const token = (await tokenResponse.json().catch(() => ({}))) as {
			access_token?: string;
			error?: string;
			error_description?: string;
		};
		if (!tokenResponse.ok || !token.access_token) {
			return handshake(
				authMessage('error', {
					message: token.error_description || token.error || 'GitHub did not return a token.',
				}),
			);
		}

		// Decap reads `token`, not GitHub's `access_token`.
		return handshake(authMessage('success', { token: token.access_token, provider: 'github' }));
	}

	return new Response('Not found', { status: 404 });
}
