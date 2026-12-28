#!/usr/bin/env node
/**
 * Writes what the interface wears in Pixels (`src/ui/pixelLook/`), from what the app has already:
 *
 * - linjal-pixels.otf and linjal-pixels-bold.otf, the pixel letters of `doc/pixels/letters.ts` as a
 *   font: at 12px each pixel of a letter is a pixel of the page;
 * - icons.json, every icon of `ui/kit/Icon.tsx` walked line by line onto grids of whole pixels, one
 *   for each size icons are shown at.
 *
 *   node scripts/bake-pixel-look.mjs
 *
 * Run it after adding an icon or a letter (a unit test says when an icon is missing). Needs the dev
 * server (`pnpm dev`, or E2E_BASE_URL). CHROMIUM is a path to a browser, where Playwright has none
 * of its own.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import opentype from "opentype.js";

const OUT = new URL("../src/ui/pixelLook/", import.meta.url).pathname;
const BASE = process.env.E2E_BASE_URL ?? "http://localhost:3100";

/** A pixel of a letter, in the font's units, and how many of them the em box is tall. */
const PIXEL = 100;
const EM = 12;
/** Rows from the top of a capital to the baseline, and below it. */
const ABOVE = 7;

/** The outline round a set of pixels: sides between a full and an empty one, joined end to end. */
const outlineOf = (spots) => {
	const full = new Set(spots.map(([x, y]) => `${x},${y}`));
	const has = (x, y) => full.has(`${x},${y}`);
	const from = new Map();
	const side = (a, b) => {
		const key = a.join();
		from.set(key, [...(from.get(key) ?? []), b]);
	};

	for (const spot of full) {
		const [x, y] = spot.split(",").map(Number);

		if (!has(x, y - 1)) {
			side([x, y], [x + 1, y]);
		}

		if (!has(x + 1, y)) {
			side([x + 1, y], [x + 1, y + 1]);
		}

		if (!has(x, y + 1)) {
			side([x + 1, y + 1], [x, y + 1]);
		}

		if (!has(x - 1, y)) {
			side([x, y + 1], [x, y]);
		}
	}

	const loops = [];

	while (from.size > 0) {
		const start = from.keys().next().value;
		const loop = [];
		let key = start;

		do {
			const ends = from.get(key);
			const at = key.split(",").map(Number);
			// Where two pixels touch by a corner, turn back to the one we're on.
			const before = loop.at(-1);
			const turn = (to) =>
				before ? (at[0] - before[0]) * (to[1] - at[1]) - (at[1] - before[1]) * (to[0] - at[0]) : 0;
			ends.sort((a, b) => turn(b) - turn(a));
			const next = ends.shift();

			if (ends.length === 0) {
				from.delete(key);
			}

			loop.push(at);
			key = next.join();
		} while (key !== start);

		loops.push(loop);
	}

	return loops;
};

const glyphOf = (name, unicode, spots, advance) => {
	const path = new opentype.Path();

	for (const loop of outlineOf(spots)) {
		loop.forEach(([x, y], i) => {
			path[i === 0 ? "moveTo" : "lineTo"](x * PIXEL, (ABOVE - y) * PIXEL);
		});
		path.close();
	}

	return new opentype.Glyph({ name, unicode, advanceWidth: advance * PIXEL, path });
};

const fontOf = (letters, isBold) => {
	const glyphs = [
		glyphOf(
			".notdef",
			undefined,
			[
				[0, 0],
				[1, 0],
				[2, 0],
				[0, 1],
				[2, 1],
				[0, 2],
				[2, 2],
				[0, 3],
				[1, 3],
				[2, 3],
			],
			4,
		),
		glyphOf("space", 32, [], 4),
	];

	for (const [character, spots] of letters) {
		const isDigit = /\d/.test(character);
		const width = Math.max(...spots.map(([x]) => x)) + 1;
		// Every digit is as wide as the next, so a number that changes stands still.
		const shift = isDigit ? Math.floor((5 - width) / 2) : 0;
		const placed = spots.map(([x, y]) => [x + shift, y]);
		const drawn = isBold ? [...placed, ...placed.map(([x, y]) => [x + 1, y])] : placed;
		const code = character.codePointAt(0);
		glyphs.push(
			glyphOf(`u${code.toString(16)}`, code, drawn, (isDigit ? 5 : width) + 1 + (isBold ? 1 : 0)),
		);
	}

	return new opentype.Font({
		familyName: "Linjal Pixels",
		styleName: isBold ? "Bold" : "Regular",
		unitsPerEm: EM * PIXEL,
		ascender: 10 * PIXEL,
		descender: -3 * PIXEL,
		glyphs,
	});
};

