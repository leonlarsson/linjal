#!/usr/bin/env node
/**
 * Writes the start page's ready-made pictures and loops (src/ui/home/pictures/), drawn by the app's
 * own display list from the very documents and patterns they open. Without arguments it bakes all
 * of them; name a shelf, and ids on it, to bake only those:
 *
 *   node scripts/bake-start-page.mjs [templates|moving|still|kinds] [id …]
 *
 * Needs the dev server (`pnpm dev`, or E2E_BASE_URL) and ffmpeg. CHROMIUM is a path to a browser,
 * where Playwright has none of its own; OUT another folder to write to.
 */
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";

const OUT = process.env.OUT ?? new URL("../src/ui/home/pictures", import.meta.url).pathname;
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3100";

/**
 * How each template is baked: how wide it is, twice what the largest screen shows, frames a second,
 * how hard the video is pressed (higher is smaller), and the part of the loop it begins on.
 * `faster` shows a long loop in less time.
 */
const TEMPLATES = {
	"neon-street": { width: 880, fps: 24, crf: 32, at: 0.62 },
	"mona-lisa": { width: 480, fps: 24, crf: 32, at: 0.42 },
	spotlights: { width: 880, fps: 24, crf: 34, at: 0.3 },
	"solar-system": { width: 880, fps: 20, crf: 36, at: 0.3, faster: 3 },
	prism: { width: 480, fps: 30, crf: 30, at: 0.3 },
	kaleidoscope: { width: 480, fps: 24, crf: 37, at: 0.1 },
	"lit-gem": { width: 480, fps: 30, crf: 31, at: 0.3 },
	"light-show": { width: 480, fps: 24, crf: 32, at: 0.3 },
	spectrum: { width: 880, fps: 24, crf: 32, at: 0.3 },
};
/** For a template that isn't listed yet. */
const USUAL_TEMPLATE = { width: 880, fps: 24, crf: 32, at: 0.3 };

/** The large tile's, cut to a tile's shape. */
const LARGE_TILE = { width: 840, height: 960, fps: 24, crf: 32 };
/**
 * What's a moving piece's own: how hard it's pressed, `across` (from the left in percent, the part
 * that stays when a wide pattern is cut), and a shorter loop of its own, `seconds` long with what
 * its settings move by in it.
 */
const MOVING = {
	planets: { across: 40 },
	spiral: { crf: 37 },
	vortex: { crf: 34 },
	portal: {},
	descent: { crf: 39 },
	"rush-hour": { across: 15, crf: 34 },
	"sun-and-moon": { across: 62, crf: 38 },
	ribbons: { crf: 31 },
	rotor: { across: 86, crf: 34 },
	dial: { across: 72, crf: 39 },
	// Its light runs round twice in 16 seconds: once is a loop too, with thin lines worth the room.
	wildfire: { across: 40, crf: 34, seconds: 8, moves: { flowShift: 1, fieldShift: 1 } },
};
/** The others, stills alone: how wide, and how good a picture (of 100). */
const STILLS = { still: { width: 960, quality: 82 }, kinds: { width: 720, quality: 82 } };

const COLORS = "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p";

