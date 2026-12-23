#!/usr/bin/env node
/**
 * Writes the pictures that show what the names page does, each drawn by the page's own code:
 * public/og-name.png, a link to it as a preview, and src/ui/names/*.webp, its tiles on the start
 * page (ready-made, so that page fetches no letters to draw them with).
 *
 *   node scripts/bake-names.mjs
 *
 * Needs the dev server (`pnpm dev`, or E2E_BASE_URL). CHROMIUM is a path to a browser, where
 * Playwright has none of its own.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const PUBLIC = new URL("../public/", import.meta.url).pathname;
const TILES_OUT = new URL("../src/ui/names/", import.meta.url).pathname;
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3100";

/** The start page's tiles: twice the size they're shown at. */
const TILES = { noah: "Noah", zoe: "Zoë", giulia: "Giulia" };
const TILE = { width: 1920, height: 1080, shown: 320 };

/** The preview's: columns of names, the first two dark under its words. */
const PREVIEW = [
	["Emma", "Kwame", "Lukas", "Amina", "Tom"],
	["Hugo", "Ada", "Leo", "Nina", "Ida"],
	["Sofía", "Zoë", "Mei", "Anna", "Arjun"],
	["Noah", "Mateo", "Yuki", "Łukasz", "Chloé"],
	["Giulia", "Siobhán", "Åsa", "Omar", "Olivia"],
];

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
try {
	const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
	await page.goto(`${baseURL}/name`);
	await page.waitForSelector("canvas");
	/** Has the page draw a word's own picture, as a data address. */
	const draw = (word, size, width, type) =>
		page.evaluate(
			async ({ word, size, width, type }) => {
				const { ownPictureOf } = await import("/src/editor/names/own.ts");
				const { docOfPicture } = await import("/src/editor/patternLink.ts");
				const { readWords } = await import("/src/editor/wordLetters.ts");
				const { buildDisplayList } = await import("/src/doc/displayList.ts");
				const { renderToCanvas } = await import("/src/render/drawCanvas.ts");
				const picture = ownPictureOf(word, size);
				await readWords([picture.settings]);
				// Drawn large and made small, so its edges are as fine as they can be.
				const large = renderToCanvas(
					buildDisplayList(docOfPicture(picture), 0),
					(width * 2) / size.width,
				);
				const canvas = document.createElement("canvas");
				canvas.width = width;
				canvas.height = Math.round((width * size.height) / size.width);
				const context = canvas.getContext("2d");
				context.imageSmoothingQuality = "high";
				context.drawImage(large, 0, 0, canvas.width, canvas.height);
				return canvas.toDataURL(type, 0.86);
			},
			{ word, size, width, type },
		);

	mkdirSync(TILES_OUT, { recursive: true });
	for (const [name, word] of Object.entries(TILES)) {
		const data = await draw(word, TILE, TILE.shown, "image/webp");
		const bytes = Buffer.from(data.split(",")[1], "base64");
		writeFileSync(`${TILES_OUT}${name}.webp`, bytes);
		console.log(`${name}.webp, ${Math.round(bytes.length / 1000)} kB`);
	}

	const tiles = [];
	for (const [column, words] of PREVIEW.entries()) {
		for (const [row, word] of words.entries()) {
			const data = await draw(word, { width: 1824, height: 912 }, 456, "image/png");
			const place = `left:${10 + column * 238}px;top:${10 + row * 124}px`;
			tiles.push(`<img src="${data}" style="position:absolute;width:228px;height:114px;${place}">`);
		}
	}
	const mark = readFileSync(`${PUBLIC}favicon.svg`, "utf8").replace(/<rect[^>]*>/, "");
	// Under the page's own styles, for its font.
	await page.evaluate(
		async (html) => {
			document.body.innerHTML = html;
			await Promise.all([...document.images].map((image) => image.decode()));
			await document.fonts.ready;
		},
		`<div style="position:fixed;inset:0;background:#08080a;font-family:'Inter Variable',sans-serif;color:#fff">
			${tiles.join("")}
			<div style="position:absolute;inset:0;background:linear-gradient(90deg,rgb(8 8 10/.955) 36%,rgb(8 8 10/.55) 40.2%,transparent 40.2%)"></div>
			<div style="position:absolute;left:84px;top:166px;display:flex;align-items:center;gap:22px">
				<div style="width:58px;height:58px">${mark.replace("<svg", '<svg width="58" height="58"')}</div>
				<span style="font-size:44px;font-weight:650;letter-spacing:-.01em">Linjal</span>
			</div>
			<div style="position:absolute;left:82px;top:246px;font-size:86px;font-weight:750;letter-spacing:-.03em;line-height:1.1">Names</div>
			<div style="position:absolute;left:84px;top:384px;width:370px;font-size:35px;line-height:1.26;color:#e6e6ea">Turn a name or any word into art</div>
		</div>`,
	);
	await page.screenshot({ path: `${PUBLIC}og-name.png` });
	console.log(`og-name.png, ${Math.round(readFileSync(`${PUBLIC}og-name.png`).length / 1000)} kB`);
} finally {
	await browser.close();
}
