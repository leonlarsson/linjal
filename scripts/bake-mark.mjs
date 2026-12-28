#!/usr/bin/env node
/**
 * Writes src/ui/about/mark.webp, the About window's picture: the app's mark as
 * `editor/patterns/markPicture.ts` has the pattern generator draw it. It's ready-made because drawing it
 * there is more than an old computer can do in a moment.
 *
 *   node scripts/bake-mark.mjs
 *
 * Needs the dev server (`pnpm dev`, or E2E_BASE_URL). CHROMIUM is a path to a browser, where
 * Playwright has none of its own.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const OUT = new URL("../src/ui/about/", import.meta.url).pathname;
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3100";
/** One picture for both places: its sides are cut off beside the words, its top and bottom above them. */
const SIZE = { width: 1040, height: 832 };
/** Three pixels for each one it's shown at, which is 500 high at most. */
const SCALE = 1.875;
const QUALITY = 0.92;
/** How many draws, each with a little more glow than the last, the picture is the mean of. */
const DRAWS = 12;

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });

try {
	const page = await browser.newPage();
	await page.goto(`${baseURL}/patterns`);
	const webp = await page.evaluate(
		async ({ size, scale, quality, draws }) => {
			const { markPicture } = await import("/src/editor/patterns/markPicture.ts");
			const { docOfPicture } = await import("/src/editor/patterns/patternLink.ts");
			const { exportDoc } = await import("/src/render/exports/index.ts");
			// The faint glows add up in steps the eye sees as rings, which lie elsewhere in each draw.
			let sums;
			let canvas;

			for (let draw = 0; draw < draws; draw++) {
				const picture = markPicture(size.width, size.height);
				const share = 0.8 + (0.4 * draw) / (draws - 1);
				picture.settings.heat.glowStrength *= share;
				picture.settings.heat.glowReach *= share;
				const png = await exportDoc(docOfPicture(picture), { format: "png", scale, time: 0 });
				const image = await createImageBitmap(png);
				canvas ??= new OffscreenCanvas(image.width, image.height);
				const context = canvas.getContext("2d", { willReadFrequently: true });
				context.drawImage(image, 0, 0);
				const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
				sums ??= new Float32Array(data.length);

				for (let i = 0; i < data.length; i++) {
					sums[i] += data[i];
				}
			}

			const mean = Uint8ClampedArray.from(sums, (sum) => sum / draws);
			canvas.getContext("2d").putImageData(new ImageData(mean, canvas.width), 0, 0);
			const blob = await canvas.convertToBlob({ type: "image/webp", quality });
			const bytes = new Uint8Array(await blob.arrayBuffer());
			let binary = "";

			for (let i = 0; i < bytes.length; i += 0x8000) {
				binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
			}

			return { width: canvas.width, height: canvas.height, data: btoa(binary) };
		},
		{ size: SIZE, scale: SCALE, quality: QUALITY, draws: DRAWS },
	);
	const bytes = Buffer.from(webp.data, "base64");
	mkdirSync(OUT, { recursive: true });
	writeFileSync(`${OUT}mark.webp`, bytes);
	console.log(`mark.webp ${webp.width} × ${webp.height}, ${Math.round(bytes.length / 1000)} kB`);
} finally {
	await browser.close();
}
