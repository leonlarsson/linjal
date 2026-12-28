import { APP_NAME, APP_URL } from "./app";

/** Between a page's name and the app's in its title: a spaced dash, not a dot. */
const TITLE_SEPARATOR = " — ";

/** A preview picture in `public/`: 1200 × 630, or twice that for a page that stands for itself. */
export interface IPreviewImage {
	path: string;
	/** What it shows. */
	alt: string;
	isLarge?: boolean;
}

/** What a page's head says of its picture. */
export const previewMeta = ({ path, alt, isLarge = false }: IPreviewImage) => [
	{ property: "og:image", content: `${APP_URL}${path}` },
	{ property: "og:image:width", content: isLarge ? "2400" : "1200" },
	{ property: "og:image:height", content: isLarge ? "1260" : "630" },
	{ property: "og:image:alt", content: alt },
	{ name: "twitter:image", content: `${APP_URL}${path}` },
];

/** The app's own preview picture, for its start page and any page without one of its own. */
export const APP_PREVIEW_IMAGE = {
	path: "/og.jpg",
	isLarge: true,
	alt: `${APP_NAME}, a free vector art editor and pattern generator: a sun, half of it drawn in lines and points, half filled with patterns`,
};

/** The editor's, which templates and shared documents show too. */
export const EDITOR_PREVIEW_IMAGE = {
	path: "/og-editor.jpg",
	isLarge: true,
	alt: `${APP_NAME}'s editor: a glass prism selected, and light going through it in every color`,
};

/** The editor's with the pixel tools in hand. */
export const PIXELS_PREVIEW_IMAGE = {
	path: "/og-pixels.jpg",
	isLarge: true,
	alt: `${APP_NAME}'s pixel art: a row of tall houses with lit windows by a canal, under a full moon`,
};

/** The patterns' start page's, which their list of examples shows too. */
export const PATTERNS_PREVIEW_IMAGE = {
	path: "/og-patterns.jpg",
	isLarge: true,
	alt: `${APP_NAME}'s patterns: nine circles, each another pattern: arches, a city, a spiral, wildflowers, a sunset, cubes, a shell, a weave and a vine`,
};

/** The pattern editor's. */
export const PATTERN_EDITOR_PREVIEW_IMAGE = {
	path: "/og-pattern-editor.jpg",
	isLarge: true,
	alt: `${APP_NAME}'s pattern editor: a dark sun over orange hills, held by its handles, with the way it moves`,
};

/** The pattern generator's, which a pattern's share link shows too. */
export const GENERATOR_PREVIEW_IMAGE = {
	path: "/og-generator.jpg",
	isLarge: true,
	alt: `${APP_NAME}'s pattern generator: a sun cut in strips, each another pattern: a city, a weave, a shell, a harbor and leaves`,
};

/**
 * What the patterns say of themselves, on their start page and in the generator alike: the start
 * page's own line, with the word people search for.
 */
export const patternsHead = (kindCount: number, title = "Pattern generator") => ({
	title,
	description: `An infinite art machine. Generate vector art and wallpapers from ${kindCount} kinds of pattern, each yours to change and set in motion. Free, in your browser. Save as PNG, SVG, GIF or video.`,
	path: "/patterns",
	image: PATTERNS_PREVIEW_IMAGE,
});

interface IPageHead {
	/** The page's own name, given before the app's, or nothing for the app's first page. */
	title?: string;
	/** A title said whole, where the app's name belongs inside it (a share link's). */
	wholeTitle?: string;
	description: string;
	/** The page's path, from the slash. */
	path: string;
	/** The page to know it by in a search, where that's another than its own (`path`). */
	knownAs?: string;
	/** A preview picture of the page's own. */
	image?: IPreviewImage;
}

/**
 * What a page says about itself to search engines and to whatever draws a preview of a link to
 * it: its title, its description and the one address it's known by. A route's own meta replace
 * the root's of the same name, so a page only gives what differs.
 */
export const pageHead = ({ title, wholeTitle, description, path, knownAs, image }: IPageHead) => {
	const fullTitle =
		wholeTitle ??
		(title ? `${title}${TITLE_SEPARATOR}${APP_NAME}` : `${APP_NAME}: SVG editor and animator`);
	const urlOf = (of: string) => `${APP_URL}${of === "/" ? "" : of}`;

	return {
		meta: [
			{ title: fullTitle },
			{ name: "description", content: description },
			{ property: "og:title", content: fullTitle },
			{ property: "og:description", content: description },
			{ property: "og:url", content: urlOf(path) },
			{ name: "twitter:title", content: fullTitle },
			{ name: "twitter:description", content: description },
			...(image ? previewMeta(image) : []),
		],
		links: [{ rel: "canonical", href: urlOf(knownAs ?? path) }],
	};
};

/** What the overprint page says of itself. */
export const overprintHead = () =>
	pageHead({
		title: "Overprint",
		description:
			"Print patterns over each other in see-through inks, and watch new colors appear where they cross. Slide them by hand, or throw a new print. Free, in your browser. Save as PNG or SVG.",
		path: "/patterns/overprint",
		image: {
			path: "/og-overprint.jpg",
			isLarge: true,
			alt: "A framed print of a red ring over blue rays, darker where the two inks cross",
		},
	});

/** What Explore says of itself. */
export const exploreHead = () =>
	pageHead({
		title: "Explore patterns",
		description:
			"Point at a pattern and go into it, and find others like it all round, for as far as you like. Take any of them with you. Free, in your browser. Save as PNG, SVG, GIF or video.",
		path: "/patterns/explore",
		image: {
			path: "/og-explore.jpg",
			isLarge: true,
			alt: "A pattern of a lake at sunset, large, with others round it: cubes, fans, a weave, waves and dots",
		},
	});

/** What Slice says of itself. */
export const sliceHead = () =>
	pageHead({
		title: "Slice",
		description:
			"Draw a line across a pattern and another opens on its other side: a city meets a mountain range, a shell a starburst. Free, in your browser. Save as PNG or SVG, or open it in the editor.",
		path: "/patterns/slice",
		image: {
			path: "/og-slice.jpg",
			isLarge: true,
			alt: "A lake at sunset and a city of tall houses, side by side along one slanting cut",
		},
	});
