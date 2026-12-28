import { mixColors, withAlpha } from "#/lib/color";
import { clamp, type TVec } from "#/lib/math";

import { blobOf, ringOf } from "../mapLines";
import { isDarkColor } from "../mapLook";
import { type TMapSheet } from "../mapSheet";

import { drawCompassStar } from "./compass";
import { out } from "./mapFrame";

/** Far more than any sheet of an ordinary size has room for: only the largest are thinned by it. */
const MOST_TREES = 14_000;

export const drawTrees = (sheet: TMapSheet, color: string, size: number, apart: number) => {
	const amount = sheet.share("woods");

	if (amount <= 0) {
		return;
	}

	const { woodAt } = sheet.places();
	const random = sheet.random(60);
	const trees: TVec[][] = [];
	const [columns, rows] = [
		Math.ceil(sheet.width / apart),
		Math.ceil(sheet.height / (apart * 0.72)),
	];

	for (let r = 0; r <= rows; r++) {
		for (let c = 0; c <= columns; c++) {
			const [jx, jy, large, chance] = [random(), random(), random(), random()];
			const at: TVec = [
				(c + jx * 0.9 - columns / 2) * apart,
				(r + jy * 0.9 - rows / 2) * apart * 0.72,
			];

			if (
				trees.length < MOST_TREES &&
				sheet.isDry(at) &&
				woodAt(at[0], at[1]) > 0.5 - amount * 1.1 + chance * 0.4 &&
				sheet.land.heightAt(at[0], at[1]) < 0.72
			) {
				const s = size * (0.75 + large * 0.5);
				trees.push(
					sheet.placed(
						[
							[0, -1.35],
							[0.62, 0.35],
							[-0.62, 0.35],
						],
						at,
						s,
					),
				);
			}
		}
	}

	sheet.area(trees, color, { name: "Trees" });
};

/** What was put on the map by hand, over everything the style draws. */
export const drawPieces = (sheet: TMapSheet) => {
	const { inks, own } = sheet;
	const unitOf = Math.min(sheet.width, sheet.height);

	for (const piece of own.pieces) {
		const at = sheet.placeOf(piece);
		const radius = Math.max((piece.size * unitOf) / 2, 4);
		const accent = inks.accent;

		switch (piece.kind) {
			case "airfield": {
				const s = clamp(radius * 0.35, 9, 60);
				sheet.area([ringOf(at, s)], accent, { line: { color: inks.paper, width: 2 } });

				for (const share of [0.09, 0.3]) {
					sheet.line([out(at, share, s * 0.72), out(at, share + 0.5, s * 0.72)], {
						color: inks.paper,
						width: s * 0.26,
					});
				}

				break;
			}
			case "flag": {
				const s = clamp(radius * 0.4, 12, 90);
				sheet.line([at, [at[0], at[1] - s * 1.6]], {
					color: inks.ink,
					width: s * 0.1,
					isRound: true,
				});
				sheet.area(
					[
						[
							[at[0], at[1] - s * 1.6],
							[at[0] + s, at[1] - s * 1.25],
							[at[0], at[1] - s * 0.9],
						],
					],
					accent,
				);
				break;
			}
			case "cross": {
				const s = clamp(radius * 0.4, 9, 120);

				for (const [a, b] of [
					[-1, -1],
					[-1, 1],
				]) {
					sheet.line(
						[
							[at[0] + a * s, at[1] + b * s],
							[at[0] - a * s * 1.06, at[1] - b * s * 0.94],
						],
						{ color: accent, width: s * 0.3, isRound: true },
					);
				}

				break;
			}
			case "target":
				for (const by of [1, 0.62, 0.24]) {
					sheet.line(ringOf(at, radius * by, 64), {
						color: accent,
						width: clamp(radius * 0.035, 1, 5),
						isClosed: true,
					});
				}

				for (let i = 0; i < 4; i++) {
					sheet.line([out(at, i / 4, radius * 0.8), out(at, i / 4, radius * 1.2)], {
						color: accent,
						width: clamp(radius * 0.035, 1, 5),
					});
				}

				break;
			case "zone": {
				const random = sheet.random(200 + piece.id.length);
				const outline = blobOf(at, radius, random, { unevenness: 0.16, sides: 14 });
				sheet.area([outline], withAlpha(accent, 0.16), {
					name: "Zone",
					line: { color: accent, width: 2.2 },
				});
				break;
			}
			case "compass":
				drawCompassStar(sheet, at, radius, { ink: inks.ink, paper: inks.paper, accent });
				break;
			default:
				break;
		}
	}
};

/** Clouds that drift over, each with its shadow on the land. */
export const drawClouds = (
	sheet: TMapSheet,
	fieldOf: (shift: number) => (x: number, y: number) => number,
) => {
	const { clouds } = sheet.own;

	if (clouds <= 0) {
		return;
	}

	const field = fieldOf(sheet.flow);
	const level = 0.86 - clouds * 0.42;
	const shadow = sheet.gridOf((x, y) => field(x - 26, y - 30), 14);
	sheet.fillWhere(shadow, level, "#0000002b", "Cloud shadow");
	const grid = sheet.gridOf(field, 11);
	const white = sheet.inks.isDark ? mixColors(sheet.inks.paper, "#ffffff", 0.45) : "#ffffff";
	sheet.fillWhere(grid, level, withAlpha(white, 0.55), "Cloud");
	sheet.fillWhere(grid, level + 0.05, withAlpha(white, 0.6), "Cloud");
	sheet.fillWhere(grid, level + 0.1, withAlpha(white, 0.7), "Cloud");
};

/** Where the paper has been folded: a crease, light on one side of it and dark on the other. */
export const drawFolds = (sheet: TMapSheet) => {
	const { folds } = sheet.own;

	if (folds <= 0) {
		return;
	}

	const [halfX, halfY] = [sheet.width / 2, sheet.height / 2];
	const { pen, put } = sheet;
	const columns = Math.max(Math.round(sheet.width / 230), 2);
	const rows = Math.max(Math.round(sheet.height / 330), 2);
	const flat = (x: number, y: number) => put([x, y], 0);
	const band = (x0: number, y0: number, x1: number, y1: number, color: string) => {
		pen.area([[flat(x0, y0), flat(x1, y0), flat(x1, y1), flat(x0, y1)]], color, "Fold");
	};
	const creases = [
		...Array.from({ length: columns - 1 }, (_, i) => ({
			at: ((i + 1) / columns - 0.5) * sheet.width,
			isUp: true,
			isIn: i % 2 === 0,
		})),
		...Array.from({ length: rows - 1 }, (_, i) => ({
			at: ((i + 1) / rows - 0.5) * sheet.height,
			isUp: false,
			isIn: i % 2 === 1,
		})),
	];

	for (const { at, isUp, isIn } of creases) {
		const [first, second] = isIn ? ["#000000", "#ffffff"] : ["#ffffff", "#000000"];

		for (const [by, share] of [
			[34, 0.05],
			[20, 0.06],
			[9, 0.08],
			[3, 0.12],
		]) {
			for (const [color, from, to] of [
				[first, at - by, at],
				[second, at, at + by],
			] as const) {
				const ink = withAlpha(color, Math.round(folds * share * 1000) / 1000);

				if (isUp) {
					band(from, -halfY - 4, to, halfY + 4, ink);
				} else {
					band(-halfX - 4, from, halfX + 4, to, ink);
				}
			}
		}
	}
};

/** The ink that reads best on a color. */
export const inkOn = (color: string, dark: string, light: string) =>
	isDarkColor(color) ? light : dark;
