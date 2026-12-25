import interFont from "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url";
import interCss from "@fontsource-variable/inter?url";
import monoCss from "@fontsource-variable/jetbrains-mono?url";
import { createRootRoute, HeadContent, Scripts, useMatches } from "@tanstack/react-router";
import type { ReactNode } from "react";

import {
	APP_BRAND_COLOR,
	APP_CHROME_COLOR,
	APP_DESCRIPTION,
	APP_KEYWORDS,
	APP_NAME,
	APP_TAGLINE_OUTSIDE,
	APP_URL,
} from "#/lib/app";
import { WithoutScripts } from "#/ui/WithoutScripts";

import appCss from "../styles.css?url";

/** The last thing in a page as sent. */
const PAGE_END_ID = "page-end";

/** How long a page may be held back for its end, in ms. */
const LONGEST_HELD = 2000;

export const Route = createRootRoute({
	head: () => ({
		meta: [
			{ charSet: "utf-8" },
			{ name: "viewport", content: "width=device-width, initial-scale=1" },
			{ title: APP_NAME },
			{ name: "description", content: APP_DESCRIPTION },
			{ name: "keywords", content: APP_KEYWORDS.join(", ") },
			{ name: "application-name", content: APP_NAME },
			{ name: "apple-mobile-web-app-title", content: APP_NAME },
			// Read two ways: a chat app edges a link's preview with it, and a browser tints its bars
			// with it. The page as sent says the mark's green, for the preview; the script below
			// makes it the app's dark as soon as a browser runs the page, so its bars stay dark.
			{ name: "theme-color", content: APP_BRAND_COLOR },
			{ name: "color-scheme", content: "dark" },
			// The preview a link to any page gets; a page's own title and description replace these.
			{ property: "og:type", content: "website" },
			{ property: "og:site_name", content: APP_NAME },
			{ property: "og:title", content: APP_NAME },
			{ property: "og:description", content: APP_DESCRIPTION },
			{ property: "og:image", content: `${APP_URL}/og.png` },
			{ property: "og:image:width", content: "1200" },
			{ property: "og:image:height", content: "630" },
			{ property: "og:image:alt", content: `${APP_NAME}. ${APP_TAGLINE_OUTSIDE}` },
			{ name: "twitter:card", content: "summary_large_image" },
			{ name: "twitter:image", content: `${APP_URL}/og.png` },
			{
				"script:ld+json": {
					"@context": "https://schema.org",
					"@type": "WebApplication",
					name: APP_NAME,
					url: APP_URL,
					description: APP_DESCRIPTION,
					applicationCategory: "DesignApplication",
					operatingSystem: "Any",
					browserRequirements: "Requires JavaScript",
					offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
				},
			},
		],
		scripts: [
			// A connection that stalls or drops midway never sends the end: what has come is shown then.
			{
				children: `setTimeout(() => { if (document.readyState === "loading") document.querySelector('link[rel="expect"]')?.removeAttribute("blocking"); }, ${LONGEST_HELD});`,
			},
			{
				children: `document.querySelector('meta[name="theme-color"]')?.setAttribute("content", "${APP_CHROME_COLOR}");`,
			},
		],
		links: [
			// Nothing is painted until the page is there to its end, by when a script the router puts
			// after its contents has scrolled it to where it was. A browser may otherwise show a part of
			// a page, at its top, for a moment when it's loaded again. Those that don't know this go on
			// without it.
			{ rel: "expect", href: `#${PAGE_END_ID}`, blocking: "render" },
			// The interface's font, asked for with the page instead of once its stylesheet is read.
			{ rel: "preload", href: interFont, as: "font", type: "font/woff2", crossOrigin: "anonymous" },
			{ rel: "stylesheet", href: interCss },
			{ rel: "stylesheet", href: monoCss },
			{ rel: "stylesheet", href: appCss },
			{ rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
			{ rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
			{ rel: "manifest", href: "/site.webmanifest" },
		],
	}),
	shellComponent: RootDocument,
});

function RootDocument({ children }: { children: ReactNode }) {
	// A page to read scrolls as one; the rest are the window's height, their panels scrolling.
	const isToRead = useMatches({
		select: (matches) =>
			matches.some(({ routeId }) => routeId === "/patterns" || routeId === "/patterns_/$kind"),
	});
	return (
		// A script in a page's head may say something here first (`lib/patternArrival.ts`).
		<html lang="en" data-scrolls={isToRead || undefined} suppressHydrationWarning>
			<head>
				<HeadContent />
			</head>

			<body>
				{children}

				<WithoutScripts />

				<Scripts />

				<span id={PAGE_END_ID} hidden />
			</body>
		</html>
	);
}
