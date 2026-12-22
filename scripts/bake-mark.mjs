#!/usr/bin/env node
/**
 * Writes the About window's picture, in src/ui/about/: the app's mark as `editor/markPicture.ts`
 * has the pattern generator draw it, as a still and as a loop in two formats. It's ready-made
 * because drawing it live is more than an old computer can keep up with.
 *
 *   node scripts/bake-mark.mjs
 *
 * Needs the dev server (`pnpm dev`, or E2E_BASE_URL) and ffmpeg (or FFMPEG, a path to one).
 * CHROMIUM is a path to a browser, where Playwright has none of its own.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "@playwright/test";

const OUT = new URL("../src/ui/about/", import.meta.url).pathname;
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3100";
const ffmpeg = process.env.FFMPEG ?? "ffmpeg";
/** One picture for both places: its sides are cut off beside the words, its top and bottom above them. */
const WIDTH = 1040;
const HEIGHT = 832;
const FRAME_RATE = 30;
/** Frames are drawn on a few pages at once, each taking its turn. */
const PAGES = 3;

const frames = mkdtempSync(join(tmpdir(), "mark-"));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
try {
	let count = 0;
	const drawTurn = async (turn) => {
		const page = await browser.newPage();
		await page.goto(`${baseURL}/patterns`);
		const duration = await page.evaluate(
			async ({ width, height }) => {
				const { markPicture } = await import("/src/editor/markPicture.ts");
				const { docOfPicture } = await import("/src/editor/patternLink.ts");
				const { exportDoc } = await import("/src/render/exports.ts");
				const doc = docOfPicture(markPicture(width, height));
				globalThis.drawMark = async (time) => {
					const blob = await exportDoc(doc, { format: "png", scale: 1, time });
					const bytes = new Uint8Array(await blob.arrayBuffer());
					let binary = "";
					for (let i = 0; i < bytes.length; i += 0x8000) {
						binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
					}
					return btoa(binary);
				};
				return doc.animation.duration;
			},
			{ width: WIDTH, height: HEIGHT },
		);
		// The loop's end is its start again, so the last frame is the one before it.
		count = Math.round(duration * FRAME_RATE);
		for (let frame = turn; frame < count; frame += PAGES) {
			const png = await page.evaluate((time) => globalThis.drawMark(time), frame / FRAME_RATE);
			const name = `${String(frame).padStart(4, "0")}.png`;
			writeFileSync(join(frames, name), Buffer.from(png, "base64"));
		}
	};
	await Promise.all(Array.from({ length: PAGES }, (_, turn) => drawTurn(turn)));
	mkdirSync(OUT, { recursive: true });
	const make = (name, input, ...options) => {
		execFileSync(ffmpeg, ["-y", "-v", "error", ...input, ...options, join(OUT, name)]);
		console.log(name, `${Math.round(statSync(join(OUT, name)).size / 1000)} kB`);
	};
	const loop = ["-framerate", String(FRAME_RATE), "-i", join(frames, "%04d.png")];
	// The colors are named in the file, or a browser guesses them and the loop is off from the still.
	const colors = [
		...["-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p"],
		...["-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709"],
	];
	make("mark.webp", ["-i", join(frames, "0000.png")], "-quality", "84");
	// The first a browser is given: old computers have a chip that plays it, up to this level. +faststart plays before it's all here.
	make(
		"mark.mp4",
		loop,
		...colors,
		...[
			"-c:v",
			"libx264",
			"-preset",
			"veryslow",
			"-crf",
			"27",
			"-level",
			"4.0",
			"-refs",
			"4",
			"-movflags",
			"+faststart",
		],
	);
	// For browsers that can't play that one.
	make(
		"mark.webm",
		loop,
		...colors,
		"-c:v",
		"libvpx-vp9",
		"-b:v",
		"0",
		"-crf",
		"43",
		"-row-mt",
		"1",
	);
} finally {
	await browser.close();
	rmSync(frames, { recursive: true });
}
