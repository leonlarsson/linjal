#!/usr/bin/env node
/**
 * Writes the pictures of the ready-made gradients, the link preview of their pages, and what each looks like.
 * Name some by their ids to bake only those, or `preview` for only that.
 * It needs the dev server.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const ROOT = new URL("../", import.meta.url).pathname;
const PICTURES = `${ROOT}public/gradients`;
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3100";
const wanted = process.argv.slice(2);

/** Which are in the link preview, from its top left. */
const IN_PREVIEW = [
	"rose-quartz",
	"curtain-call",
	"cold-tap",
	"tin-foil",
	"lilac-hills",
	"green-lights",
	"koi-pond",
	"hot-wire",
	"low-orbit",
	"evening-dress",
	"night-market",
	"hot-sand",
];

const TONES = `${ROOT}src/editor/gradients/readyTones.json`;

const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(`${baseURL}/robots.txt`);

const bytesOf = (address) => Buffer.from(address.split(",")[1], "base64");

const { ids, heroes, wall, start, startPicture } = await page.evaluate(async () => {
	const { READY_GRADIENTS } = await import("/src/editor/gradients/readyGradients.ts");
	const { HERO_GRADIENTS, WALL_GRADIENTS } = await import("/src/editor/gradients/heroes.ts");
	const { START_GRADIENTS, START_PICTURE } = await import(
		"/src/editor/gradients/startGradients.ts"
	);

	return {
		ids: READY_GRADIENTS.map(({ id }) => id),
		heroes: HERO_GRADIENTS,
		wall: WALL_GRADIENTS,
		start: START_GRADIENTS.map(({ id }) => id),
		startPicture: START_PICTURE,
	};
});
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

if (wanted.length === 0 || wanted.includes("preview")) {
	const preview = await page.evaluate(async (inPreview) => {
		const { READY_GRADIENTS } = await import("/src/editor/gradients/readyGradients.ts");
		const { gradientStudio } = await import("/src/render/gradients/gradientStudio.ts");
		const { bringPatternMaps } = await import("/src/render/gradients/patternMaps.ts");
		const engine = gradientStudio();
		const canvas = document.createElement("canvas");
		const [across, down] = [4, 3];
		canvas.width = 2400;
		canvas.height = 1260;
		const context = canvas.getContext("2d");
		const [width, height] = [canvas.width / across, canvas.height / down];

		for (const [at, id] of inPreview.entries()) {
			const { gradient } = READY_GRADIENTS.find((one) => one.id === id);
			await bringPatternMaps(gradient, { width, height });
			engine.draw(gradient, { width, height, looks: 16, waits: true });
			context.drawImage(engine.canvas, (at % across) * width, Math.floor(at / across) * height);
		}

		return canvas.toDataURL("image/jpeg", 0.86);
	}, IN_PREVIEW);
	writeFileSync(`${ROOT}public/og-gradients.jpg`, bytesOf(preview));
}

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
