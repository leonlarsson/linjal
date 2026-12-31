import { APP_NAME, APP_URL, GRADIENTS_ARE_LISTED } from "./app";

/** Between a page's name and the app's in its title: a spaced dash, not a dot. */
const TITLE_SEPARATOR = " — ";

/** A preview picture in `public/`: 1200 × 630 unless it says so. */
export interface IPreviewImage {
	path: string;
	alt: string;
	/** Twice that, for a page that stands for itself. */
	isLarge?: boolean;
	/** Its size, for a picture that wasn't made for this. */
	size?: { width: number; height: number };
}

/** What a page's head says of its picture. */
export const previewMeta = ({
	path,
	alt,
	isLarge = false,
	size: { width, height } = isLarge ? { width: 2400, height: 1260 } : { width: 1200, height: 630 },
}: IPreviewImage) => [
	{ property: "og:image", content: `${APP_URL}${path}` },
	{ property: "og:image:width", content: String(width) },
	{ property: "og:image:height", content: String(height) },
	{ property: "og:image:alt", content: alt },
	{ name: "twitter:image", content: `${APP_URL}${path}` },
];

/** The app's own preview picture, for its start page and any page without one of its own. */
export const APP_PREVIEW_IMAGE = {
	path: "/og.jpg",
	isLarge: true,
	alt: `${APP_NAME}, a free vector art editor and pattern generator: a sun, half of it drawn in lines and points, half filled with patterns`,
};

/** The editor's, which shared documents show too. */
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
 * What the patterns say of themselves, on their start page and in the generator alike.
 * The start page's own line, with the word people search for.
 */
export const patternsHead = (kindCount: number, title = "Pattern generator") => ({
	title,
	description: `An infinite art machine. Generate vector art and wallpapers from ${kindCount} kinds of pattern, each yours to change and set in motion. Free, in your browser. Save as PNG, SVG, GIF or video.`,
	path: "/patterns",
	image: PATTERNS_PREVIEW_IMAGE,
});

/** A page above another: the way to it from the start page, as a search result shows it. */
export interface ICrumb {
	name: string;
	path: string;
}

const urlOf = (path: string) => `${APP_URL}${path === "/" ? "" : path}`;

/** Where a page is on the site, for search engines. The first is always the start page. */
const crumbsScript = (crumbs: ICrumb[]) => ({
	type: "application/ld+json",
	children: JSON.stringify({
		"@context": "https://schema.org",
		"@type": "BreadcrumbList",
		itemListElement: [{ name: APP_NAME, path: "/" }, ...crumbs].map(({ name, path }, i) => ({
			"@type": "ListItem",
			position: i + 1,
			name,
			item: urlOf(path),
		})),
	}),
});

/** The patterns' start page, which every page about patterns is under. */
export const PATTERNS_CRUMB: ICrumb = { name: "Patterns", path: "/patterns" };

/** A finish's, by the end of its page's address, which `scripts/bake-previews.mjs` makes. */
export const previewOfFinish = (slug: string, name: string): IPreviewImage => ({
	path: `/og-finishes/${slug}.jpg`,
	isLarge: true,
	alt: `A pattern with the ${name} finish, and its name beside it`,
});

/** The one of the page with all the finishes. */
export const FINISHES_PREVIEW_IMAGE: IPreviewImage = {
	path: "/og-finishes.jpg",
	isLarge: true,
	alt: "One sun of rings cut in five strips, each with another finish: pixels, ribbed glass, letters, a wireframe and one ink",
};

export const FINISHES_CRUMB: ICrumb = { name: "Finishes", path: "/patterns/finishes" };

interface IPageHead {
	/** The page's own name, given before the app's, or nothing for the app's first page. */
	title?: string;
	/** A title said whole, where the app's name belongs inside it (a share link's). */
	wholeTitle?: string;
	description: string;
	path: string;
	/** The page to know it by in a search, where that's another than its own (`path`). */
	knownAs?: string;
	image?: IPreviewImage;
	/** The pages it's under and itself last, for a page that isn't right under the start page. */
	crumbs?: ICrumb[];
}

/**
 * What a page says about itself to search engines and to whatever draws a preview of a link to it.
 * A route's own meta replace the root's of the same name, so a page only gives what differs.
 */
