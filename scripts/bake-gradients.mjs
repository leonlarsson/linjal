#!/usr/bin/env node
/**
 * Writes the gradients' pictures, link previews and site map, and what each looks like. It needs the dev server.
 * Name what to bake: ids, `preview` (the gradients' own pages), `loops`, or `cards` (one of every gradient).
 * `CHROMIUM_ARGS` opens a window with those, where that's what it takes to draw on the graphics card.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

import { CARD_SIZE, exampleCard, fitCard, previewCard } from "./previewTemplate.mjs";

const ROOT = new URL("../", import.meta.url).pathname;
const PICTURES = `${ROOT}public/gradients`;
const CARDS = `${ROOT}public/og-gradients/`;
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3100";
const wanted = process.argv.slice(2);

/** Which is on the link preview of the gradients' own pages: dark where the words are. */
const ON_PREVIEW = "opera-curtain";

const SITE_MAP = `${ROOT}public/sitemap.xml`;
const TONES = `${ROOT}src/editor/gradients/readyTones.json`;

const browser = await chromium.launch({
	headless: !process.env.CHROMIUM_ARGS,
	args: process.env.CHROMIUM_ARGS?.split(" "),
});
const page = await browser.newPage();
await page.goto(`${baseURL}/robots.txt`);

const bytesOf = (address) => Buffer.from(address.split(",")[1], "base64");

const { app, url, ids, gradients, loops, heroes, wall, start, startPicture } = await page.evaluate(
	async () => {
		const { READY_GRADIENTS } = await import("/src/editor/gradients/readyGradients.ts");
		const { APP_NAME, APP_URL } = await import("/src/lib/app.ts");
		const { READY_LOOPS } = await import("/src/editor/gradients/readyLoops.ts");
		const { HERO_GRADIENTS, WALL_GRADIENTS } = await import("/src/editor/gradients/heroes.ts");
		const { START_GRADIENTS, START_PICTURE } = await import(
			"/src/editor/gradients/startGradients.ts"
		);

		return {
			app: APP_NAME,
			url: APP_URL,
			ids: READY_GRADIENTS.map(({ id }) => id),
			gradients: READY_GRADIENTS.map(({ id, name }) => ({ id, name, through: [id] })),
			loops: READY_LOOPS.map(({ id, name, through }) => ({ id, name, through })),
			heroes: HERO_GRADIENTS,
			wall: WALL_GRADIENTS,
			start: START_GRADIENTS.map(({ id }) => id),
			startPicture: START_PICTURE,
		};
	},
);
mkdirSync(`${PICTURES}/hero`, { recursive: true });
mkdirSync(`${PICTURES}/wall`, { recursive: true });
mkdirSync(`${PICTURES}/start`, { recursive: true });

const isWanted = (id) => wanted.length === 0 || wanted.includes(id);
const work = [
	...ids.map((id) => ({ id, to: `${id}.webp`, width: 640, height: 400 })),
	...wall.map((id) => ({ id, to: `wall/${id}.webp`, width: 1600, height: 1000 })),
	...heroes.map((id) => ({ id, to: `hero/${id}.webp`, width: 2000, height: 1100 })),
	...start.map((id) => ({ id, to: `start/${id}.webp`, ...startPicture })),
].filter(({ id }) => isWanted(id));

for (const { to, ...one } of work) {
	const picture = await page.evaluate(async ({ id, width, height }) => {
		const { READY_GRADIENTS } = await import("/src/editor/gradients/readyGradients.ts");
		const { gradientStudio } = await import("/src/render/gradients/gradientStudio.ts");
		const { bringPatternMaps } = await import("/src/render/gradients/patternMaps.ts");
		const { gradient } = READY_GRADIENTS.find((one) => one.id === id);
		const engine = gradientStudio();
		await bringPatternMaps(gradient, { width, height });
		// A trail is made of all the looks there are.
		const looks = gradient.effects.some(({ kind }) => kind === "trails") ? 160 : 16;
		engine.draw(gradient, { width, height, looks, waits: true });

		// A large one is most of what the start page loads.
		return engine.canvas.toDataURL(
			"image/webp",
			{ 640: 0.82, 1280: 0.78, 1600: 0.74 }[width] ?? 0.62,
		);
	}, one);
	writeFileSync(`${PICTURES}/${to}`, bytesOf(picture));
}

