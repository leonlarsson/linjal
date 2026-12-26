import { createFileRoute } from "@tanstack/react-router";

import { plainIssues } from "#/doc/issues";
import { blocksFor } from "#/doc/pixels/blockLoader";
import { PixelsSchema } from "#/doc/pixels/schema";
import { AGENT_PATHS, jsonAnswer } from "#/lib/agentGuide";
import { safeJson } from "#/lib/safeJson";
import { textUpTo } from "#/lib/textUpTo";
import { pngAnswer, pngOfFrames, pngOfPixels } from "#/server/pixelBlocks";
import { rateLimitKeyOf } from "#/server/rateLimitKey";
import { wholeNumberIn } from "#/server/wholeNumberIn";

import { env } from "cloudflare:workers";

/** The most that's read, in bytes. */
const MOST_BYTES = 2_000_000;

/** The first pixel picture in what was sent: a document's, a shape's, or what's in `pixels` itself. */
const pixelsIn = (input: unknown) => {
	const given = input as { shapes?: unknown; pixels?: unknown } | null;
	const shapes = Array.isArray(given?.shapes) ? given.shapes : [given];
	return shapes.find((shape) => shape?.pixels)?.pixels ?? input;
};

// Draws a pixel picture for whoever wrote one without a browser to see it in. Nothing sent is kept.
export const Route = createFileRoute("/api/pixel-picture")({
	server: {
		handlers: {
			GET: () =>
				jsonAnswer({
					use: "POST a document with a pixel picture in it, or what a shape has in `pixels`. The answer is its PNG: only the pixels, not the shapes round it. ?scale=4 makes each pixel 4 px (as many as fit in 1600 across), ?frame=2 shows its second frame, ?frame=all every frame side by side.",
					guide: AGENT_PATHS.pixelGuide,
				}),
			OPTIONS: () =>
				new Response(null, {
					status: 204,
					headers: {
						"Access-Control-Allow-Origin": "*",
						"Access-Control-Allow-Methods": "POST, GET, OPTIONS",
						"Access-Control-Allow-Headers": "Content-Type",
					},
				}),
			POST: async ({ request }) => {
				if (env.DOC_CHECKS) {
					const key = rateLimitKeyOf(request.headers.get("cf-connecting-ip"));
					if (!(await env.DOC_CHECKS.limit({ key })).success) {
						return jsonAnswer(
							{ error: "Too many from here just now: try again in a minute." },
							429,
						);
					}
				}
				const text = await textUpTo(request, MOST_BYTES);
				if (text === null) {
					return jsonAnswer({ error: "That's too large to draw here." }, 413);
				}
				let input: unknown;
				try {
					input = safeJson(JSON.parse(text));
				} catch {
					return jsonAnswer({ error: "The body isn't JSON." }, 400);
				}
				const parsed = PixelsSchema.safeParse(pixelsIn(input));
				if (!parsed.success) {
					return jsonAnswer(
						{
							error: "The picture doesn't open.",
							errors: plainIssues(parsed.error.issues)
								.slice(0, 20)
								.map(({ path, message }) => `pixels.${path.join(".")}: ${message}`),
						},
						400,
					);
				}
				const pixels = parsed.data;
				const { searchParams } = new URL(request.url);
				const isAll = searchParams.get("frame") === "all";
				const count = pixels.frames.length;
				const frame = isAll ? 1 : wholeNumberIn(searchParams, "frame", 1, count);
				const scale = wholeNumberIn(searchParams, "scale", 4, 64);
				if (frame === null) {
					return jsonAnswer(
						{ error: `"frame" is a whole number from 1 to ${count}, as many as it has, or all.` },
						400,
					);
				}
				if (scale === null) {
					return jsonAnswer({ error: '"scale" is a whole number from 1 to 64.' }, 400);
				}
				await blocksFor({ shapes: [{ pixels }] });
				return pngAnswer(
					await (isAll
						? pngOfFrames(pixels, scale)
						: pngOfPixels(pixels, scale, pixels.frames[frame - 1]?.id)),
					0,
				);
			},
		},
	},
});
