/**
 * GitHub OAuth for the editor at /admin.
 *
 * Decap cannot hold the client secret in the browser. It opens
 * /api/auth, this worker sends the person to GitHub, and the callback
 * hands the token back to the editor window with postMessage. The message
 * shape is the one Decap's authenticator listens for.
 *
 * Secrets, set with `wrangler secret put` or in the dashboard under
 * Workers → jesselliot → Settings → Variables and Secrets:
 *
 *   OAUTH_GITHUB_CLIENT_ID
 *   OAUTH_GITHUB_CLIENT_SECRET
 *
 * The GitHub OAuth app's callback URL has to be exactly
 * {origin}/api/auth/callback for the origin in public/admin/config.js.
 */

export interface AuthEnv {
	OAUTH_GITHUB_CLIENT_ID?: string;
	OAUTH_GITHUB_CLIENT_SECRET?: string;
}

const ALLOWED_SCOPES = new Set(['repo', 'public_repo', 'user']);
const STATE_COOKIE = 'decap_oauth_state';

const html = (body: string, status = 200, extraHeaders: Record<string, string> = {}) =>
	new Response(body, {
		status,
		headers: {
			'content-type': 'text/html; charset=utf-8',
			'cache-control': 'no-store',
			...extraHeaders,
		},
	});

function readCookie(request: Request, name: string): string | null {
	const header = request.headers.get('cookie');
	if (!header) return null;
	for (const part of header.split(';')) {
		const [key, ...rest] = part.trim().split('=');
		if (key === name) return decodeURIComponent(rest.join('='));
	}
	return null;
}

function scopeFrom(url: URL): string {
	const requested = (url.searchParams.get('scope') || 'repo').split(/[\s,]+/).filter(Boolean);
	if (requested.length && requested.every((part) => ALLOWED_SCOPES.has(part))) {
		return requested.join(' ');
	}
	return 'repo';
}

export async function handleAuth(request: Request, env: AuthEnv): Promise<Response> {
	const url = new URL(request.url);
	const provider = url.searchParams.get('provider');
	if (provider && provider !== 'github') {
		return html('<p>That login is not available.</p>', 400);
	}

	if (!env.OAUTH_GITHUB_CLIENT_ID || !env.OAUTH_GITHUB_CLIENT_SECRET) {
		return html('<p>GitHub login is not set up yet.</p>', 500);
	}

	const redirectUri = `${url.origin}/api/auth/callback`;

	if (url.pathname === '/api/auth') {
		if (request.method !== 'GET') return new Response('Method not allowed', { status: 405 });

		const state = crypto.randomUUID();
		const authorize = new URL('https://github.com/login/oauth/authorize');
		authorize.searchParams.set('client_id', env.OAUTH_GITHUB_CLIENT_ID);
		authorize.searchParams.set('redirect_uri', redirectUri);
		authorize.searchParams.set('scope', scopeFrom(url));
		authorize.searchParams.set('state', state);

		const secure = url.protocol === 'https:' ? '; Secure' : '';
		return new Response(null, {
			status: 302,
			headers: {
				location: authorize.toString(),
				'set-cookie': `${STATE_COOKIE}=${state}; HttpOnly; Path=/; Max-Age=600; SameSite=Lax${secure}`,
				'cache-control': 'no-store',
			},
		});
	}

	if (request.method !== 'GET') return new Response('Method not allowed', { status: 405 });

	const githubError = url.searchParams.get('error');
	if (githubError) {
		return html('<p>GitHub login was cancelled. Close this window and try again.</p>', 400);
	}

	const code = url.searchParams.get('code');
	const state = url.searchParams.get('state');
	const cookie = readCookie(request, STATE_COOKIE);
	const clear = `${STATE_COOKIE}=; HttpOnly; Path=/; Max-Age=0`;
	if (!code || !state || !cookie || state !== cookie) {
		return html('<p>Login failed. Close this window and try again.</p>', 400, { 'set-cookie': clear });
	}

	const tokenResponse = await fetch('https://github.com/login/oauth/access_token', {
		method: 'POST',
		headers: { accept: 'application/json', 'content-type': 'application/json' },
		body: JSON.stringify({
			client_id: env.OAUTH_GITHUB_CLIENT_ID,
			client_secret: env.OAUTH_GITHUB_CLIENT_SECRET,
			code,
			redirect_uri: redirectUri,
			state,
		}),
	});
	const tokenJson = (await tokenResponse.json()) as { access_token?: string };
	if (!tokenJson.access_token) {
		return html('<p>GitHub did not complete the login. Close this window and try again.</p>', 400, {
			'set-cookie': clear,
		});
	}

	// JSON.stringify makes the token a JS string literal, so it cannot break out of the script.
	const message = `authorization:github:success:${JSON.stringify({
		token: tokenJson.access_token,
		provider: 'github',
	})}`;
	const script = `
		(function () {
			if (!window.opener) {
				document.body.textContent = 'Close this window and return to the editor.';
				return;
			}
			var message = ${JSON.stringify(message)};
			function receiveMessage(event) {
				window.opener.postMessage(message, event.origin);
				window.removeEventListener('message', receiveMessage, false);
			}
			window.addEventListener('message', receiveMessage, false);
			window.opener.postMessage('authorizing:github', '*');
		})();
	`;

	return html(`<!doctype html><html><body><script>${script}</script></body></html>`, 200, {
		'set-cookie': clear,
	});
}
