import { type RegisteredRouter, type RouteIds, useMatches } from "@tanstack/react-router";

import { KIND_PAGE_LINKS } from "#/doc/patterns/pages";
import { APP_NAME, APP_REPO_URL, GRADIENTS_ARE_LISTED } from "#/lib/app";

import styles from "./WithoutScripts.module.css";

/** The places every page leads on to. */
const PLACES = [
	{ href: "/", name: "Start page" },
	{ href: "/patterns", name: "Pattern generator" },
	{ href: "/patterns/examples", name: "Pattern examples" },
	{ href: "/patterns/finishes", name: "Pattern finishes" },
	{ href: "/patterns/overprint", name: "Overprint" },
	{ href: "/patterns/explore", name: "Explore" },
	{ href: "/patterns/slice", name: "Slice" },
	...(GRADIENTS_ARE_LISTED ? [{ href: "/gradients", name: "Gradient generator" }] : []),
	{ href: "/editor/pixels", name: "Pixel art editor" },
];

/** By their routes, so one that's moved is found missing here. */
const PAGES_TO_READ: RouteIds<RegisteredRouter["routeTree"]>[] = [
	"/_patterns",
	"/patterns_/$kind",
	"/patterns_/finishes/",
	"/patterns_/finishes/$finish",
	"/_gradients",
	"/gradients_/examples_/$id",
];

/** Whether it's one of the pages to read, which the server draws whole: it says all there is itself. */
export const useIsPageToRead = () =>
	useMatches({
		select: (matches) => matches.some(({ routeId }) => PAGES_TO_READ.includes(routeId)),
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
 * Almost every page here is made in the browser, so without this the server sends an empty one.
 * A browser that runs the page never shows it.
 */
export const WithoutScripts = () => {
	const title = useHeadText("title");
	const description = useHeadText("description");
	const listsKinds = useMatches({
		select: (matches) =>
			matches.some(({ routeId }) => routeId === "/_making" || routeId === "/_editor/"),
	});
	// Of an example's page: the kind it's one of.
	const kindSlug = useMatches({
		select: (matches) =>
			matches.flatMap(({ routeId, params }) =>
				routeId === "/patterns_/$kind_/$id" && "kind" in params ? [params.kind] : [],
			)[0],
	});
	const ownKind = KIND_PAGE_LINKS.find(({ slug }) => slug === kindSlug);
	const saysItself = useIsPageToRead();
	const isPicture = useMatches({
		select: (matches) =>
			matches.some(
				({ routeId }) =>
					routeId === "/patterns_/$kind_/$id" ||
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
					{ownKind && <a href={ownKind.href}>{ownKind.name} patterns</a>}

					{PLACES.map(({ href, name }) => (
						<a key={href} href={href}>
							{name}
						</a>
					))}

					<a href={APP_REPO_URL}>Source code</a>
				</nav>

				{listsKinds && (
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
