import { APP_NAME, APP_URL } from "./app";

/** Between a page's name and the app's in its title: a spaced dash, not a dot. */
const TITLE_SEPARATOR = " — ";

/** The patterns page's own preview picture, which a pattern's share link shows too. */
export const PATTERNS_PREVIEW_IMAGE = {
	path: "/og-patterns.png",
	alt: "Linjal Patterns. A free background and wallpaper generator",
};

/** The names page's own preview picture: the same for every word, since a link's word stays with it. */
export const NAMES_PREVIEW_IMAGE = {
	path: "/og-name.png",
	alt: "Linjal Names. Turn a name or any word into art",
};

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
