/** Last path segment, so a CMS image path and a bare filename name the same file. */
export function filename(value: string | undefined | null): string | undefined {
	if (!value) return undefined;
	const clean = value.split('?')[0]?.split('#')[0] ?? '';
	const base = clean.split('/').filter(Boolean).pop();
	return base || undefined;
}
