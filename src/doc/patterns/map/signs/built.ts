import { turnOf } from "#/doc/patterns/coral/coralGrowth";
import { type TVec } from "#/lib/math";

import { spacedAlong } from "../mapLines";
import { type TMapSheet } from "../mapSheet";

/** Houses in a cluster along a town's streets. */
export const drawHouses = (sheet: TMapSheet, color: string, largest = 26) => {
	const all: TVec[][] = [];
	sheet.towns().forEach(({ at, rank }, i) => {
		const random = sheet.random(100 + i);
		const [cos, sin] = turnOf(random());
		const reach = largest * [0.62, 0.85, 1.15][rank];
		const many = [13, 26, 48][rank];

		for (let k = 0; k < many; k++) {
			const [along, off, long, wide, side] = [random(), random(), random(), random(), random()];
			const isCross = side < 0.35;
			const [u, v] = [
				(along - 0.5) * 2 * reach * (isCross ? 0.5 : 1),
				(off < 0.5 ? -1 : 1) * (3.4 + Math.floor(off * 3.9) * 2.6),
			];
			const [x, y] = isCross ? [v, u] : [u, v];
			const spot: TVec = [at[0] + x * cos - y * sin, at[1] + x * sin + y * cos];

			if (!sheet.isDry(spot)) {
				continue;
			}

			const [w, h] = [1.5 + long * 2.4, 1.3 + wide * 1.3];
			// Each by itself, so the town's name can stand close without lying on any.
			sheet.keep(spot, w * 0.8);
			all.push(
				sheet.placed(
					[
						[-w, -h],
						[w, -h],
						[w, h],
						[-w, h],
					],
					spot,
					1,
					isCross ? [-sin, cos] : [cos, sin],
				),
			);
		}

		sheet.keep(at, reach * 0.55);
	});
	sheet.area(all, color, { name: "Houses" });
};

/** A railway: a line crossed by its sleepers, or in black and white. */
export const drawRailways = (
	sheet: TMapSheet,
	color: string,
	{ light, width = 1.4 }: { light?: string; width?: number } = {},
) => {
	for (const line of sheet.railways()) {
		sheet.line(line, { color, width: light ? width * 2 : width });

		if (light) {
			sheet.line(line, { color: light, width: width * 1.1, dash: 5, gap: 5 });
		} else {
			for (const { at, way } of spacedAlong(line, 8)) {
				sheet.line(
					[
						[at[0] - way[1] * 3, at[1] + way[0] * 3],
						[at[0] + way[1] * 3, at[1] - way[0] * 3],
					],
					{ color, width: 1 },
				);
			}
		}
	}
};

/** Roads: main ones cased in a darker color, and the rest as plain or dashed lines. */
export const drawRoads = (
	sheet: TMapSheet,
	{
		casing,
		fill,
		minor = casing,
		width = 3.4,
		isMinorDashed = false,
		minorFill,
	}: {
		casing: string;
		fill: string;
		minor?: string;
		width?: number;
		isMinorDashed?: boolean;
		minorFill?: string;
	},
) => {
	const all = sheet.roads();

	for (const { spots, isMain } of all) {
		if (isMain) {
			sheet.line(spots, { color: casing, width: width + 1.6, isRound: true });
		} else if (minorFill) {
			sheet.line(spots, { color: minor, width: width * 0.62 + 1.2, isRound: true });
		} else {
			sheet.line(spots, {
				color: minor,
				width: Math.max(width * 0.36, 0.9),
				...(isMinorDashed && { dash: 4, gap: 2.6 }),
			});
		}
	}

	sheet.pen.lift();

	for (const { spots, isMain } of all) {
		if (isMain) {
			sheet.line(spots, { color: fill, width, isRound: true });
		} else if (minorFill) {
			sheet.line(spots, { color: minorFill, width: width * 0.62, isRound: true });
		}
	}

	return all;
};

/** Where a field comes past each of some levels, down a few upright lines across the map. */
export const drawCrossings = (
	{ width, height }: TMapSheet,
	uprights: number[],
	fieldAt: (x: number, y: number) => number,
	levels: number[],
	write: (at: TVec, level: number) => void,
) => {
	const step = 14;

	for (const share of uprights) {
		const x = share * width;
		let last = fieldAt(x, -height / 2);

		for (let y = step - height / 2; y < height / 2 - 8; y += step) {
			const next = fieldAt(x, y);

			for (const level of levels) {
				if (last < level !== next < level) {
					write([x, y - step + (step * (level - last)) / (next - last)], level);
				}
			}

			last = next;
		}
	}
};
