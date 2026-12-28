import { noiseField, simplified } from "#/doc/patterns/shared/parts";
import { mixColors, withAlpha } from "#/lib/color";
import { type TVec } from "#/lib/math";

import { alongLine, chainOf, ringOf, spacedAlong, type TMapSheet } from "../mapSheet";
import {
	drawContourNumbers,
	drawGrid,
	drawHouses,
	drawRailways,
	drawRoads,
	drawTops,
	drawTravelers,
	drawTrees,
	topsOn,
} from "../mapSigns";

import { nameTowns, out, trailsOver } from "./styleParts";

export const drawHiking = (sheet: TMapSheet) => {
	const { inks } = sheet;
	const sea = mixColors(inks.paper, inks.water, 0.4);
	sheet.tint(
		[0.3, 0.45, 0.6, 0.75].map((from, i) => ({
			from,
			color: mixColors(inks.paper, inks.relief, 0.06 + i * 0.07),
		})),
	);
	sheet.woods(mixColors(inks.paper, inks.green, 0.75));
	sheet.shade("#4a2f1c", "#ffffff", 0.9);
	const heavy = sheet.contours(inks.relief, { opacity: 0.85 });
	sheet.rivers(inks.water);
	sheet.flood([sea, mixColors(inks.paper, inks.water, 0.52)], { color: inks.water, width: 1.2 });
	drawGrid(sheet, { color: inks.water, width: 0.6 });
	drawRailways(sheet, inks.ink);
	drawRoads(sheet, {
		casing: mixColors(inks.accent, inks.ink, 0.45),
		fill: mixColors(inks.accent, "#ffc85a", 0.62),
		minor: inks.ink,
		isMinorDashed: true,
		width: 2.8,
	});
	drawHouses(sheet, inks.ink);

	const many = Math.round(6 * sheet.share("overprint"));
	const trails = trailsOver(sheet, 6);
	trails.slice(0, many).forEach((trail, i) => {
		const line = simplified(trail, 0.8);
		sheet.line(line, { color: withAlpha(inks.paper, 0.8), width: 4.4, isRound: true });
		sheet.line(line, { color: inks.accent, width: 2.3, dash: 3.4, gap: 1.6 });

		for (const share of [0.24, 0.7]) {
			const { at } = alongLine(line, share);
			sheet.pen.lift();
			sheet.area([ringOf(at, 6.2, 26)], inks.accent, { line: { color: inks.paper, width: 1 } });
			sheet.write(String(i + 1), at, {
				color: inks.paper,
				size: 8,
				align: "center",
				face: "plain",
			});
			sheet.keep(at, 7);
		}
	});
	drawSigns(sheet, inks.ink, inks.paper);
	drawTops(sheet, mixColors(inks.relief, inks.ink, 0.6));
	nameTowns(sheet, inks.ink, { gap: 12 });
	drawContourNumbers(sheet, heavy, inks.relief, inks.paper);
	drawTravelers(sheet, trails.slice(0, many), {
		kind: "dot",
		color: inks.ink,
		size: 3.6,
		each: 1,
		line: inks.paper,
	});
};

