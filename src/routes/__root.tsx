import interFont from "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url";
import interCss from "@fontsource-variable/inter?url";
import monoCss from "@fontsource-variable/jetbrains-mono?url";
import { createRootRoute, HeadContent, Scripts } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { APP_DESCRIPTION, APP_KEYWORDS, APP_NAME, APP_TAGLINE, APP_URL } from "#/lib/app";

import appCss from "../styles.css?url";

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
			{ name: "theme-color", content: "#050608" },
			{ name: "color-scheme", content: "dark" },
			// The preview a link to any page gets; a page's own title and description replace these.
			{ property: "og:type", content: "website" },
			{ property: "og:site_name", content: APP_NAME },
			{ property: "og:title", content: APP_NAME },
			{ property: "og:description", content: APP_DESCRIPTION },
			{ property: "og:image", content: `${APP_URL}/og.png` },
			{ property: "og:image:width", content: "1200" },
			{ property: "og:image:height", content: "630" },
			{ property: "og:image:alt", content: `${APP_NAME}. ${APP_TAGLINE}` },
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
		links: [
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
	return (
		<html lang="en">
			<head>
				<HeadContent />
			</head>

			<body>
				{children}

				<Scripts />
			</body>
		</html>
	);
}
