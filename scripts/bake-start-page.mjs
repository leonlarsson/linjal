#!/usr/bin/env node
/**
 * Writes the ready-made pictures and loops of both start pages, the editor's (src/ui/home/pictures/)
 * and the patterns' (src/ui/patternsHome/pictures/), drawn by the app's own display list from the
 * very documents and patterns they open. Without arguments it bakes all of them; name a shelf, and
 * ids on it, to bake only those:
 *
 *   node scripts/bake-start-page.mjs [templates|large|still|offered|colors|kinds|examples] [id …]
 *
 * Needs the dev server (`pnpm dev`, or E2E_BASE_URL) and ffmpeg. CHROMIUM is a path to a browser,
 * where Playwright has none of its own; OUT another folder to write to.
 */
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";

const folder = (path) => process.env.OUT ?? new URL(`../src/ui/${path}`, import.meta.url).pathname;
const HOME = folder("home/pictures");
const PATTERNS_HOME = folder("patternsHome/pictures");
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3100";

/**
 * How each template is baked: how wide it is, at least what the largest screen shows, frames a
 * second, how hard the video is pressed (higher is smaller, and past 25 it shows), and the part of
 * the loop it begins on. `faster` shows a long loop in less time.
 */
const TEMPLATES = {
	"neon-street": { width: 880, fps: 24, crf: 22, at: 0.62 },
	"mona-lisa": { width: 640, fps: 24, crf: 24, at: 0.42 },
	spotlights: { width: 880, fps: 24, crf: 22, at: 0.3 },
	"solar-system": { width: 880, fps: 20, crf: 24, at: 0.3, faster: 3 },
	prism: { width: 640, fps: 30, crf: 20, at: 0.3 },
	kaleidoscope: { width: 640, fps: 24, crf: 24, at: 0.1 },
	"lit-gem": { width: 640, fps: 30, crf: 20, at: 0.3 },
	"light-show": { width: 640, fps: 24, crf: 20, at: 0.3 },
	spectrum: { width: 880, fps: 24, crf: 20, at: 0.3 },
};
/** For a template that isn't listed yet. */
const USUAL_TEMPLATE = { width: 880, fps: 24, crf: 22, at: 0.3 };

/**
 * The patterns, stills alone: where they go, how wide, how good a picture (of 100), and their shape,
 * width by height, where they aren't shown whole. About twice as wide as they're ever shown.
 */
const STILLS = {
	large: { out: HOME, width: 1920, quality: 82 },
	still: { out: HOME, width: 960, quality: 82 },
	offered: { out: PATTERNS_HOME, width: 1920, quality: 82 },
	colors: { out: PATTERNS_HOME, width: 184, quality: 80, shape: 16 / 9.4 },
	kinds: { out: PATTERNS_HOME, width: 540, quality: 80, shape: 1.6 },
	examples: { out: PATTERNS_HOME, width: 808, quality: 80 },
};
/** The offered one is there for a narrow screen too, by its width. */
const NARROW = 1200;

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
	const shelves = await page.evaluate(async () => {
		const { TEMPLATES } = await import("/src/ui/templates.ts");
		const { LARGE_PIECES, STILL_PIECES, startPatternOf } = await import(
			"/src/editor/startPatterns.ts"
		);
		const home = await import("/src/editor/patternsHome.ts");
		const { openingOfKind } = await import("/src/editor/kindShowcase.ts");
		const { PATTERN_EXAMPLES, pictureOfExample } = await import("/src/editor/patternExamples.ts");
		const { docOfPicture } = await import("/src/editor/patternLink.ts");
		const { buildDisplayList } = await import("/src/doc/displayList.ts");
		const { drawDisplayList } = await import("/src/render/drawCanvas.ts");
		const makers = new Map();
		const add = (shelf, id, make, shown = {}) => {
			makers.set(`${shelf}/${id}`, make);
			return { shelf, id, ...shown };
		};
		/** A kind as its tile shows it: the throw picked for it, else what its own page opens with. */
		const addKind = (kind) => {
			const picked = home.FIRST_KINDS.find((one) => one.kind === kind);
			if (picked) {
				return add("kinds", kind, () => docOfPicture(home.pictureOfPicked(picked)));
			}
			const { example, opensAt, focus } = openingOfKind(kind);
			return add("kinds", kind, () => docOfPicture(pictureOfExample(example)), { opensAt, focus });
		};
		const offered = home.offeredPicture();
		const listed = [
			...TEMPLATES.map(({ id, create }) => add("templates", id, create)),
			...LARGE_PIECES.map((piece) =>
				add("large", piece.id, () => docOfPicture(startPatternOf(piece).picture())),
			),
			...STILL_PIECES.flatMap((piece) =>
				piece.throws.map((thrown) =>
					add("still", `${piece.id}-${thrown.seed}`, () =>
						docOfPicture(startPatternOf(piece, thrown).picture()),
					),
				),
			),
			add("offered", home.OFFERED.kind, () => docOfPicture(offered)),
			...home
				.homeColorSets(offered.settings, offered.settings.colors)
				.map((set, index) =>
					add("colors", String(index), () => docOfPicture(home.withColorSet(offered, set))),
				),
			...home.KINDS_IN_ORDER.map(addKind),
			...home.SHOWN_EXAMPLES.map(({ id }) =>
				add("examples", id, () =>
					docOfPicture(pictureOfExample(PATTERN_EXAMPLES.find((one) => one.id === id))),
				),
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
		/** Where along a side the document starts so its focus is as near the middle as it can be. */
		const startOf = (box, drawn, focus) =>
			Math.min(Math.max(box / 2 - drawn * focus, box - drawn), 0);
		/** The document as large as covers the size, what's over cut off: alike on both sides, unless it's said what's kept. */
		window.frameOf = (key, share, { width, height, focus = [0.5, 0.5] }) => {
			const doc = docOf(key);
			const canvas = Object.assign(document.createElement("canvas"), { width, height });
			const scale = Math.max(width / doc.width, height / doc.height);
			const left = startOf(width, doc.width * scale, focus[0]);
			const top = startOf(height, doc.height * scale, focus[1]);
			drawDisplayList(
				canvas.getContext("2d"),
				buildDisplayList(doc, share * doc.animation.duration),
				[scale, 0, 0, scale, left, top],
				{ clipsToArtboard: true },
			);
			return canvas.toDataURL("image/png").split(",")[1];
		};
		return listed;
	});
	for (const { shelf, id, opensAt, focus } of shelves) {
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
		const loop = template ? { ...template, ...at(template.width) } : null;
		const still = loop
			? { quality: 82, ...loop }
			: { ...STILLS[shelf], ...at(STILLS[shelf].width), at: opensAt, focus };
		if (still.shape) {
			still.height = 2 * Math.round(still.width / still.shape / 2);
		}
		const out = still.out ?? HOME;
		mkdirSync(`${out}/${shelf}`, { recursive: true });
		const file = `${out}/${key}`;
		const writeStill = (size, name) =>
			encode(
				1,
				() => frame(still.at ?? 0, { ...size, focus }),
				[],
				["-c:v", "libwebp", "-quality", String(still.quality), name],
			);
		await writeStill(still, `${file}.webp`);
		if (shelf === "offered") {
			await writeStill(at(NARROW), `${file}-narrow.webp`);
		}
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