/** Small signs for walkers: tents, views, springs and caves, each in a square of its own. */
const drawSigns = (sheet: TMapSheet, ink: string, paper: string) => {
	const all = sheet.strewn(9, 120, 18);
	all.slice(0, Math.ceil(all.length * sheet.share("symbols") * 0.8)).forEach((at, i) => {
		if (!sheet.isDry(at) || !sheet.hasRoom(at, 9)) {
			return;
		}

		sheet.keep(at, 9);
		sheet.pen.lift();
		const box = (r: number): TVec[] => [
			[at[0] - r, at[1] - r],
			[at[0] + r, at[1] - r],
			[at[0] + r, at[1] + r],
			[at[0] - r, at[1] + r],
		];
		sheet.area([box(7)], ink, { name: "Sign", line: { color: paper, width: 1 } });
		const line = (spots: TVec[]) =>
			sheet.line(
				spots.map(([x, y]): TVec => [at[0] + x, at[1] + y]),
				{ color: paper, width: 1.3, isRound: true },
			);

		switch (i % 4) {
			case 0:
				line([
					[-4.4, 3.6],
					[0, -4],
					[4.4, 3.6],
				]);
				line([
					[-1.4, 3.6],
					[0, 0.6],
					[1.4, 3.6],
				]);
				break;
			case 1:
				for (const share of [-0.18, -0.06, 0.06, 0.18]) {
					line([out([0, 3], share, 3), out([0, 3], share, 7.5)]);
				}

				break;
			case 2:
				line([
					[0, -4],
					[2.6, 0.6],
					[1.6, 3.4],
					[-1.6, 3.4],
					[-2.6, 0.6],
					[0, -4],
				]);
				break;
			default:
				line([
					[-4, 3.6],
					[-4, -0.6],
					[0, -3.8],
					[4, -0.6],
					[4, 3.6],
				]);
		}
	});
};

