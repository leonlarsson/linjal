#!/usr/bin/env node
/**
 * Writes what Explore (`/patterns/explore`) opens on, ready-made so nothing is drawn there until
 * someone goes somewhere: the seven patterns of its first wall, and the six round each of them.
 *
 * - src/editor/explore/exploreWall.json and src/ui/explore/pictures/wall/: the seven, the one in the middle
 *   first, at a few widths;
 * - src/editor/explore/exploreRelatives.json and src/ui/explore/pictures/relatives/: what's round each.
 *
 *   node scripts/bake-explore.mjs
 *
 * To be run again after another choice of the seven here, and after a change to what one of their
 * kinds draws, with `pnpm check:fix` after it. Needs the dev server (`pnpm dev`, or E2E_BASE_URL).
 * CHROMIUM is a path to a browser, where Playwright has none of its own.
 */
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

/**
 * Examples, by their ids: the middle one, then the left side from the top and the right side. One
 * evening between them, the cold side to the warm, so seven kinds hang together as one wall.
 */
const WALL = ["foothills", "swell", "prism", "midnight", "afterglow", "portal", "dune"];

const ROOT = new URL("../", import.meta.url).pathname;
const PICTURES = `${ROOT}src/ui/explore/pictures/`;
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3100";

/**
 * How wide each of the seven is saved, in pixels, and how finely: for a phone's small ones, a
 * window, a wide window or a phone's middle one, and a fine screen. The browser takes the one that
 * fits (`readyMade.ts`).
 */
const WALL_SIZES = [
	{ width: 640, quality: 0.78 },
	{ width: 1120, quality: 0.8 },
	{ width: 1600, quality: 0.82 },
	{ width: 2400, quality: 0.8 },
];
const RELATIVE_SIZE = { width: 800, quality: 0.72 };
/** How wide a variation is drawn to be judged: another width would pick others. */
const LOOK_WIDTH = 480;

/** Run in the app's page: one of the seven, drawn, and the six round it. */
const wallIn = (app, id) =>
	app.evaluate(
		async ({ example: wanted, wallSizes, relativeSize, lookWidth }) => {
			const { PATTERN_EXAMPLES, pictureOfExample } = await import(
				"/src/editor/examples/patternExamples.ts"
			);
			const { heldOfLink, patternToLink } = await import("/src/editor/patterns/patternLink.ts");
			const { pickVariations } = await import("/src/doc/patterns/variations.ts");
			const { NOTHING_HELD } = await import("/src/doc/patterns/holds.ts");
			const { drawVariation } = await import("/src/render/pictures/variationPicture.ts");
			const { stepOf, stepOfVariation, stillOf } = await import("/src/editor/explore/explore.ts");
			const picture = pictureOfExample(PATTERN_EXAMPLES.find((one) => one.id === wanted));
			const from = stepOf(`wall-${wanted}`, picture);
			const drawnAs = async (one, { width, quality }) => {
				const { image } = await drawVariation(stillOf(one), width);
				const canvas = document.createElement("canvas");
				[canvas.width, canvas.height] = [image.width, image.height];
				canvas.getContext("2d").drawImage(image, 0, 0);

				return canvas.toDataURL("image/webp", quality);
			};
			const lookAt = async (settings) => {
				const { picture: one } = stepOfVariation(from, { settings, change: "" }, 0);

				return (await drawVariation(stillOf(one), lookWidth)).look;
			};
			const six = await pickVariations(
				picture.settings,
				{ seed: 1, held: NOTHING_HELD, picture, hasNoShuffle: true },
				lookAt,
			);
			const heldOf = (one) => heldOfLink(patternToLink(one));
			const relatives = [];

			for (const [place, variation] of six.entries()) {
				if (!variation) {
					throw new Error(`Nothing to put at ${place} round ${wanted}: pick another example`);
				}

				const step = stepOfVariation(from, variation, place);
				relatives.push({
					change: step.change,
					mood: step.mood,
					held: heldOf(step.picture),
					src: await drawnAs(step.picture, relativeSize),
				});
			}

			const drawn = [];

			for (const size of wallSizes) {
				drawn.push({ width: size.width, src: await drawnAs(picture, size) });
			}

			return { held: heldOf(picture), drawn, relatives };
		},
		{
			example: id,
			wallSizes: WALL_SIZES,
			relativeSize: RELATIVE_SIZE,
			lookWidth: LOOK_WIDTH,
		},
	);

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });

try {
	const app = await browser.newPage();
	await app.goto(`${baseURL}/patterns/examples`);
	const files = new Map();
	const save = (path, src) => files.set(path, Buffer.from(src.split(",")[1], "base64"));
	const wall = [];
	const relatives = {};

	for (const id of WALL) {
		const made = await wallIn(app, id);

		for (const { width, src } of made.drawn) {
			save(`wall/${id}-${width}`, src);
		}

		made.relatives.forEach((one, place) => {
			save(`relatives/${id}-${place}`, one.src);
		});
		wall.push({ id, held: made.held });
		relatives[id] = made.relatives.map(({ src: _src, ...rest }) => rest);
		console.log(`${id}: ${relatives[id].map(({ change }) => change).join(", ")}`);
	}

	// All at once and last: the dev server loads its page again when one of them changes.
	rmSync(PICTURES, { recursive: true, force: true });
	mkdirSync(`${PICTURES}wall`, { recursive: true });
	mkdirSync(`${PICTURES}relatives`, { recursive: true });
	let bytes = 0;

	for (const [path, file] of files) {
		writeFileSync(`${PICTURES}${path}.webp`, file);
		bytes += file.length;
	}

	const write = (name, held) =>
		writeFileSync(`${ROOT}src/editor/${name}.json`, `${JSON.stringify(held, null, "\t")}\n`);
	write("exploreWall", wall);
	write("exploreRelatives", relatives);
	console.log(`${Math.round(bytes / 1000)} kB of pictures`);
} finally {
	await browser.close();
}
