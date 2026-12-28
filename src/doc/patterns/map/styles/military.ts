import { mixColors, withAlpha } from "#/lib/color";
import { type TVec } from "#/lib/math";

import {
	alongLine,
	blobOf,
	chainOf,
	ringOf,
	rounder,
	spacedAlong,
	type TMapSheet,
} from "../mapSheet";
import {
	drawContourNumbers,
	drawGrid,
	drawHouses,
	drawRailways,
	drawRoads,
	drawTops,
	drawTravelers,
} from "../mapSigns";

import { drawTheRest, nameTowns, out } from "./styleParts";

export const drawMilitary = (sheet: TMapSheet) => {
	const { inks } = sheet;
	const amount = sheet.share("overprint");
	sheet.woods(mixColors(inks.paper, inks.green, 0.85));
	sheet.shade("#3a2f1c", "#fff8d8", 0.85);
	const heavy = sheet.contours(inks.relief, { opacity: 0.9 });
	sheet.rivers(inks.water);
	sheet.flood([mixColors(inks.paper, inks.water, 0.42), mixColors(inks.paper, inks.water, 0.55)], {
		color: inks.water,
		width: 1.2,
	});
	drawRailways(sheet, inks.ink);
	drawRoads(sheet, {
		casing: inks.ink,
		fill: mixColors(inks.accent, inks.paper, 0.25),
		minor: inks.ink,
		isMinorDashed: true,
		width: 2.2,
	});
	drawHouses(sheet, inks.ink);
	drawGrid(sheet, { color: inks.ink, apart: 95, width: 0.8, hasNumbers: true });

	const towns = sheet.places().towns;
	const [hostile, friendly] = [inks.accent, mixColors(inks.water, inks.ink, 0.1)];
	const pale = (color: string) => mixColors(color, "#ffffff", 0.55);
	// Ground that's held, combed on the side it looks to.
	const zones = Math.round(3 * amount);
	const [first] = towns;

	for (let i = 0; i < zones; i++) {
		const at = towns[(i * 2) % towns.length]?.at ?? [0, 0];
		const outline = blobOf(at, 74 - i * 12, sheet.random(700 + i), { unevenness: 0.22, sides: 13 });
		sheet.area([outline], withAlpha(hostile, 0.12), {
			name: "Held",
			line: { color: hostile, width: 2 },
		});

		for (const { at: on, way } of spacedAlong([...outline, outline[0]], 9)) {
			sheet.line([on, [on[0] + way[1] * 5, on[1] - way[0] * 5]], { color: hostile, width: 1.3 });
		}

		if (i === 0) {
			sheet.label([at[0], at[1] - 46], ["NO ENTRY"], {
				color: hostile,
				size: 14,
				isCentered: true,
				face: "plain",
				spacing: 0.08,
			});
		}
	}

	// Units: a box for one's own, a diamond for the others, with what they are and how many.
	const units = sheet.strewn(11, 120, 14);
	const lines: TVec[][] = [];
	units.slice(0, Math.round(units.length * amount)).forEach((at, i) => {
		const isHostile = i % 3 === 2;
		const color = isHostile ? hostile : friendly;

		if (!sheet.isDry(at) || !sheet.hasRoom(at, 17, 15)) {
			return;
		}

		sheet.keep(at, 17, 15);
		const [w, h] = [12.5, 8.2];
		const box: TVec[] = isHostile
			? [
					[at[0], at[1] - 12.5],
					[at[0] + 12.5, at[1]],
					[at[0], at[1] + 12.5],
					[at[0] - 12.5, at[1]],
				]
			: [
					[at[0] - w, at[1] - h],
					[at[0] + w, at[1] - h],
					[at[0] + w, at[1] + h],
					[at[0] - w, at[1] + h],
				];

		if (!isHostile && first) {
			// Where it's bound: a broad arrow that bends as it goes.
			const goal = towns[(i * 2) % towns.length]?.at ?? first.at;
			const [dx, dy] = [goal[0] - at[0], goal[1] - at[1]];
			const long = Math.sqrt(dx * dx + dy * dy) || 1;
			const reach = Math.min(long - 40, 150);

			if (reach > 50) {
				const [ux, uy] = [dx / long, dy / long];
				const bend = i % 2 === 0 ? 0.2 : -0.2;
				const spine = Array.from({ length: 13 }, (_, k): TVec => {
					const t = k / 12;
					const by = (0.12 + t * 0.88) * reach + 14;
					const off = 4 * t * (1 - t) * reach * bend;

					return [at[0] + ux * by - uy * off, at[1] + uy * by + ux * off];
				});
				lines.push(spine);
				const side = (way: 1 | -1) =>
					spine.slice(0, -2).map(([x, y], k): TVec => {
						const [nx, ny] = [-(spine[k + 1][1] - y), spine[k + 1][0] - x];
						const l = Math.sqrt(nx * nx + ny * ny) || 1;
						const wide = (4 + k * 0.32) * way;

						return [x + (nx / l) * wide, y + (ny / l) * wide];
					});
				const [tip, neck] = [spine[12], spine[10]];
				const [nx, ny] = [-(tip[1] - neck[1]), tip[0] - neck[0]];
				const l = Math.sqrt(nx * nx + ny * ny) || 1;
				const wing = (way: number): TVec => [
					neck[0] + (nx / l) * 14 * way,
					neck[1] + (ny / l) * 14 * way,
				];
				const ahead: TVec = [tip[0] + (tip[0] - neck[0]) * 0.5, tip[1] + (tip[1] - neck[1]) * 0.5];
				sheet.area(
					[[...side(1), wing(1), ahead, wing(-1), ...side(-1).reverse()]],
					withAlpha(color, 0.3),
					{
						name: "Arrow",
						line: { color, width: 1.6 },
					},
				);
			}
		}

		sheet.pen.lift();
		sheet.area([box], pale(color), { name: "Unit", line: { color: inks.ink, width: 1.3 } });
		const inside = isHostile ? 6.2 : 1;
		const cross = (a: TVec, b: TVec) => sheet.line([a, b], { color: inks.ink, width: 1.1 });

		if (i % 4 === 3) {
			sheet.line(
				ringOf(at, 5, 22).map(([x, y]): TVec => [at[0] + (x - at[0]) * 1.4, y]),
				{ color: inks.ink, width: 1.1, isClosed: true },
			);
		} else {
			const [x, y] = isHostile ? [inside, inside] : [w, h];
			cross([at[0] - x, at[1] - y], [at[0] + x, at[1] + y]);

			if (i % 4 !== 1) {
				cross([at[0] - x, at[1] + y], [at[0] + x, at[1] - y]);
			}
		}

		sheet.write("I".repeat(1 + (i % 3)), [at[0], at[1] - (isHostile ? 17 : 13)], {
			color: inks.ink,
			size: 6.5,
			align: "center",
			face: "plain",
		});
		sheet.label(at, [`${i + 1}-${10 + ((i * 7) % 40)}`], {
			color: inks.ink,
			size: 7.5,
			gap: 17,
			face: "plain",
		});
	});
	// Lines everyone knows by a name.
	["OAK", "ELM", "ASH"].slice(0, Math.round(3 * amount)).forEach((name, i) => {
		const x = (-0.22 + i * 0.27) * sheet.width;
		const line = rounder(
			Array.from(
				{ length: 8 },
				(_, k): TVec => [
					x + Math.floor((sheet.random(740 + i * 9 + k)() - 0.5) * 60),
					(k / 7 - 0.5) * sheet.height * 1.04,
				],
			),
			false,
		);
		sheet.line(line, { color: inks.ink, width: 1.6, dash: 8, gap: 4 });
		sheet.label(alongLine(line, 0.28 + i * 0.2).at, [`LINE ${name}`], {
			color: inks.ink,
			size: 8.5,
			face: "plain",
		});
	});
	drawTops(sheet, inks.ink, { sort: "ring", size: 8 });
	nameTowns(sheet, inks.ink, { isUpper: true, sizes: [8, 9.5, 12], gap: 13 });
	drawContourNumbers(sheet, heavy, inks.relief, inks.paper);
	drawTravelers(sheet, lines, { kind: "arrow", color: friendly, size: 6, each: 1 });
};

