/**
 * What a program that writes documents is answered with.
 * The guides themselves are in `agentGuide.ts`, which is long.
 * A route loads it only once it's asked for them.
 */

/** Where a program that writes documents finds what it needs, each under the site's address. */
export const AGENT_PATHS = {
	index: "/llms.txt",
	guide: "/guide.md",
	schema: "/schema.json",
	check: "/api/check",
	starters: "/api/starters",
	gradients: "/gradients.txt",
	pixelGuide: "/pixel-art.md",
	pixelBlocks: "/api/pixel-blocks",
	pixelPalettes: "/api/pixel-palettes",
	pixelExamples: "/api/pixel-examples",
	pixelPicture: "/api/pixel-picture",
	share: "/api/user-docs",
	sharePattern: "/api/user-patterns",
} as const;

const JSON_HEADERS = {
	"Content-Type": "application/json; charset=utf-8",
	"Cache-Control": "public, max-age=300",
	"Access-Control-Allow-Origin": "*",
	"X-Content-Type-Options": "nosniff",
};

/** An answer in JSON that any page or program may read. */
export const jsonAnswer = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });

/** An answer in plain text or Markdown that any page or program may read. */
export const textAnswer = (body: string, type: "text/plain" | "text/markdown") =>
	new Response(body, {
		headers: { ...JSON_HEADERS, "Content-Type": `${type}; charset=utf-8` },
	});
