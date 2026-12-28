import { turnOf } from "#/doc/patterns/coral/coralGrowth";
import { contourLines } from "#/doc/patterns/shared/marks";
import { noiseField, simplified } from "#/doc/patterns/shared/parts";
import { mixColors, withAlpha } from "#/lib/color";
import { clamp, type TVec } from "#/lib/math";

import { ringOf, slimLoop, spacedAlong, type TMapSheet } from "../mapSheet";
import { drawCrossings, drawGrid } from "../mapSigns";

import { drawTheRest, out } from "./styleParts";

/** How many sizes a high or a low comes in, as it grows in and shrinks away. */
const SIZES_OF_CENTERS = 8;

export const drawWeather = (sheet: TMapSheet) => {
	const { inks, width, height, options } = sheet;
	const ink = inks.ink;
	const sea = mixColors(inks.paper, inks.water, 0.8);
	sheet.tint(
		[0.2, 0.45, 0.7].map((from, i) => ({
			from,
			color: mixColors(inks.paper, inks.green, 0.25 + i * 0.15),
		})),
	);
	sheet.woods(withAlpha(inks.green, 0.4));
	sheet.shade("#26343c", "#ffffff", 0.7);
	sheet.rivers(sea);
	sheet.flood([sea], { color: withAlpha(ink, 0.55), width: 1.1 });
	drawGrid(sheet, { color: withAlpha(ink, 0.5), apart: 170, width: 0.6 });
	drawTheRest(sheet, {});

	// The air's own hills and hollows, that drift about and come back.
	const reach = Math.max(sheet.own.travelers, 0.15) * 0.5;
	const air = noiseField(options.seed + 95, 620, 0.16, sheet.flow, reach);
	const grid = sheet.gridOf(air, 13);
	const rain = noiseField(options.seed + 96, 150, 0.7, sheet.flow, reach);
	const print = sheet.share("overprint");
	const wet = sheet.gridOf((x, y) => rain(x, y) * 0.55 + (0.62 - air(x, y)) * 0.9, 9);
	const deep = mixColors(inks.water, inks.field, 0.5);
	[0.36, 0.45, 0.53, 0.6].forEach((level, i) => {
		const color = i === 3 ? inks.accent : i === 2 ? mixColors(inks.accent, "#ffd23c", 0.65) : deep;

		if (print > 0) {
			sheet.fillWhere(
				wet,
				level + (1 - print) * 0.3,
				withAlpha(color, [0.28, 0.4, 0.55, 0.6][i]),
				"Rain",
			);
		}
	});
	const count = clamp(Math.round(options.count), 3, 60);
	const pressureOf = (level: number) => Math.round(980 + ((level - 0.12) / 0.76) * 54);

	if (options.hasLines) {
		for (let i = 1; i < count; i++) {
			const level = 0.12 + (i / count) * 0.76;

			for (const { spots, isClosed } of contourLines(grid, level)) {
				if (spots.length < 4) {
					continue;
				}

				const isHeavy = options.heavyLineEvery > 0 && i % options.heavyLineEvery === 0;
				sheet.line(isClosed ? slimLoop(spots, 0.5) : simplified(spots, 0.5), {
					color: options.lineColor ?? inks.relief,
					width: options.lineWidth * (isHeavy ? 1.8 : 1),
					isClosed,
					isSmooth: true,
				});
			}
		}

		// What each heavy one says, wherever it crosses one of a few upright lines.
		const style = {
			color: inks.relief,
			size: 8.5,
			align: "center",
			face: "plain",
			halo: inks.paper,
		} as const;

		if (options.heavyLineEvery > 0) {
			sheet.ready(style);
			const levels = Array.from(
				{ length: Math.ceil(count / options.heavyLineEvery) },
				(_, i) => 0.12 + ((i * options.heavyLineEvery) / count) * 0.76,
			);
			drawCrossings(sheet, [-0.31, 0.04, 0.37], air, levels, (at, level) =>
				sheet.write(String(pressureOf(level)), at, style),
			);
		}
	}

	// Wind: a shaft from where it blows, a barb for every ten knots.
	const winds = sheet.strewn(98, 52, 160);
	winds.slice(0, Math.round(winds.length * sheet.share("symbols"))).forEach((at) => {
		if (!sheet.hasRoom(at, 9)) {
			return;
		}

		sheet.keep(at, 9);
		const by = 14;
		const [dx, dy] = [
			air(at[0] + by, at[1]) - air(at[0] - by, at[1]),
			air(at[0], at[1] + by) - air(at[0], at[1] - by),
		];
		const l = Math.sqrt(dx * dx + dy * dy) || 1;
		const [ux, uy] = [dy / l, -dx / l];
		sheet.line([at, [at[0] + ux * 19, at[1] + uy * 19]], { color: ink, width: 1.1 });
		const speed = clamp(l * 60, 0.7, 4);

		for (let k = 0; k < speed; k++) {
			const long = Math.min(speed - k, 1);
			const on: TVec = [at[0] + ux * (19 - k * 3.6), at[1] + uy * (19 - k * 3.6)];
			sheet.line([on, [on[0] + (ux * 3 - uy * 7) * long, on[1] + (uy * 3 + ux * 7) * long]], {
				color: ink,
				width: 1.1,
			});
		}

		sheet.area([ringOf(at, 2.6, 16)], inks.paper, { line: { color: ink, width: 1.1 } });
	});
	// Fronts sweep between: cold with teeth, warm with half moons.
	const fronts = Math.round(4 * print);
	const all: TVec[][] = [];

	for (let i = 0; i < fronts; i++) {
		const random = sheet.random(950 + i);
		const start: TVec = [(random() - 0.5) * width * 0.8, (random() - 0.5) * height * 0.7];
		const [turn, bend, long] = [random(), (random() - 0.5) * 0.5, 190 + random() * 160];
		const sway = air(...start) - 0.5;
		const line: TVec[] = [];
		// Each goes round a small circle of its own, and the air's own height pushes at it.
		const [cos, sin] = turnOf(sheet.flow + turn);
		let at: TVec = [
			start[0] + sway * 90 + cos * reach * 90,
			start[1] + sway * 60 + sin * reach * 50,
		];

		for (let k = 0; k <= 24; k++) {
			line.push(at);
			at = out(at, turn + bend * (k / 24), long / 24);
		}

		all.push(line);
		const color = i % 2 === 0 ? inks.field : inks.accent;
		sheet.line(line, { color, width: 3, isRound: true, isSmooth: true });
		const teeth = spacedAlong(line, 22).map(({ at: on, way }): TVec[] => {
			const normal: TVec = [way[1], -way[0]];

			if (i % 2 === 0) {
				return [
					[on[0] - way[0] * 6, on[1] - way[1] * 6],
					[on[0] + normal[0] * 9.5, on[1] + normal[1] * 9.5],
					[on[0] + way[0] * 6, on[1] + way[1] * 6],
				];
			}

			return Array.from({ length: 11 }, (_, k): TVec => {
				const [cos, sin] = turnOf(k / 20);

				return [
					on[0] + way[0] * 6.4 * cos + normal[0] * 6.4 * sin,
					on[1] + way[1] * 6.4 * cos + normal[1] * 6.4 * sin,
				];
			});
		});
		sheet.area(teeth, color, { name: "Front" });
	}

	// Where the air's highest and lowest.
	const { values, columns, rows } = grid;
	const wide = columns + 1;
	const reachOf = 9;
	const names = sheet.share("names");
	const styleOf = (isHigh: boolean, size: number) =>
		({
			color: isHigh ? inks.field : inks.accent,
			align: "center",
			face: "plain",
			halo: inks.paper,
			size,
		}) as const;
	const largest = 40 * Math.min(names, 1);

	if (names > 0) {
		for (const isHigh of [true, false]) {
			for (let step = 1; step <= SIZES_OF_CENTERS; step++) {
				sheet.ready(styleOf(isHigh, (largest * step) / SIZES_OF_CENTERS), isHigh ? "H" : "L");
			}

			sheet.ready(styleOf(isHigh, 10));
		}
	}

	for (let r = 3; r < rows - 3; r++) {
		for (let c = 3; c < columns - 3; c++) {
			const here = values[r * wide + c];
			let [isHigh, isLow] = [true, true];
			let [sum, asked] = [0, 0];

			for (let y = -reachOf; y <= reachOf && (isHigh || isLow); y++) {
				for (let x = -reachOf; x <= reachOf; x++) {
					const other = values[(r + y) * wide + c + x];

					if (r + y < 0 || r + y > rows || c + x < 0 || c + x > columns || (!x && !y)) {
						continue;
					}

					isHigh &&= here > other;
					isLow &&= here < other;
					sum += other;
					asked++;
				}
			}

			const at = grid.at(c, r);

			if (
				(!isHigh && !isLow) ||
				Math.abs(at[0]) > width / 2 - 24 ||
				Math.abs(at[1]) > height / 2 - 34
			) {
				continue;
			}

			// One that's hardly higher than what's round it is small: they grow in and shrink away.
			const step = Math.round(
				clamp((Math.abs(here - sum / asked) - 0.006) * 26, 0, 1) * SIZES_OF_CENTERS,
			);

			if (step === 0 || names === 0) {
				continue;
			}

			const size = (largest * step) / SIZES_OF_CENTERS;
			sheet.write(isHigh ? "H" : "L", at, styleOf(isHigh, size));

			if (step > SIZES_OF_CENTERS / 2) {
				sheet.write(String(pressureOf(here)), [at[0], at[1] + size * 0.65], styleOf(isHigh, 10));
			}
		}
	}
};
