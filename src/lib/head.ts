import { APP_NAME, APP_URL } from "./app";

interface IPageHead {
	/** The page's own name, or nothing for the app's first page. */
	title?: string;
	description: string;
	/** The page's path, from the slash. */
	path: string;
}

/**
 * What a page says about itself to search engines and to whatever draws a preview of a link to
 * it: its title, its description and the one address it's known by. A route's own meta replace
 * the root's of the same name, so a page only gives what differs.
 */
export const pageHead = ({ title, description, path }: IPageHead) => {
	const fullTitle = title
		? `${title} · ${APP_NAME}`
		: `${APP_NAME}: vector art and animation editor`;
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
		],
		links: [{ rel: "canonical", href: url }],
	};
};