export const drawOrienteering = (sheet: TMapSheet) => {
	const { inks } = sheet;
	const { woodAt } = sheet.places();
	const amount = sheet.share("woods");
	const open = noiseField(sheet.options.seed + 81, 150, 0.6);
	const fields = sheet.gridOf(
		(x, y) => (sheet.isDry([x, y]) ? open(x, y) - Math.max(woodAt(x, y), 0) * 0.2 : 0),
		8,
	);
	sheet.fillWhere(fields, 0.53, mixColors(inks.paper, inks.field, 0.55), "Open");
	sheet.fillWhere(fields, 0.63, inks.field, "Open");

	if (amount > 0) {
		const wood = sheet.gridOf((x, y) => (sheet.isDry([x, y]) ? woodAt(x, y) : -1), 7);
		[0.3, 0.55, 0.85].forEach((level, i) => {
			sheet.fillWhere(
				wood,
				level + (0.75 - amount) * 0.7,
				mixColors(inks.paper, inks.green, 0.35 + i * 0.32),
				"Thicket",
			);
		});
	}

	sheet.shade(inks.ink, "#ffffff", 0.6);
	const heavy = sheet.contours(inks.relief);
	sheet.rivers(inks.water, 0.8);
	sheet.flood([mixColors(inks.paper, inks.water, 0.5), inks.water], {
		color: inks.ink,
		width: 1.4,
	});
	drawGrid(sheet, { color: inks.water, apart: 150, width: 0.8 });
	drawRailways(sheet, inks.ink);
	drawRoads(sheet, {
		casing: inks.ink,
		fill: mixColors(inks.relief, inks.paper, 0.4),
		minor: inks.ink,
		isMinorDashed: true,
		width: 2,
	});
	drawHouses(sheet, inks.ink, 18);

	// Boulders, knolls, pits, crags and marshes: the things a runner reads.
	const amountOfSigns = sheet.share("symbols");
	const signs = sheet.strewn(30, 26, 420);
	const [boulders, pits, crosses]: TVec[][] = [[], [], []];
	signs.slice(0, Math.round(signs.length * amountOfSigns)).forEach((at, i) => {
		if (!sheet.isDry(at)) {
			return;
		}

		const slope = sheet.slopeAt(...at);
		const steep = Math.sqrt(slope[0] ** 2 + slope[1] ** 2);

		if (steep > 0.75) {
			// A crag, with teeth on its low side.
			const [ux, uy] = [-slope[1] / steep, slope[0] / steep];
			const line = [-9, -4, 4, 9].map(
				(by, k): TVec => [
					at[0] + ux * by - uy * (k === 0 || k === 3 ? 0 : -1.6),
					at[1] + uy * by + ux * (k === 0 || k === 3 ? 0 : -1.6),
				],
			);
			sheet.line(line, { color: inks.ink, width: 1.7, isRound: true });

			for (const by of [-6, -2, 2, 6]) {
				sheet.line(
					[
						[at[0] + ux * by, at[1] + uy * by],
						[
							at[0] + ux * by - (slope[0] / steep) * 4.4,
							at[1] + uy * by - (slope[1] / steep) * 4.4,
						],
					],
					{ color: inks.ink, width: 1 },
				);
			}
		} else if (i % 5 === 0) {
			crosses.push(at);
		} else if (i % 5 === 1) {
			pits.push(at);
		} else if (i % 5 === 2 && sheet.land.heightAt(...at) < sheet.sea + 0.16) {
			for (const [by, half] of [
				[-3.4, 5],
				[0, 8],
				[3.4, 5],
			]) {
				sheet.line(
					[
						[at[0] - half, at[1] + by],
						[at[0] + half, at[1] + by],
					],
					{ color: inks.water, width: 1.1 },
				);
			}
		} else {
			boulders.push(at);
		}
	});
	sheet.dots(boulders, inks.ink, 3.2);

	for (const [x, y] of pits) {
		sheet.line(
			[
				[x - 3, y - 3],
				[x, y + 2.6],
				[x + 3, y - 3],
			],
			{ color: inks.relief, width: 1.4 },
		);
	}

	for (const [x, y] of crosses) {
		for (const way of [1, -1]) {
			sheet.line(
				[
					[x - 2.6, y - 2.6 * way],
					[x + 2.6, y + 2.6 * way],
				],
				{ color: mixColors(inks.green, inks.ink, 0.25), width: 1.2 },
			);
		}
	}

	// The course: from the triangle, by every control in turn, to the double ring.
	const controls = sheet
		.strewn(31, 120, 26)
		.filter(
			(at) =>
				sheet.isDry(at) &&
				Math.abs(at[0]) < sheet.width / 2 - 30 &&
				Math.abs(at[1]) < sheet.height / 2 - 30,
		);
	const run = chainOf(controls, Math.round(14 * sheet.share("overprint")), 330);
	const pen = { color: inks.accent, width: 2 };
	run.forEach((at, i) => {
		sheet.keep(at, 13);

		if (i === 0) {
			sheet.line([out(at, 0, 13), out(at, 1 / 3, 13), out(at, 2 / 3, 13)], {
				...pen,
				isClosed: true,
			});

			return;
		}

		const last = run[i - 1];
		const long = Math.sqrt((at[0] - last[0]) ** 2 + (at[1] - last[1]) ** 2);
		const [ux, uy] = [(at[0] - last[0]) / long, (at[1] - last[1]) / long];

		if (long > 30) {
			sheet.line(
				[
					[last[0] + ux * 13, last[1] + uy * 13],
					[at[0] - ux * 13, at[1] - uy * 13],
				],
				pen,
			);
		}

		sheet.line(ringOf(at, 11, 40), { ...pen, isClosed: true });

		if (i === run.length - 1) {
			sheet.line(ringOf(at, 7, 34), { ...pen, isClosed: true });
		}
	});
	run.slice(1, -1).forEach((at, i) => {
		sheet.label(at, [String(i + 1)], { color: inks.accent, size: 14, gap: 15, face: "plain" });
	});
	drawContourNumbers(sheet, sheet.share("names") > 0.9 ? heavy : [], inks.relief, inks.paper);
	nameTowns(sheet, inks.ink, { sizes: [8, 9, 11], gap: 10 });
	drawTravelers(sheet, run.length > 1 ? [run, run, run] : [], {
		kind: "dot",
		color: inks.accent,
		size: 4.4,
		each: 1,
		line: inks.paper,
	});
};