export const drawRecon = (sheet: TMapSheet) => {
	const { inks, width, height } = sheet;
	const bright = inks.ink;
	sheet.tint(
		[0.08, 0.22, 0.4, 0.6].map((from, i) => ({
			from,
			color: mixColors(inks.paper, inks.relief, 0.1 + i * 0.09),
		})),
	);
	sheet.woods(withAlpha(inks.green, 0.6));
	sheet.shade("#000000", inks.relief, 1);
	const heavy = sheet.contours(mixColors(inks.relief, bright, 0.35), { opacity: 0.85 });
	sheet.rivers(inks.water, 0.7);
	sheet.flood([mixColors(inks.paper, inks.water, 0.16)], { color: bright, width: 1.5 });
	drawGrid(sheet, { color: inks.relief, apart: 60, width: 0.8, sort: "crosses" });
	drawTheRest(sheet, {});
	const print = sheet.share("overprint");
	// A sweep that turns once as the map flows, and what it has found.
	const middle: TVec = [width * 0.06, height * 0.04];
	const reach = Math.min(width, height) * 0.46;

	if (print > 0) {
		const at = sheet.flow + 0.09;

		for (const [by, wide] of [
			[0, 0.16],
			[0, 0.1],
			[0, 0.05],
		]) {
			sheet.area(
				[
					[
						middle,
						...Array.from({ length: 13 }, (_, k) =>
							out(middle, at - by - (wide * (12 - k)) / 12, reach),
						),
					],
				],
				withAlpha(bright, 0.1),
				{ name: "Sweep" },
			);
		}

		sheet.line([middle, out(middle, at, reach)], { color: bright, width: 1.8 });

		for (const ring of [1, 0.66, 0.33]) {
			sheet.line(ringOf(middle, reach * ring, 90), {
				color: withAlpha(bright, 0.45),
				width: 0.9,
				isClosed: true,
				dash: 3,
				gap: 4,
			});
		}
	}

	const targets = sheet.strewn(70, 115, 16);
	const marked = Math.round(16 * sheet.share("symbols"));
	targets.slice(0, marked).forEach((at, i) => {
		if (!sheet.hasRoom(at, 14)) {
			return;
		}

		sheet.keep(at, 14);
		const color = i % 4 === 1 ? inks.accent : bright;
		const r = 11;

		for (const [x, y] of [
			[-1, -1],
			[1, -1],
			[1, 1],
			[-1, 1],
		]) {
			sheet.line(
				[
					[at[0] + x * r, at[1] + y * (r - 5)],
					[at[0] + x * r, at[1] + y * r],
					[at[0] + x * (r - 5), at[1] + y * r],
				],
				{ color, width: 1.5 },
			);
		}

		sheet.dots([at], color, 3.4);
		const random = sheet.random(970 + i);
		sheet.label(
			at,
			[
				`T-${String(i + 1).padStart(2, "0")}`,
				`61.${1000 + Math.floor(random() * 8999)}N`,
				`ALT ${sheet.metersAt(at)}`,
			],
			{ color, size: 7.2, gap: 15, halo: inks.paper },
		);
	});
	const course = chainOf(targets, 9).map(([x, y]): TVec => [x + 26, y + 30]);

	if (print > 0 && course.length > 2) {
		sheet.line(course, { color: inks.accent, width: 1.4, dash: 3, gap: 3 });
		course.forEach((at, i) => {
			sheet.area(
				[[out(at, 0, 5), out(at, 0.25, 5), out(at, 0.5, 5), out(at, 0.75, 5)]],
				inks.paper,
				{ line: { color: inks.accent, width: 1.4 } },
			);
			sheet.label(at, [`W${i + 1}`], { color: inks.accent, size: 7.2, gap: 8 });
		});
		const inset = 14 + (sheet.own.hasFrame ? 40 : 0);
		const [x, y] = [width / 2 - inset, height / 2 - inset];

		for (const [a, b] of [
			[-1, -1],
			[1, -1],
			[1, 1],
			[-1, 1],
		]) {
			sheet.line(
				[
					[a * x, b * (y - 18)],
					[a * x, b * y],
					[a * (x - 18), b * y],
				],
				{ color: bright, width: 2 },
			);
		}

		[
			"SECTOR 12-C",
			`ALT ${1000 + sheet.metersAt([0, 0])} M`,
			`SCAN ${String(Math.round(sheet.flow * 100)).padStart(2, "0")}%`,
		].forEach((words, i) => {
			sheet.write(words, [-x + 10, -y + 14 + i * 11], {
				color: bright,
				size: 8,
				halo: inks.paper,
				isLive: i === 2,
			});
		});
		drawTravelers(sheet, [course], {
			kind: "plane",
			color: inks.accent,
			size: 13,
			each: 1,
			line: inks.paper,
		});
	}

	drawTops(sheet, bright, { sort: "dot", size: 7, most: 14 });
	drawContourNumbers(sheet, heavy.slice(0, 5), bright, inks.paper);
};
