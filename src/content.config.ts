import { defineCollection, reference, z } from 'astro:content';
import { glob } from 'astro/loaders';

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

/** Decap writes "" or null for an optional it didn't fill in. */
const blankToUndefined = (value: unknown) => (value === null || value === '' ? undefined : value);

const optionalString = z.preprocess(blankToUndefined, z.string().optional());
const optionalInt = z.preprocess(blankToUndefined, z.number().int().optional());

const imageMeta = z.object({
	alt: optionalString,
	caption: optionalString,
	credit: optionalString,
	/** Pin an image to the front of the gallery. Lower sorts first. */
	order: optionalInt,
	role: z.preprocess(blankToUndefined, z.enum(['hero', 'top-landscape', 'signs']).optional()),
	/** Section slug, for a project split into named parts (Nadia). */
	section: optionalString,
});

/**
 * The CMS writes photograph notes as a list, because that is what its editor
 * can show. Older files, and the pipeline, use a map keyed by filename. Both
 * are accepted; gallery.ts folds the list back into the map.
 */
const imageNote = imageMeta.extend({
	file: z.string(),
});

const projects = defineCollection({
	loader: glob({ base: './src/content/projects', pattern: '**/*.{md,mdx}' }),
	schema: z.object({
		title: z.string(),
		client: optionalString,
		location: z.string(),
		yearStart: z.number().int(),
		yearEnd: optionalInt,
		/**
		 * Jess's own description of what she did. Kept as data, but deliberately
		 * rendered NOWHERE — the word "role" must not appear in the UI. The tags
		 * carry this job on the page instead.
		 */
		role: optionalString,
		/** Abstract tags shown on the project. Validated against SERVICES. */
		tags: z.array(z.enum(SERVICES)).min(1),
		summary: z.string(),
		pull: z.string(),
		parent: z.preprocess(blankToUndefined, reference('projects').optional()),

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
					body: z.string(),
				}),
			)
			.default([]),

		/**
		 * The single full-screen hero on the project page. A bare filename from
		 * this project's folder, e.g. "enigma-11.jpg". Falls back to the first
		 * gallery image when unset.
		 */
		cover: optionalString,
		/**
		 * The pool the homepage picture box rotates through — one is picked per
		 * page load. Bare filenames. Empty means "fall back to the cover".
		 */
		landing: z.array(z.string()).default([]),

		defaultCredit: optionalString,
		credits: z.array(z.string()).default([]),
		images: z.union([z.array(imageNote), z.record(imageMeta)]).default({}),
		order: z.number().int().default(50),
		draft: z.boolean().default(false),
	}),
});

const services = defineCollection({
	loader: glob({ base: './src/content/services', pattern: '**/*.{md,mdx}' }),
	schema: z.object({
		title: z.string(),
		order: z.number().int().default(50),
	}),
});

const pages = defineCollection({
	loader: glob({ base: './src/content/pages', pattern: '*.md' }),
	schema: z.discriminatedUnion('kind', [
		z.object({
			kind: z.literal('home'),
			title: z.string(),
			description: z.string(),
		}),
		z.object({
			kind: z.literal('about'),
			title: z.string(),
			description: z.string(),
			lede: z.string(),
			worksLabel: z.string(),
			worksAcross: z.array(z.string()),
			interviewLabel: z.string(),
			interviewUrl: z.string(),
			portrait: z.string(),
			portraitAlt: z.string(),
			grid: z.array(z.string()).default([]),
			closer: optionalString,
		}),
		z.object({
			kind: z.literal('contact'),
			title: z.string(),
			description: z.string(),
			eyebrow: z.string(),
			heading: z.string(),
			fallbackEmail: z.string(),
		}),
		z.object({
			kind: z.literal('projects'),
			title: z.string(),
			description: z.string(),
			eyebrow: z.string(),
			heading: z.string(),
		}),
		z.object({
			kind: z.literal('graphics'),
			title: z.string(),
			description: z.string(),
			subtitle: z.string(),
		}),
		z.object({
			kind: z.literal('site'),
			name: z.string(),
			email: z.string(),
			whatsapp: z.string(),
			instagram: z.string().default(''),
			nav: z.array(z.object({ href: z.string(), label: z.string() })),
		}),
		z.object({
			kind: z.literal('notFound'),
			title: z.string(),
			description: z.string(),
			eyebrow: z.string(),
			heading: z.string(),
			primaryLabel: z.string(),
			primaryHref: z.string(),
			secondaryLabel: z.string(),
			secondaryHref: z.string(),
		}),
	]),
});

const graphics = defineCollection({
	loader: glob({ base: './src/content/graphics', pattern: '*.md' }),
	schema: z.object({
		title: z.string(),
		order: z.number().int().default(50),
		images: z
			.array(
				z.object({
					file: z.string(),
					alt: optionalString,
				}),
			)
			.default([]),
	}),
});

export const collections = { projects, services, pages, graphics };
