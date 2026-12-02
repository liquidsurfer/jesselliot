import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';
import { fileName } from './lib/filename';

/**
 * The tag vocabulary. These are no longer a browsable section of the site —
 * there are no /services/ routes. The collection survives only so that a tag
 * on a project is checked against a known slug at build time, and so the
 * display titles live in one place.
 */
export const SERVICES = [
	'creative-direction',
	'project-management',
	'stage-design',
	'immersive-installation',
	'decor',
	'fabrication',
	'scenic-painting',
	'props-and-set-dec',
] as const;

export type ServiceSlug = (typeof SERVICES)[number];

/**
 * Per-image overrides, keyed by the derived filename (e.g. "enigma-04.jpg").
 * The filesystem manifest is authoritative; anything here wins over it.
 */
const imageMeta = z.object({
	alt: z.string().optional(),
	caption: z.string().optional(),
	credit: z.string().optional(),
	/** Pin an image to the front of the gallery. Lower sorts first. */
	order: z.number().optional(),
});

const projects = defineCollection({
	loader: glob({ base: './src/content/projects', pattern: '**/*.{md,mdx}' }),
	schema: z.object({
		title: z.string(),
		client: z.string().optional(),
		location: z.string(),
		yearStart: z.coerce.number().int(),
		yearEnd: z.preprocess(
			(value) => (value === '' || value === null ? undefined : value),
			z.coerce.number().int().optional(),
		),
		/**
		 * Jess's own description of what she did. Kept as data, but deliberately
		 * rendered NOWHERE — the word "role" must not appear in the UI. The tags
		 * carry this job on the page instead.
		 */
		role: z.string().optional(),
		/** Abstract tags shown on the project. Validated against SERVICES. */
		tags: z.array(z.enum(SERVICES)).min(1),
		summary: z.string(),
		pull: z.string(),
		/**
		 * A project that lives inside another one (Lamps inside The Nest).
		 * The CMS relation stores the parent slug. An empty value is omitted.
		 */
		parent: z.preprocess(
			(value) => (value === '' || value === null ? undefined : value),
			z.string().optional(),
		),

		/**
		 * Projects shot in named parts that flow down one page, each with its
		 * own write-up and its own photographs — Nadia's Womanhood, Still Life
		 * and Orion. `slug` matches the `section` build_assets.py writes into
		 * _manifest.json, which is how the images find their part.
		 */
		sections: z
			.array(
				z.object({
					slug: z.string(),
					title: z.string(),
					body: z.string().default(''),
				}),
			)
			.default([]),

		/**
		 * The single full-screen hero on the project page. A bare filename from
		 * this project's folder, e.g. "enigma-11.jpg". Falls back to the first
		 * gallery image when unset.
		 */
		/**
		 * A bare filename, or a repo path from the editor. Both name the same file.
		 */
		cover: z.preprocess(
			(value) =>
				value === '' || value === null ? undefined : typeof value === 'string' ? fileName(value) : value,
			z.string().optional(),
		),
		/**
		 * The pool the homepage picture box rotates through — one is picked per
		 * page load. Bare filenames, or paths. Empty means "fall back to the cover".
		 * A list item may be a string or `{ image }` depending on the editor widget.
		 */
		landing: z.preprocess((value) => {
			if (value == null || value === '') return [];
			if (!Array.isArray(value)) return value;
			return value
				.map((item) => {
					if (typeof item === 'string') return fileName(item);
					if (item && typeof item === 'object' && 'image' in item && typeof item.image === 'string') {
						return fileName(item.image);
					}
					return '';
				})
				.filter(Boolean);
		}, z.array(z.string())),

		defaultCredit: z.preprocess(
			(value) => (value === '' || value === null ? undefined : value),
			z.string().optional(),
		),
		credits: z.preprocess((value) => {
			if (value == null || value === '') return [];
			if (!Array.isArray(value)) return value;
			return value
				.map((item) => {
					if (typeof item === 'string') return item;
					if (item && typeof item === 'object' && 'credit' in item) return String(item.credit ?? '');
					return '';
				})
				.filter(Boolean);
		}, z.array(z.string())),
		/**
		 * Per-image notes. The editor writes a list; older files may use a map
		 * keyed by filename. Both become the map gallery.ts reads.
		 */
		images: z.preprocess((value) => {
			if (value == null || value === '') return {};
			if (!Array.isArray(value)) return value;
			const record: Record<string, { alt?: string; caption?: string; credit?: string; order?: number }> =
				{};
			for (const item of value) {
				if (!item || typeof item !== 'object' || !('file' in item)) continue;
				const file = fileName(String(item.file ?? ''));
				if (!file) continue;
				const note = item as { alt?: string; caption?: string; credit?: string; order?: unknown };
				record[file] = {
					...(note.alt ? { alt: note.alt } : {}),
					...(note.caption ? { caption: note.caption } : {}),
					...(note.credit ? { credit: note.credit } : {}),
					...(note.order === '' || note.order === null || note.order === undefined
						? {}
						: { order: Number(note.order) }),
				};
			}
			return record;
		}, z.record(imageMeta)),
		/** Paths of photographs uploaded in the editor. The files themselves are what the gallery reads. */
		uploads: z.array(z.string()).optional(),
		order: z.coerce.number().int().default(50),
		draft: z.boolean().default(false),
	}),
});

const services = defineCollection({
	loader: glob({ base: './src/content/services', pattern: '**/*.{md,mdx}' }),
	schema: z.object({
		title: z.string(),
		order: z.coerce.number().int().default(50),
	}),
});

const imageNote = z.object({
	file: z.string(),
	alt: z.string().optional(),
});

/**
 * Page copy that used to be written into the templates. The editor at /admin
 * writes these files. The words are the ones already on the site.
 */
const pages = defineCollection({
	loader: glob({ base: './src/content/pages', pattern: '*.md' }),
	schema: z.discriminatedUnion('page', [
		z.object({
			page: z.literal('home'),
			title: z.string(),
			description: z.string(),
		}),
		z.object({
			page: z.literal('site'),
			email: z.string(),
			whatsapp: z.string(),
			fallbackEmail: z.string(),
			instagram: z.string().optional(),
		}),
		z.object({
			page: z.literal('about'),
			title: z.string(),
			description: z.string(),
			lede: z.string(),
			paragraphs: z.array(z.string()),
			worksAcross: z.array(z.string()),
			interviewUrl: z.string(),
			interviewLabel: z.string(),
			portrait: z.string(),
			portraitAlt: z.string(),
			grid: z.array(z.string()),
			closer: z.string(),
		}),
		z.object({
			page: z.literal('projects'),
			title: z.string(),
			description: z.string(),
			heading: z.string(),
		}),
		z.object({
			page: z.literal('contact'),
			title: z.string(),
			description: z.string(),
			heading: z.string(),
		}),
		z.object({
			page: z.literal('graphics'),
			title: z.string(),
			description: z.string(),
			subtitle: z.string(),
			sections: z.array(
				z.object({
					slug: z.string(),
					title: z.string(),
				}),
			),
			imageNotes: z.array(imageNote).default([]),
			uploadIdentity: z.array(z.string()).optional(),
			uploadPrint: z.array(z.string()).optional(),
			uploadPrintmaking: z.array(z.string()).optional(),
		}),
	]),
});

export const collections = { projects, services, pages };
