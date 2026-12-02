import { getEntry, type CollectionEntry } from 'astro:content';

const ids = ['home', 'about', 'contact', 'projects-index', 'graphics', 'site', 'not-found'] as const;

export type PageId = (typeof ids)[number];

export async function page(id: PageId): Promise<CollectionEntry<'pages'>> {
	const entry = await getEntry('pages', id);
	if (!entry) throw new Error(`Missing src/content/pages/${id}.md`);
	return entry;
}
