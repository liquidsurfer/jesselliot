/** Point the CMS login at whichever host actually served this admin. */
export function rewriteAdminConfig(yaml: string, origin: string): string {
	const line = /^([ \t]*)base_url:\s*\S+[ \t]*$/m;
	if (!line.test(yaml)) {
		throw new Error('public/admin/config.yml is missing a base_url line');
	}
	return yaml.replace(line, `$1base_url: ${origin}`);
}

export async function adminConfigResponse(
	request: Request,
	assets: { fetch: (input: Request) => Promise<Response> },
): Promise<Response> {
	const url = new URL(request.url);
	const asset = await assets.fetch(request);
	if (!asset.ok) return asset;
	const yaml = rewriteAdminConfig(await asset.text(), url.origin);
	return new Response(yaml, {
		status: 200,
		headers: {
			'content-type': 'text/yaml; charset=utf-8',
			'cache-control': 'no-store',
		},
	});
}
