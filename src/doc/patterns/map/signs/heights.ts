import { type TVec } from "#/lib/math";

import { alongLine } from "../mapLines";
import { type TMapSheet } from "../mapSheet";

import { drawCrossings } from "./built";

/** Tops worth a mark, the highest first, no two close together. */
export const topsOn = (sheet: TMapSheet, most: number) => {
	const left: TVec[] = [];

	for (const { at, height } of sheet.land.tops) {
		if (left.length >= most) {
			break;
		}

		if (
			height > sheet.sea + 0.03 &&
			left.every(([x, y]) => (x - at[0]) ** 2 + (y - at[1]) ** 2 > 3600)
		) {
			left.push(at);
		}
	}

	return left;
};

/** Tops with their heights, each under a small triangle or a dot. */
export const drawTops = (
	sheet: TMapSheet,
	color: string,
	{
		sort = "triangle",
		size = 8.5,
		most = 40,
		heightAt = sheet.metersAt,
	}: {
		sort?: "triangle" | "dot" | "ring";
		size?: number;
		most?: number;
		heightAt?: (at: TVec) => number;
	} = {},
) => {
	const signs: TVec[][] = [];
	const amount = sheet.share("symbols");

	if (sort === "dot") {
		sheet.dots([], color, 3.4);
	}

	if (amount > 0 && sheet.share("names") > 0) {
		sheet.ready({ color, size, face: "plain", halo: sheet.inks.paper });
	}

	const tops = topsOn(sheet, most);

	for (const at of tops.slice(0, Math.ceil(tops.length * amount))) {
		if (!sheet.hasRoom(at, 5)) {
			continue;
		}

		sheet.keep(at, 5);

		if (sort === "dot") {
			sheet.dots([at], color, 3.4);
		} else {
			signs.push(
				sheet.placed(
					[
						[0, -4.6],
						[4.4, 3.2],
						[-4.4, 3.2],
					],
					at,
					1,
				),
			);
		}

		sheet.label(at, [String(heightAt(at))], { color, size, face: "plain", gap: 7 });
	}

	if (sort === "triangle") {
		sheet.area(signs, color, { name: "Tops" });
	} else {
		for (const sign of signs) {
			sheet.line(sign, { color, width: 1.1, isClosed: true });
		}

		sheet.dots(
			signs.map((sign): TVec => [sign[0][0], sign[0][1] + 5]),
			color,
			1.4,
		);
	}
};

/** Numbers along the heavy contour lines, each turned as its line runs. */
export const drawContourNumbers = (
	sheet: TMapSheet,
	heavy: { spots: TVec[]; level: number }[],
	color: string,
	halo: string,
) => {
	if (sheet.own.climb > 0) {
		const style = { color, size: 7.5, align: "center", halo, face: "plain" } as const;
		sheet.ready(style);
		const levels = [...new Set(heavy.map(({ level }) => level))];
		const uprights = [-0.33, 0.02, 0.36].slice(0, Math.round(sheet.share("names") * 3));
		drawCrossings(sheet, uprights, sheet.land.heightAt, levels, (at, level) =>
			sheet.write(String(sheet.metersOf(level)), at, style),
		);

		return;
	}

	const wanted = heavy
		.filter(({ spots }) => spots.length > 30)
		.sort((a, b) => b.spots.length - a.spots.length)
		.slice(0, Math.round(14 * Math.min(sheet.share("names") * 1.2, 1)));

	for (const { spots, level } of wanted) {
		for (const share of [0.31, 0.62, 0.12, 0.8]) {
			const { at, way } = alongLine(spots, share);

			if (!sheet.hasRoom(at, 13, 8)) {
				continue;
			}

			// In steps of 15 degrees, so a turned digit is seldom a shape of its own.
			const angle = (Math.atan2(way[1], way[0]) * 180) / Math.PI;
			let turn = Math.round(angle / 15) * 15;
			turn = turn > 90 ? turn - 180 : turn < -90 ? turn + 180 : turn;
			sheet.keep(at, 13, 8);
			sheet.write(String(sheet.metersOf(level)), at, {
				color,
				size: 7.5,
				align: "center",
				halo,
				turn,
				face: "plain",
			});
			break;
		}
	}
};
