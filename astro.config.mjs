// @ts-check
import { copyFileSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

const root = dirname(fileURLToPath(import.meta.url));

/** The editor bundle is served as a static file. Copy it on dev and on build. */
function copyDecapAdmin() {
	return {
		name: 'copy-decap-admin',
		hooks: {
			'astro:config:setup': () => {
				const from = join(root, 'node_modules/decap-cms/dist/decap-cms.js');
				const to = join(root, 'public/admin/decap-cms.js');
				mkdirSync(dirname(to), { recursive: true });
				copyFileSync(from, to);
			},
		},
	};
}

/** Draft projects stay out of the sitemap. Nothing is drafted today. */
function draftProjectPaths() {
	const dir = join(root, 'src/content/projects');
	const blocked = new Set();
	for (const name of readdirSync(dir)) {
		if (!name.endsWith('.md') && !name.endsWith('.mdx')) continue;
		const text = readFileSync(join(dir, name), 'utf8');
		if (/^draft:\s*true\s*$/m.test(text)) {
			blocked.add(`/projects/${name.replace(/\.mdx?$/, '')}/`);
		}
	}
	return blocked;
}

const drafts = draftProjectPaths();

// https://astro.build/config
export default defineConfig({
	site: 'https://jesselliot.com',

	integrations: [
		mdx(),
		sitemap({
			filter: (page) => {
				const path = new URL(page).pathname;
				if (path.startsWith('/admin')) return false;
				return !drafts.has(path);
			},
		}),
		copyDecapAdmin(),
	],

	// Vite serves public/admin/index.html only at that exact path. /admin and
	// /admin/ are rewritten to it in dev. The deployed Worker does the same
	// via html_handling in wrangler.jsonc.
	vite: {
		plugins: [
			{
				name: 'admin-index',
				configureServer(server) {
					server.middlewares.use((req, _res, next) => {
						if (!req.url) return next();
						const q = req.url.indexOf('?');
						const path = q === -1 ? req.url : req.url.slice(0, q);
						const search = q === -1 ? '' : req.url.slice(q);
						if (path === '/admin' || path === '/admin/') {
							req.url = `/admin/index.html${search}`;
						}
						next();
					});
				},
			},
		],
	},

	image: {
		// Every <Image> is responsive by default: Astro emits a srcset and the
		// sizing CSS, so we never hand-write breakpoints per image.
		layout: 'constrained',
		responsiveStyles: true,
		objectFit: 'cover',
		objectPosition: 'center',
	},

	// Fonts are self-hosted via @fontsource-variable packages, imported in
	// src/styles/global.css, with --font-display / --font-ui defined in
	// tokens.css.
	//
	// Deliberately NOT Astro's font provider API. That API fetches from
	// fonts.google.com at build time, which makes every deploy depend on a
	// third-party host being reachable from Cloudflare's build container — and
	// when it isn't, the build still succeeds, emits no @font-face, leaves the
	// CSS variables undefined and silently ships the whole site in the browser's
	// default serif. A npm dependency cannot fail that way.
});