export const pageHead = ({
	title,
	wholeTitle,
	description,
	path,
	knownAs,
	image,
	crumbs,
}: IPageHead) => {
	const fullTitle =
		wholeTitle ??
		(title
			? `${title}${TITLE_SEPARATOR}${APP_NAME}`
			: `${APP_NAME}: pattern generator, SVG and pixel art editor`);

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
		scripts: crumbs ? [crumbsScript(crumbs)] : [],
	};
};

/** The same head for a page that search engines are to leave out. */
export const leftOutOfSearch = (head: ReturnType<typeof pageHead>) => ({
	...head,
	meta: [...head.meta, { name: "robots", content: "noindex, nofollow" }],
});

const gradientPageHead = (said: IPageHead) =>
	GRADIENTS_ARE_LISTED ? pageHead(said) : leftOutOfSearch(pageHead(said));

/** What the overprint page says of itself. */
export const overprintHead = () =>
	pageHead({
		title: "Overprint pattern maker",
		description:
			"Print patterns over each other in see-through inks, and watch new colors appear where they cross. Slide them by hand, or throw a new print. Free, in your browser. Save as PNG or SVG.",
		path: "/patterns/overprint",
		crumbs: [PATTERNS_CRUMB, { name: "Overprint", path: "/patterns/overprint" }],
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
		crumbs: [PATTERNS_CRUMB, { name: "Explore", path: "/patterns/explore" }],
		image: {
			path: "/og-explore.jpg",
			isLarge: true,
			alt: "A pattern of a lake at sunset, large, with others round it: cubes, fans, a weave, waves and dots",
		},
	});

export const GRADIENTS_PREVIEW_IMAGE: IPreviewImage = {
	path: "/og-gradients.jpg",
	isLarge: true,
	alt: "Twelve gradients: a flower, shining ribbons, soap bubbles, liquid metal, a spiral shell, northern lights, ink, glowing wire, a planet's edge, silk, beams of light and a sunset over water",
};

const GRADIENTS_CRUMB: ICrumb = { name: "Gradients", path: "/gradients" };

const GRADIENT_EXAMPLES_CRUMB: ICrumb = { name: "Examples", path: "/gradients/examples" };

/** What the gradients' start page says of itself, given how many shapes there are. */
export const gradientsHead = (shapeCount: number) =>
	gradientPageHead({
		title: "Gradient generator",
		description: `A free gradient generator in your browser. ${shapeCount} shapes, such as silk, liquid metal, bubbles and petals. Export as PNG, video, GIF or a web page.`,
		path: "/gradients",
		image: GRADIENTS_PREVIEW_IMAGE,
	});

/** What the page of all the ready-made gradients says of itself. */
export const gradientExamplesHead = () =>
	gradientPageHead({
		title: "Gradient examples",
		description:
			"Gradients to start from, by look and color: cloth, liquid metal, glass, northern lights and more. Pick one, pull it into shape and save it as PNG, video or GIF. Free, in the browser.",
		path: "/gradients/examples",
		crumbs: [GRADIENTS_CRUMB, GRADIENT_EXAMPLES_CRUMB],
		image: GRADIENTS_PREVIEW_IMAGE,
	});

/** What the page of one ready-made gradient says of itself. */
export const gradientExampleHead = ({ name, ...said }: IPageHead & { name: string }) =>
	gradientPageHead({
		...said,
		crumbs: [GRADIENTS_CRUMB, GRADIENT_EXAMPLES_CRUMB, { name, path: said.path }],
	});

export const gradientEditorHead = () =>
	gradientPageHead({
		title: "Gradient editor",
		description:
			"Make a gradient and drag it any way you like. Change its colors, add glass, mirrors or glow, and export it as PNG, video, GIF or a web page. Free.",
		path: "/gradients/editor",
		crumbs: [GRADIENTS_CRUMB, { name: "Editor", path: "/gradients/editor" }],
		image: GRADIENTS_PREVIEW_IMAGE,
	});

/** What Slice says of itself. */
export const sliceHead = () =>
	pageHead({
		title: "Slice patterns together",
		description:
			"Draw a line across a pattern and another opens on its other side: a city meets a mountain range, a shell a starburst. Free, in your browser. Save as PNG or SVG, or open it in the editor.",
		path: "/patterns/slice",
		crumbs: [PATTERNS_CRUMB, { name: "Slice", path: "/patterns/slice" }],
		image: {
			path: "/og-slice.jpg",
			isLarge: true,
			alt: "A lake at sunset and a city of tall houses, side by side along one slanting cut",
		},
	});
