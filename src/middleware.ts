import { defineMiddleware } from 'astro:middleware';

/**
 * Decap refuses config.yml unless the response says it is YAML. The dev server
 * serves public/ as static files and does not set that header. Production sets
 * it in the Worker, which also rewrites base_url to the request host. This
 * middleware only runs in `astro dev`; a static build does not execute it.
 */
export const onRequest = defineMiddleware(async (context, next) => {
	const response = await next();
	if (context.url.pathname !== '/admin/config.yml') return response;
	const headers = new Headers(response.headers);
	headers.set('content-type', 'text/yaml; charset=utf-8');
	return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
});
