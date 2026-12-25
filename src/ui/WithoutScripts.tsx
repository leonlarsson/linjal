import { useMatches } from "@tanstack/react-router";

import { KIND_PAGE_LINKS } from "#/doc/patternPages";
import { APP_NAME, APP_REPO_URL } from "#/lib/app";

import styles from "./WithoutScripts.module.css";

/** Whether it's one of the pages to read, which the server draws whole: it says all there is itself. */
export const useIsPageToRead = () =>
	useMatches({
		select: (matches) =>
			matches.some(({ routeId }) => routeId === "/_patterns" || routeId === "/patterns_/$kind"),
	});

/** What the page's head says under `name`: the innermost route's, as the head itself takes it. */
const useHeadText = (name: "title" | "description" | "twitter:image") =>
	useMatches({
		select: (matches) => {
			const innermostFirst = matches.flatMap((match) => match.meta ?? []).reverse();
			const said = innermostFirst.find((meta) =>
				name === "title" ? meta?.title : meta?.name === name,
			);
			return (name === "title" ? said?.title : said?.content) ?? "";
		},
	});

/**
 * What a page says where its scripts don't run: its name and what it is, and where else to go.
 * Almost every page here is made in the browser, so without this the server sends an empty one,
 * which is all that many search engines and link readers ever see. A browser that runs the page
 * never shows it. The pattern generator's links to the page about each kind; those pages and the
 * patterns' start page say it all themselves, so there's nothing to add there.
 */
export const WithoutScripts = () => {
	const title = useHeadText("title");
	const description = useHeadText("description");
	const isOfPatterns = useMatches({
		select: (matches) => matches.some((match) => match.routeId === "/patterns_/editor"),
	});
	const saysItself = useIsPageToRead();
	// An example is its picture, which the server has ready-made: the one its link is previewed with.
	// Overprint's, Explore's and Slice's show what they are.
	const isPicture = useMatches({
		select: (matches) =>
			matches.some(
				({ routeId }) =>
					routeId === "/patterns_/examples/$id" ||
					routeId === "/patterns_/overprint" ||
					routeId === "/patterns_/explore" ||
					routeId === "/patterns_/slice",
			),
	});
	const picture = useHeadText("twitter:image");
	if (saysItself) {
		return null;
	}
	return (
		<noscript>
			<main className={styles.page}>
				<h1 className={styles.title}>{title}</h1>

				<p>{description}</p>

				{isPicture && <img className={styles.picture} src={picture} alt={title} />}

				<p>
					{APP_NAME} draws in your browser, so it needs JavaScript. Turn it on and load this page
					again to use it.
				</p>

				<nav className={styles.links}>
					<a href="/">Editor</a>

					<a href="/patterns">Pattern generator</a>

					<a href={APP_REPO_URL}>Source code</a>
				</nav>

				{isOfPatterns && (
					<nav className={styles.links} aria-label="Kinds of pattern">
						{KIND_PAGE_LINKS.map(({ href, name }) => (
							<a key={href} href={href}>
								{name} patterns
							</a>
						))}
					</nav>
				)}
			</main>
		</noscript>
	);
};