const browser = await chromium.launch(
	process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {},
);

try {
	const page = await browser.newPage();
	await page.goto(`${BASE}/kit`);
	await page.waitForSelector("[data-icon-name] svg");
	const { letters, icons } = await page.evaluate(async () => {
		const { charactersOf, spotsOfText } = await import("/src/doc/pixels/letters.ts");
		const { ICON_GRIDS } = await import("/src/ui/pixelLook/iconGrids.ts");
		/** The lines of an icon as whole pixels of a grid that has a middle one. */
		const onGrid = (svg, side) => {
			const middle = (side - 1) / 2;
			const full = new Set();
			// An icon's lines run from 2 to 22 of its 24.
			const toCell = (value) => {
				const away = ((value - 12) / 10) * middle;

				return middle + Math.sign(away) * Math.round(Math.abs(away));
			};
			const isFilled = svg.getAttribute("fill") !== "none";

			for (const part of svg.querySelectorAll("path,line,circle,rect,ellipse,polyline,polygon")) {
				// On a small grid a rounded corner would be most of the side.
				if (part.tagName === "rect") {
					part.style.rx = side <= 11 ? "0" : "";
					part.style.ry = side <= 11 ? "0" : "";
				}

				const length = part.getTotalLength();
				const steps = Math.max(1, Math.ceil(length * 8));
				const cells = [];

				for (let i = 0; i <= steps; i++) {
					const at = part.getPointAtLength((length * i) / steps);
					const cell = [toCell(at.x), toCell(at.y)];
					const last = cells.at(-1);

					if (!last || last[0] !== cell[0] || last[1] !== cell[1]) {
						cells.push(cell);
					}
				}

				// No doubled corners: a cell between two that touch by a corner is left out.
				for (let i = 1; i < cells.length - 1; i++) {
					const [a, b, c] = [cells[i - 1], cells[i], cells[i + 1]];

					if (
						Math.abs(a[0] - c[0]) === 1 &&
						Math.abs(a[1] - c[1]) === 1 &&
						(a[0] === b[0] || a[1] === b[1]) &&
						(b[0] === c[0] || b[1] === c[1])
					) {
						cells.splice(i, 1);
					}
				}

				for (const [x, y] of cells) {
					full.add(`${x},${y}`);
				}

				if (isFilled) {
					for (let y = 0; y < side; y++) {
						for (let x = 0; x < side; x++) {
							const at = new DOMPoint(
								12 + ((x - middle) / middle) * 10,
								12 + ((y - middle) / middle) * 10,
							);

							if (part.isPointInFill(at)) {
								full.add(`${x},${y}`);
							}
						}
					}
				}
			}

			return Array.from({ length: side }, (_, y) =>
				Number.parseInt(
					Array.from({ length: side }, (_, x) => (full.has(`${x},${y}`) ? "1" : "0")).join(""),
					2,
				).toString(32),
			).join(" ");
		};

		return {
			letters: charactersOf("tall").map((one) => [one, spotsOfText(one, "tall")]),
			icons: Object.fromEntries(
				[...document.querySelectorAll("[data-icon-name]")].map((cell) => [
					cell.dataset.iconName,
					ICON_GRIDS.map((side) => onGrid(cell.querySelector("svg"), side)),
				]),
			),
		};
	});
	mkdirSync(OUT, { recursive: true });

	for (const isBold of [false, true]) {
		const file = join(OUT, isBold ? "linjal-pixels-bold.otf" : "linjal-pixels.otf");
		writeFileSync(file, Buffer.from(fontOf(letters, isBold).toArrayBuffer()));
	}

	writeFileSync(join(OUT, "icons.json"), `${JSON.stringify(icons, null, "\t")}\n`);
	console.log(`${letters.length} letters, ${Object.keys(icons).length} icons`);
} finally {
	await browser.close();
}
