#!/usr/bin/env node
/**
 * Writes the pictures on the kinds' pages: the one across the top, in two sizes, and the throws under it.
 * Those pages show them as they are and draw nothing until something is played.
 * Needs the dev server; makes those missing, or all of the kinds named.
 */
import { existsSync, mkdirSync, readdirSync, unlinkSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const PUBLIC = new URL("../public/", import.meta.url).pathname;
const FOLDER = "kind-pages";
/** What's drawn at once, each by a page of its own. */
const HANDS = 3;
const asked = process.argv.slice(2);
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3100";
/** Fine ones are smaller files than look best: this many bytes are enough. */
const MOST_BYTES = [
	[1920, 420_000],
	[960, 130_000],
	[560, 45_000],
];

/** Run in the app's page: what's to be made, by its file. */
const listed = async () => {
	const { PICTURES_OF_KIND_PAGES } = await import("/src/editor/patterns/kindPagePictures.ts");

	return PICTURES_OF_KIND_PAGES().map(({ kind, file, width }) => ({ kind, file, width }));
};

/** Run in the app's page: one of them as a file's bytes, drawn twice as large and brought down. */
const drawn = async ({ file, width, most }) => {
	const { PICTURES_OF_KIND_PAGES } = await import("/src/editor/patterns/kindPagePictures.ts");
	const { docOfPicture } = await import("/src/editor/patterns/patternLink.ts");
	const { exportDoc } = await import("/src/render/exports/index.ts");
	const one = PICTURES_OF_KIND_PAGES().find((other) => other.file === file);
	const doc = docOfPicture(one.pictureOf());
	const png = await exportDoc(doc, { format: "png", scale: (2 * width) / doc.width, time: 0 });
	const large = await createImageBitmap(png);
	const height = Math.round((width * doc.height) / doc.width);
	const canvas = Object.assign(document.createElement("canvas"), { width, height });
	const context = canvas.getContext("2d");
	context.imageSmoothingQuality = "high";
	context.drawImage(large, 0, 0, width, height);
	let written = "";

	for (const quality of [0.86, 0.78, 0.7, 0.6, 0.5, 0.4]) {
		written = canvas.toDataURL("image/webp", quality).split(",")[1];

		if (written.length * 0.75 <= most) {
			break;
		}
	}

	return written;
};

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });

try {
	const openPage = async () => {
		const page = await browser.newPage();
		await page.goto(`${baseURL}/kit`, { waitUntil: "domcontentloaded" });

		return page;
	};
	const first = await openPage();
	const all = await first.evaluate(listed);
	mkdirSync(PUBLIC + FOLDER, { recursive: true });

	for (const file of readdirSync(PUBLIC + FOLDER)) {
		if (!all.some((one) => one.file === `/${FOLDER}/${file}`)) {
			unlinkSync(`${PUBLIC}${FOLDER}/${file}`);
		}
	}

	const waiting = all.filter(({ kind, file }) =>
		asked.length > 0 ? asked.includes(kind) : !existsSync(PUBLIC + file.slice(1)),
	);
	console.log(`${waiting.length} to make`);
	const work = async (page) => {
		for (let one = waiting.shift(); one; one = waiting.shift()) {
			const [, most] = MOST_BYTES.find(([width]) => width === one.width);
			const bytes = Buffer.from(await page.evaluate(drawn, { ...one, most }), "base64");
			writeFileSync(PUBLIC + one.file.slice(1), bytes);
			console.log(`${one.file.slice(1)}, ${Math.round(bytes.length / 1000)} kB`);
		}
	};
	const others = await Promise.all(Array.from({ length: HANDS - 1 }, openPage));
	await Promise.all([first, ...others].map(work));
} finally {
	await browser.close();
}