/** Gradients side by side, each as much of it as there's room for, so many times a card's size. */
const sideBySide = (through, scale = 1) =>
	page.evaluate(
		async ({ through, size }) => {
			const { READY_GRADIENTS } = await import("/src/editor/gradients/readyGradients.ts");
			const { gradientStudio } = await import("/src/render/gradients/gradientStudio.ts");
			const { bringPatternMaps } = await import("/src/render/gradients/patternMaps.ts");
			const engine = gradientStudio();
			const canvas = Object.assign(document.createElement("canvas"), size);
			const context = canvas.getContext("2d");
			const wide = size.width / through.length;

			for (const [at, id] of through.entries()) {
				const { gradient } = READY_GRADIENTS.find((one) => one.id === id);
				await bringPatternMaps(gradient, size);
				const looks = gradient.effects.some(({ kind }) => kind === "trails") ? 160 : 16;
				engine.draw(gradient, { ...size, looks, waits: true });
				const from = [(size.width - wide) / 2, 0, wide, size.height];
				context.drawImage(engine.canvas, ...from, at * wide, 0, wide, size.height);
			}

			return canvas.toDataURL("image/webp", 0.95);
		},
		{ through, size: { width: CARD_SIZE.width * scale, height: CARD_SIZE.height * scale } },
	);

if (wanted.length === 0 || wanted.includes("preview")) {
	const card = await browser.newPage({ viewport: CARD_SIZE, deviceScaleFactor: 2 });
	const art = await sideBySide([ON_PREVIEW], 2);
	const line = "Free gradient<br>generator";
	const colors = { ground: "#050608", ink: "#ffffff" };
	await card.setContent(previewCard({ app, art, word: "Gradients", line, ...colors }));
	await fitCard(card);
	await card.screenshot({ path: `${ROOT}public/og-gradients.jpg`, type: "jpeg", quality: 88 });
}

const card = await browser.newPage({ viewport: CARD_SIZE });
mkdirSync(CARDS, { recursive: true });

for (const { id, name, through } of [
	...loops.filter(({ id }) => isWanted(id) || wanted.includes("loops")),
	...gradients.filter(({ id }) => isWanted(id) || wanted.includes("cards")),
]) {
	const picture = await sideBySide(through);
	await card.setContent(exampleCard({ app, within: "Gradients", name, picture }));
	await card.evaluate(() => document.fonts.ready);
	await card.screenshot({ path: `${CARDS}${id}.jpg`, type: "jpeg", quality: 54 });
}

// Every gradient's and loop's page is in the site map with its card, after the patterns'.
const lineOf = (path, file) =>
	`\t<url><loc>${url}${path}</loc><image:image><image:loc>${url}${file}</image:loc></image:image></url>`;
const lines = readFileSync(SITE_MAP, "utf8")
	.split("\n")
	.filter((line) => !line.includes(`<loc>${url}/gradients`));
const after = lines.findLastIndex((line) => line.includes(`<loc>${url}/patterns`)) + 1;
lines.splice(
	after,
	0,
	lineOf("/gradients", "/og-gradients.jpg"),
	`\t<url><loc>${url}/gradients/examples</loc></url>`,
	...[...loops, ...gradients].map(({ id }) =>
		lineOf(`/gradients/${id}`, `/og-gradients/${id}.jpg`),
	),
);
writeFileSync(SITE_MAP, lines.join("\n"));

// Which are dark, light and vivid is written down anew each time, whichever were baked.
const seen = await page.evaluate(
	async (pictures) => {
		const canvas = new OffscreenCanvas(16, 10);
		const context = canvas.getContext("2d", { willReadFrequently: true });
		context.imageSmoothingQuality = "high";
		const tones = [];

		for (const [id, address] of pictures) {
			const picture = await createImageBitmap(await (await fetch(address)).blob());
			context.drawImage(picture, 0, 0, canvas.width, canvas.height);
			const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
			let [light, vivid] = [0, 0];

			for (let i = 0; i < data.length; i += 4) {
				const [r, g, b] = data.subarray(i, i + 3);
				light += 0.2126 * r + 0.7152 * g + 0.0722 * b;
				vivid += Math.max(r, g, b) - Math.min(r, g, b);
			}

			const all = (data.length / 4) * 255;
			tones.push({ id, light: light / all, vivid: vivid / all });
		}

		return tones;
	},
	ids.map((id) => {
		const picture = readFileSync(`${PICTURES}/${id}.webp`).toString("base64");

		return [id, `data:image/webp;base64,${picture}`];
	}),
);
const idsWhere = (is) => seen.filter(is).map(({ id }) => id);
const tones = {
	dark: idsWhere(({ light }) => light < 0.28),
	light: idsWhere(({ light }) => light > 0.62),
	vivid: idsWhere(({ vivid }) => vivid > 0.42),
};
writeFileSync(TONES, `${JSON.stringify(tones, null, "\t")}\n`);

await browser.close();
