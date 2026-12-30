import interFont from "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url";
import interCss from "@fontsource-variable/inter?url";
import monoCss from "@fontsource-variable/jetbrains-mono?url";
import { createRootRoute, HeadContent, Scripts } from "@tanstack/react-router";
import type { ReactNode } from "react";

import {
	APP_BRAND_COLOR,
	APP_CHROME_COLOR,
	APP_DESCRIPTION,
	APP_FEATURES,
	APP_KEYWORDS,
	APP_MAKER,
	APP_NAME,
	APP_REPO_URL,
	APP_URL,
} from "#/lib/app";
import { APP_PREVIEW_IMAGE, previewMeta } from "#/lib/head";
import { useIsPageToRead, WithoutScripts } from "#/ui/shell/WithoutScripts";

import appCss from "../styles.css?url";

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
			// Its pictures may be shown large in a search. A share link's page says it isn't to be found at all.
			{ name: "robots", content: "max-image-preview:large" },
			{ name: "application-name", content: APP_NAME },
			{ name: "apple-mobile-web-app-title", content: APP_NAME },
			// Read two ways: a chat app edges a link's preview with it, and a browser tints its bars with it.
			// The page as sent says the mark's green, for the preview.
			// The script below makes it the app's dark as soon as a browser runs the page, so its bars stay dark.
			{ name: "theme-color", content: APP_BRAND_COLOR },
			{ name: "color-scheme", content: "dark" },
			{ property: "og:type", content: "website" },
			{ property: "og:site_name", content: APP_NAME },
			{ property: "og:title", content: APP_NAME },
			{ property: "og:description", content: APP_DESCRIPTION },
			...previewMeta(APP_PREVIEW_IMAGE),
			{ name: "twitter:card", content: "summary_large_image" },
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
					featureList: APP_FEATURES,
					image: `${APP_URL}${APP_PREVIEW_IMAGE.path}`,
					author: { "@type": "Person", name: APP_MAKER },
					sameAs: [APP_REPO_URL],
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
			// Nothing is painted until the page is there to its end.
			// A browser may otherwise show a part of a page, at its top, for a moment when it's loaded again.
			// Those that don't know this go on without it.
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
	const isToRead = useIsPageToRead();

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
