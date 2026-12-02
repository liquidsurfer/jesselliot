/** Last path segment, so a CMS path and a bare filename name the same file. */
export function fileName(value: string): string {
	const clean = value.split('?')[0].split('#')[0].replace(/\\/g, '/');
	return clean.split('/').filter(Boolean).pop() || clean;
}
