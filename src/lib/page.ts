import { getEntry, type CollectionEntry } from 'astro:content';

type PageData = CollectionEntry<'pages'>['data'];
type PageId = PageData['page'];

/** One page file. A missing file fails the build rather than rendering a blank. */
export async function pageData<T extends PageId>(id: T) {
	const entry = await getEntry('pages', id);
	if (!entry || entry.data.page !== id) {
		throw new Error(`src/content/pages/${id}.md is missing or its page id is wrong.`);
	}
	return entry.data as Extract<PageData, { page: T }>;
}