export const drawSki = (sheet: TMapSheet) => {
	const { inks } = sheet;
	sheet.tint(
		[0.12, 0.3, 0.5].map((from, i) => ({
			from,
			color: mixColors(
				inks.paper,
				i === 2 ? "#ffffff" : inks.relief,
				i === 2 ? 0.8 : 0.1 - i * 0.05,
			),
		})),
	);
	sheet.shade(inks.relief, "#ffffff", 1.35, 8);
	sheet.contours(inks.relief, { opacity: 0.55 });
	sheet.rivers(mixColors(inks.paper, inks.water, 0.55));
	sheet.flood([mixColors(inks.paper, inks.water, 0.35), mixColors(inks.paper, inks.water, 0.5)]);
	drawGrid(sheet, { color: inks.relief, apart: 130, width: 0.6 });
	drawRailways(sheet, inks.ink);
	drawRoads(sheet, { casing: inks.ink, fill: "#ffffff", minor: inks.ink, width: 2.2 });
	drawTrees(sheet, mixColors(inks.green, inks.ink, 0.15), 4.4, 10.5);
	drawHouses(sheet, mixColors(inks.accent, inks.ink, 0.25), 24);

	// Runs down from the tops, graded by color and by sign, and the lifts back up.
	const tops = topsOn(sheet, 12);
	const towns = sheet.places().towns;
	const { wayTo } = sheet.places();
	const many = Math.round(12 * sheet.share("overprint"));
	const runs: TVec[][] = [];
	const grades = [inks.water, inks.accent, inks.ink, mixColors(inks.green, "#0a8f4c", 0.6)];
	const lifts: TVec[][] = [];
	tops.slice(0, 12).forEach((top, i) => {
		const near = [...towns].sort(
			(a, b) =>
				(a.at[0] - top[0]) ** 2 +
				(a.at[1] - top[1]) ** 2 -
				((b.at[0] - top[0]) ** 2 + (b.at[1] - top[1]) ** 2),
		);
		const goal = near[i % 2]?.at ?? near[0]?.at;

		if (!goal || i >= many) {
			return;
		}

		const way = wayTo(top, goal, 14 + (i % 3) * 30);
		const sway = noiseField(sheet.options.seed + 90 + i, 40, 0.3);
		const run = simplified(
			way.map(([x, y], k): TVec => {
				const by = Math.min(k, way.length - 1 - k, 8) / 8;

				return [x + (sway(x, y) - 0.5) * 26 * by, y + (sway(y, x) - 0.5) * 26 * by];
			}),
			0.9,
		);
		runs.push(run);
		const color = grades[i % 4];
		sheet.line(run, { color: withAlpha("#ffffff", 0.9), width: 6, isRound: true, isSmooth: true });
		sheet.line(run, { color, width: 3.4, isRound: true, isSmooth: true });

		if (i % 2 === 0) {
			lifts.push([goal, top]);
		}

		const { at } = alongLine(run, 0.42);
		sheet.pen.lift();
		sheet.area([ringOf(at, 7, 26)], color, { line: { color: "#ffffff", width: 1.2 } });
		sheet.write(String(i + 1), at, { color: "#ffffff", size: 8.5, align: "center", face: "plain" });
		sheet.keep(at, 8);
	});
	sheet.pen.lift();

	for (const lift of lifts) {
		sheet.line(lift, { color: inks.ink, width: 1.6 });

		for (const { at, way } of spacedAlong(lift, 17)) {
			sheet.line(
				[
					[at[0] - way[1] * 3, at[1] + way[0] * 3],
					[at[0] + way[1] * 3, at[1] - way[0] * 3],
				],
				{ color: inks.ink, width: 1.4 },
			);
		}

		for (const at of lift) {
			sheet.area([ringOf(at, 4.4, 20)], "#ffffff", { line: { color: inks.ink, width: 1.8 } });
			sheet.keep(at, 6);
		}

		sheet.label(lift[1], [`${sheet.metersAt(lift[1])} m`], {
			color: inks.ink,
			size: 9.5,
			face: "plain",
		});
	}

	drawTops(sheet, inks.ink, { size: 8, most: 14 });
	nameTowns(sheet, inks.ink, { sizes: [10, 13, 18], gap: 13, face: "plain" });
	drawTravelers(sheet, lifts, {
		kind: "train",
		color: inks.accent,
		size: 4.4,
		each: 2,
		line: "#ffffff",
	});
	drawTravelers(sheet, runs, { kind: "dot", color: inks.ink, size: 2.8, each: 1, line: "#ffffff" });
};
