import { APP_NAME, APP_URL } from "./app";

/** Between a page's name and the app's in its title: a spaced dash, not a dot. */
const TITLE_SEPARATOR = " — ";

/** The patterns page's own preview picture, which a pattern's share link shows too. */
export const PATTERNS_PREVIEW_IMAGE = {
	path: "/og-patterns.jpg",
	alt: "Linjal's pattern generator: a city at night, a contour map, plants, woven cane and others, side by side",
};

/**
 * What the patterns say of themselves, on their start page and in the generator alike: the start
 * page's own line, with the word people search for.
 */
export const patternsHead = (kindCount: number) => ({
	title: "Pattern generator",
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
	/** A preview picture of the page's own (a 1200 × 630 file in `public/`) and what it shows. */
	image?: { path: string; alt: string };
}

/**
 * What a page says about itself to search engines and to whatever draws a preview of a link to
 * it: its title, its description and the one address it's known by. A route's own meta replace
 * the root's of the same name, so a page only gives what differs.
 */
export const pageHead = ({ title, wholeTitle, description, path, image }: IPageHead) => {
	const fullTitle =
		wholeTitle ??
		(title ? `${title}${TITLE_SEPARATOR}${APP_NAME}` : `${APP_NAME}: SVG editor and animator`);
	const url = `${APP_URL}${path === "/" ? "" : path}`;
	return {
		meta: [
			{ title: fullTitle },
			{ name: "description", content: description },
			{ property: "og:title", content: fullTitle },
			{ property: "og:description", content: description },
			{ property: "og:url", content: url },
			{ name: "twitter:title", content: fullTitle },
			{ name: "twitter:description", content: description },
			...(image
				? [
						{ property: "og:image", content: `${APP_URL}${image.path}` },
						{ property: "og:image:alt", content: image.alt },
						{ name: "twitter:image", content: `${APP_URL}${image.path}` },
					]
				: []),
		],
		links: [{ rel: "canonical", href: url }],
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
			alt: "Prints made of patterns in see-through inks laid over each other: a poppy over two suns, rays, waves and dots",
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
			alt: "A pattern of hills at dusk, large, with six others round it: waves, cubes, triangles, rings and lines",
		},
	});

/** What Slice says of itself. */
export const sliceHead = () =>
	pageHead({
		title: "Slice",
		description:
			"Draw a line across a pattern and it's cut there: the other side takes other colors, turns, grows or goes plain. Free, in your browser. Save as PNG or SVG, or open it in the editor.",
		path: "/patterns/slice",
		image: {
			path: "/og-slice.jpg",
			alt: "Patterns cut by straight lines, each side in other colors: a sunrise, rings, stripes and dots",
		},
	});