/** Runs ffmpeg on pictures, one after another, given by a function of their place. */
const encode = async (count, pictureAt, before, after) => {
	const ffmpeg = spawn(
		"ffmpeg",
		[
			...["-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "png"],
			...before,
			"-i",
			"-",
			...after,
		],
		{ stdio: ["pipe", "inherit", "inherit"] },
	);
	const closed = new Promise((resolve) => ffmpeg.on("close", resolve));
	for (let i = 0; i < count; i++) {
		if (!ffmpeg.stdin.write(await pictureAt(i))) {
			await new Promise((resolve) => ffmpeg.stdin.once("drain", resolve));
		}
	}
	ffmpeg.stdin.end();
	if ((await closed) !== 0) {
		throw new Error("ffmpeg failed");
	}
};

const [onlyShelf, ...onlyIds] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
try {
	const page = await browser.newPage();
	// Edits made meanwhile would have the dev server load the page again: it isn't told.
	await page.routeWebSocket(/.*/, () => {});
	await page.goto(`${baseURL}/kit`);
	const shelves = await page.evaluate(async (own) => {
		const { TEMPLATES } = await import("/src/ui/templates.ts");
		const { MOVING_PIECES, STILL_PIECES, SHOWN_KINDS, pictureOfKind, startPatternOf } =
			await import("/src/editor/startPatterns.ts");
		const { docOfPicture } = await import("/src/editor/patternLink.ts");
		const { buildDisplayList } = await import("/src/doc/displayList.ts");
		const { drawDisplayList } = await import("/src/render/drawCanvas.ts");
		const makers = new Map();
		const add = (shelf, id, make) => {
			makers.set(`${shelf}/${id}`, make);
			return [shelf, id];
		};
		/** Each setting on an even way from where it starts to where one loop takes it. */
		const shorter = ({ motion }, seconds, moves) => ({
			duration: seconds,
			tracks: motion.tracks.map(({ property, keys: [first] }) => ({
				property,
				keys: [
					{ ...first, ease: "linear" },
					{ ...first, id: `${first.id}-end`, time: seconds, value: first.value + moves[property] },
				],
			})),
		});
		const listed = [
			...TEMPLATES.map(({ id, create }) => add("templates", id, create)),
			...MOVING_PIECES.map((piece) =>
				add("moving", piece.id, () => {
					const picture = startPatternOf(piece).picture();
					const { seconds, moves } = own[piece.id] ?? {};
					return docOfPicture(
						seconds ? { ...picture, motion: shorter(picture, seconds, moves) } : picture,
					);
				}),
			),
			...STILL_PIECES.flatMap((piece) =>
				piece.throws.map((thrown) =>
					add("still", `${piece.id}-${thrown.seed}`, () =>
						docOfPicture(startPatternOf(piece, thrown).picture()),
					),
				),
			),
			...SHOWN_KINDS.map((shown) =>
				add("kinds", `${shown.kind}-${shown.seed}`, () => docOfPicture(pictureOfKind(shown))),
			),
		];
		const made = new Map();
		const docOf = (key) => {
			if (!made.has(key)) {
				made.set(key, makers.get(key)());
			}
			return made.get(key);
		};
		window.sizeOf = (key) => {
			const { width, height, animation } = docOf(key);
			return { width, height, seconds: animation.duration };
		};
		/** The document as large as covers the size, cut at a share of what's over. */
		window.frameOf = (key, share, { width, height, across = 50 }) => {
			const doc = docOf(key);
			const canvas = Object.assign(document.createElement("canvas"), { width, height });
			const scale = Math.max(width / doc.width, height / doc.height);
			const left = ((doc.width * scale - width) * across) / 100;
			drawDisplayList(
				canvas.getContext("2d"),
				buildDisplayList(doc, share * doc.animation.duration),
				[scale, 0, 0, scale, -left, 0],
				{ clipsToArtboard: true },
			);
			return canvas.toDataURL("image/png").split(",")[1];
		};
		return listed;
	}, MOVING);
	for (const [shelf, id] of shelves) {
		if ((onlyShelf && shelf !== onlyShelf) || (onlyIds.length > 0 && !onlyIds.includes(id))) {
			continue;
		}
		const key = `${shelf}/${id}`;
		const doc = await page.evaluate((one) => window.sizeOf(one), key);
		const at = (width) => ({ width, height: 2 * Math.round((doc.height * width) / doc.width / 2) });
		const frame = async (share, size) =>
			Buffer.from(
				await page.evaluate((args) => window.frameOf(...args), [key, share % 1, size]),
				"base64",
			);
		const template = shelf === "templates" ? { ...USUAL_TEMPLATE, ...TEMPLATES[id] } : null;
		const moving = shelf === "moving" ? { ...LARGE_TILE, ...MOVING[id], at: 0 } : null;
		const loop = template ? { ...template, ...at(template.width) } : moving;
		const still = loop
			? { quality: 82, ...loop }
			: { ...STILLS[shelf], ...at(STILLS[shelf].width) };
		mkdirSync(`${OUT}/${shelf}`, { recursive: true });
		const file = `${OUT}/${key}`;
		const webp = ["-c:v", "libwebp", "-quality", String(still.quality), `${file}.webp`];
		await encode(1, () => frame(still.at ?? 0, still), [], webp);
		if (loop) {
			const count = Math.round((doc.seconds / (loop.faster ?? 1)) * loop.fps);
			await encode(
				count,
				// The still is the frame it begins on, so one takes over from the other unseen.
				(i) => frame(i / count + loop.at, loop),
				["-r", String(loop.fps)],
				[
					...["-vf", COLORS, "-c:v", "libx264", "-crf", String(loop.crf)],
					...["-preset", "veryslow", "-tune", "animation"],
					...["-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709"],
					...["-color_range", "tv", "-movflags", "+faststart", "-an", `${file}.mp4`],
				],
			);
		}
		console.log(key);
	}
} finally {
	await browser.close();
}
