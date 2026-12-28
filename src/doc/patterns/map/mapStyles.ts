import { type TMapStyle } from "#/doc/patterns/map/mapSchema";
import { mixColors, withAlpha } from "#/lib/color";
import { clamp, lerp, mod, type TVec } from "#/lib/math";

import { turnOf } from "../coral/coralGrowth";
import { contourLines } from "../shared/marks";
import { noiseField, rampOf, simplified } from "../shared/parts";

import { drawFlight } from "./mapFlight";
import {
	alongLine,
	blobOf,
	chainOf,
	type IMapLook,
	ringOf,
	rounder,
	slimLoop,
	spacedAlong,
	type TMapSheet,
} from "./mapSheet";
import {
	drawCompassRose,
	drawCompassStar,
	drawContourNumbers,
	drawCrossings,
	drawGrid,
	drawHouses,
	drawRailways,
	drawRoads,
	drawTops,
	drawTravelers,
	drawTrees,
	topsOn,
} from "./mapSigns";

/** The trades: what each draws its map with, and what it prints on top. */

export interface IMapStyle {
	name: string;
	/** Its own inks: paper, relief, water, green, accent, ink, and a second land color. */
	colorSets: { name: string; colors: string[] }[];
	/** How many contour lines, how wide, and how often a heavy one. */
	count: number;
	lineWidth: number;
	heavyLineEvery: number;
	hasLines?: boolean;
	climb?: number;
	look: IMapLook;
	draw: (sheet: TMapSheet) => void;
}

const NONE: IMapLook["shares"] = {
	shading: 0,
	heightColors: 0,
	woods: 0,
	rivers: 0,
	towns: 0,
	roads: 0,
	railways: 0,
	symbols: 0,
	overprint: 0,
	names: 0,
	grid: 0,
	travelers: 0,
};
const lookOf = (
	land: IMapLook["land"],
	face: IMapLook["face"],
	shares: Partial<IMapLook["shares"]>,
): IMapLook => ({ land, face, shares: { ...NONE, ...shares } });

const out = ([x, y]: TVec, share: number, by: number): TVec => {
	const [cos, sin] = turnOf(share);

	return [x + sin * by, y - cos * by];
};

/** Names of the towns, larger for larger ones. */
const nameTowns = (
	sheet: TMapSheet,
	color: string,
	{
		sizes = [9, 11.5, 16],
		gap = 9,
		isUpper = false,
		halo = sheet.inks.paper,
		face,
	}: {
		sizes?: [number, number, number];
		gap?: number;
		isUpper?: boolean;
		halo?: string;
		face?: IMapLook["face"];
	} = {},
) => {
	for (const { at, name, rank } of sheet.towns()) {
		sheet.label(at, [isUpper ? name.toUpperCase() : name], {
			color,
			size: sizes[rank],
			gap: gap + rank * 4,
			// Out past the last of its houses.
			steps: 5,
			halo,
			face,
		});
	}
};

/** What nothing has drawn but every style can be asked for. */
const drawTheRest = (
	sheet: TMapSheet,
	drawn: { roads?: boolean; railways?: boolean; towns?: boolean; trees?: boolean },
) => {
	const { inks } = sheet;

	if (!drawn.railways) {
		drawRailways(sheet, inks.ink, { width: 1.1 });
	}

	if (!drawn.roads) {
		drawRoads(sheet, { casing: inks.ink, fill: inks.paper, minor: inks.ink, width: 1.8 });
	}

	if (!drawn.towns) {
		const towns = sheet.towns();
		sheet.dots(
			towns.map(({ at }) => at),
			inks.ink,
			5,
		);

		for (const { at } of towns) {
			sheet.keep(at, 4);
		}

		nameTowns(sheet, inks.ink, { sizes: [8.5, 10, 13], gap: 6 });
	}
};

/** A way over the land between far places, for a trail, a course or a run. */
const trailsOver = (sheet: TMapSheet, count: number, isDry = true) => {
	const towns = sheet.places().towns;
	const tops = topsOn(sheet, 12);
	const trails = Array.from({ length: count }, (_, i): TVec[] => {
		const from = towns[i % Math.max(towns.length, 1)]?.at ?? [0, 0];
		const to = tops[(i * 2) % Math.max(tops.length, 1)] ?? [100, 0];
		const last = towns[(i * 3 + 2) % Math.max(towns.length, 1)]?.at ?? [-100, 60];
		const { wayTo } = sheet.places();

		return [...wayTo(from, to, 60), ...wayTo(to, last, 60).slice(1)];
	});

	// What the water has come over is left out: the longest dry part is the trail.
	return isDry
		? trails
				.map((trail) =>
					sheet.dryRuns(trail).reduce((most, run) => (run.length > most.length ? run : most), []),
				)
				.filter((trail) => trail.length > 3)
		: trails;
};

const drawHiking = (sheet: TMapSheet) => {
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

const drawMilitary = (sheet: TMapSheet) => {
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

const drawSea = (sheet: TMapSheet) => {
	const { inks, width, height } = sheet;
	const shallow = mixColors(inks.water, "#ffffff", inks.isDark ? 0.06 : 0.42);
	sheet.tint(
		[0.18, 0.36, 0.56].map((from, i) => ({
			from,
			color: mixColors(inks.paper, inks.relief, 0.1 + i * 0.09),
		})),
	);
	sheet.woods(withAlpha(inks.green, 0.6));
	sheet.shade("#4a3a1c", "#ffffff", 0.7);
	sheet.contours(inks.relief, { opacity: 0.8 });
	sheet.rivers(mixColors(inks.water, inks.ink, 0.25));
	sheet.flood(
		[
			shallow,
			mixColors(shallow, inks.water, 0.5),
			inks.water,
			mixColors(inks.water, inks.ink, 0.07),
		],
		{ color: inks.ink, width: 1.5 },
	);
	sheet.contours(mixColors(inks.water, inks.ink, 0.35), { sea: true, opacity: 0.6 });
	drawGrid(sheet, { color: inks.ink, apart: 190, width: 0.6 });
	drawTheRest(sheet, {});

	// By the water at rest, so the rose and the lanes stand still when the tide comes in.
	const low = Math.min(sheet.sea, 0) - 0.03;
	const wet = ([x, y]: TVec) => sheet.land.heightAt(x, y) < low;
	const amount = sheet.share("overprint");
	const rose = sheet
		.strewn(20, 100, 60)
		.filter(
			([x, y]) =>
				[0, 0.25, 0.5, 0.75].every((share) => wet(out([x, y], share, 40))) &&
				Math.abs(x) < width / 2 - 90 &&
				Math.abs(y) < height / 2 - 90,
		);
	rose.slice(0, Math.round(2 * amount)).forEach((at, i) => {
		if (i === 0 || sheet.hasRoom(at, 70)) {
			drawCompassRose(sheet, at, i === 0 ? 66 : 48, inks.accent);
		}
	});
	// Lanes for ships, and lights with how far they're seen.
	const isOpen = (a: TVec, b: TVec) =>
		[0.1, 0.3, 0.5, 0.7, 0.9].every((t) => wet([lerp(a[0], b[0], t), lerp(a[1], b[1], t)]));
	const buoys = sheet.strewn(21, 150, 40).filter(wet);
	const lanes: TVec[][] = [];

	for (let left = buoys; left.length > 2 && lanes.length < 4; ) {
		const lane = chainOf(left, 5).filter((at, k, all) => k === 0 || isOpen(all[k - 1], at));
		left = left.filter((at) => !lane.includes(at));

		if (lane.length > 2 && lane.every((at, k) => k === 0 || isOpen(lane[k - 1], at))) {
			lanes.push(lane);
		}
	}

	lanes.slice(0, Math.ceil(lanes.length * amount)).forEach((lane, i) => {
		sheet.line(lane, { color: inks.accent, width: 1.3, dash: 7, gap: 4 });
		const { at, way } = alongLine(lane, 0.3);
		const course = mod(Math.round((Math.atan2(way[0], -way[1]) * 180) / Math.PI), 360);
		sheet.label(at, [`${String(course).padStart(3, "0")}°`], {
			color: inks.accent,
			size: 8,
			halo: inks.water,
			face: "typewriter",
		});
		sheet.keep(lane[0], 5);

		if (i % 2 === 0) {
			sheet.area([ringOf(lane[0], 4.4, 22)], inks.paper, {
				line: { color: inks.accent, width: 1.4 },
			});
		}
	});
	// Where the shore is at rest, so they stand still while the tide goes in and out round them.
	const lights: TVec[] = [];

	for (const { spots } of contourLines(sheet.land.grid, 0.015)) {
		for (const { at } of spacedAlong(spots, 170)) {
			if (lights.length < 12 && sheet.hasRoom(at, 12)) {
				lights.push(at);
			}
		}
	}

	lights.slice(0, Math.ceil(lights.length * sheet.share("symbols"))).forEach((at, i) => {
		sheet.keep(at, 5);
		sheet.pen.lift();
		sheet.area([[at, out(at, 0.33, 15), out(at, 0.39, 15)]], inks.accent, { name: "Light" });
		sheet.dots([at], inks.ink, 4.4);
		sheet.dots([at], inks.accent, 1.8);
		sheet.label(at, [`Fl ${2 + (i % 3)} ${5 + i * 2}s ${12 + i * 3}m`], {
			color: inks.ink,
			size: 7.5,
			gap: 9,
			face: "italic",
			halo: null,
		});
	});
	// How deep it is, all over the water.
	const depths = sheet.strewn(22, 25, Math.min(Math.round((width * height) / 900), 900));
	const depthStyle = {
		color: mixColors(inks.water, inks.ink, 0.62),
		size: 7.6,
		align: "center",
		face: "italic",
	} as const;
	sheet.ready(depthStyle);

	for (const at of depths.slice(0, Math.round(depths.length * sheet.share("symbols")))) {
		const deep = sheet.sea - sheet.land.heightAt(at[0], at[1]);

		if (deep > 0.012 && sheet.hasRoom(at, 8, 6)) {
			sheet.keep(at, 8, 6);
			sheet.write(String(Math.max(Math.round(deep * 190), 1)), at, depthStyle);
		}
	}

	drawTops(sheet, inks.ink, { sort: "dot", most: 12 });
	drawTravelers(sheet, lanes, {
		kind: "ship",
		color: inks.ink,
		size: 9,
		each: 0.8,
		line: inks.paper,
	});
};

const drawOrienteering = (sheet: TMapSheet) => {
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

const drawAtlas = (sheet: TMapSheet) => {
	const { inks } = sheet;
	sheet.tint(
		[0.35, 0.6].map((from, i) => ({
			from,
			color: mixColors(inks.paper, inks.relief, 0.08 + i * 0.1),
		})),
	);
	sheet.woods(mixColors(inks.paper, inks.green, 0.8));
	sheet.shade(mixColors(inks.relief, "#000000", 0.5), "#ffffff", 0.75);
	sheet.contours(inks.relief, { opacity: 0.5 });
	sheet.rivers(inks.water, 1.4);
	sheet.flood([mixColors(inks.paper, inks.water, 0.62), mixColors(inks.paper, inks.water, 0.78)], {
		color: inks.water,
		width: 1.4,
	});
	drawGrid(sheet, { color: inks.water, apart: 160, width: 0.8, hasNumbers: true });
	drawRailways(sheet, mixColors(inks.ink, inks.paper, 0.25), { light: inks.paper, width: 1.2 });
	const built = sheet
		.towns()
		.map(({ at, rank }, i) =>
			blobOf(at, [5, 13, 25][rank], sheet.random(800 + i), { unevenness: 0.38 }),
		);
	sheet.area(built, mixColors(inks.paper, inks.accent, 0.3), {
		name: "Built up",
		line: { color: mixColors(inks.paper, inks.accent, 0.5), width: 0.8 },
	});
	const roads = drawRoads(sheet, {
		casing: mixColors(inks.accent, inks.ink, 0.35),
		fill: inks.accent,
		minor: mixColors(inks.field, inks.ink, 0.45),
		minorFill: inks.field,
		width: 4.2,
	});

	for (const { spots, isMain } of roads) {
		if (isMain) {
			sheet.line(spots, { color: mixColors(inks.accent, "#ffffff", 0.75), width: 0.9 });
		}
	}

	const towns = sheet.towns();
	sheet.pen.lift();
	sheet.area(
		towns.map(({ at, rank }) => ringOf(at, [3, 4, 5.4][rank], 22)),
		"#ffffff",
		{ name: "Towns", line: { color: inks.ink, width: 1.3 } },
	);

	for (const { at, rank } of towns) {
		sheet.keep(at, 5 + rank * 2);
	}

	nameTowns(sheet, inks.ink, { sizes: [9.5, 13, 21], gap: 7, face: "plain" });
	roads
		.filter(({ spots }) => spots.length > 5)
		.slice(0, Math.round(26 * sheet.share("symbols")))
		.forEach(({ spots, isMain }, i) => {
			const { at } = alongLine(spots, 0.45);

			if (sheet.hasRoom(at, 12, 8)) {
				const color =
					i % 4 === 0
						? mixColors(inks.green, "#04331f", 0.6)
						: isMain
							? mixColors(inks.water, "#0b2c66", 0.6)
							: inks.ink;
				const box = isMain || i % 4 === 0 ? color : inks.field;
				sheet.label(at, [i % 4 === 0 ? `E${4 + i * 3}` : String(6 + ((i * 13) % 90))], {
					color: isMain || i % 4 === 0 ? "#ffffff" : inks.ink,
					box,
					size: 8.5,
					isCentered: true,
					face: "plain",
				});
			}
		});
	const trips = trailsOver(sheet, 3).slice(0, Math.round(3 * sheet.share("overprint")));

	for (const trip of trips) {
		sheet.line(trip, { color: withAlpha(inks.water, 0.45), width: 7, isRound: true });
	}

	drawTops(sheet, mixColors(inks.relief, inks.ink, 0.5), { size: 7.5 });
	drawTravelers(
		sheet,
		roads.filter(({ isMain }) => isMain).map(({ spots }) => spots),
		{ kind: "train", color: inks.ink, size: 5, each: 1.4, line: "#ffffff" },
	);
};

const ERAS = ["Qa", "Tv", "Tk", "Kg", "Km", "Jm", "Jr", "Ps", "Pv", "Cs", "Dv", "Og"];

const drawGeology = (sheet: TMapSheet) => {
	const { inks } = sheet;
	const units = [inks.paper, ...inks.all.slice(0, -1)];
	const ink = inks.all[inks.all.length - 1];
	// Beds that lie tilted, so where each shows goes by the height and by how far along it is.
	const random = sheet.random(850);
	const [cos, sin] = turnOf(random());
	const bend = noiseField(sheet.options.seed + 85, 330, 0.3);
	const amount = Math.max(sheet.share("heightColors"), 0.02);
	const beds = Math.round(5 + units.length * 1.6);
	const tilt = (x: number, y: number) => {
		const isPast = x * -sin + y * cos + (bend(x, y) - 0.5) * 60 > 0.06 * sheet.height;

		return (
			sheet.land.heightAt(x, y) * 0.62 +
			((x * cos + y * sin) / sheet.width) * 0.5 +
			(bend(x, y) - 0.5) * 0.55 +
			(isPast && sheet.share("overprint") > 0.2 ? 0.17 : 0)
		);
	};
	const grid = sheet.gridOf(tilt, 5.5);
	// The beds rise through the land by a whole round of their colors a loop.
	const risen = sheet.flow * sheet.own.climb * units.length;
	const [whole, part] = [Math.floor(risen), risen - Math.floor(risen)];
	const bedAt = (high: number) => Math.floor(((high + 0.42) / 1.35) * beds - part) - whole;

	for (let i = -3; i < beds; i++) {
		const level = -0.42 + ((i + part) / beds) * 1.35;
		const color = mixColors(
			inks.paper,
			units[mod(i - whole + 1, units.length)],
			Math.min(amount, 1),
		);
		sheet.fillWhere(grid, level, color, "Bed");
		sheet.line([], { color: ink, width: 0.9 });

		for (const { spots, isClosed } of contourLines(grid, level)) {
			if (spots.length > 5) {
				sheet.line(isClosed ? slimLoop(spots, 0.6) : simplified(spots, 0.6), {
					color: ink,
					width: 0.9,
					isClosed,
					isSmooth: true,
				});
			}
		}
	}

	sheet.woods(withAlpha(inks.paper, 0.3));
	sheet.shade("#1a1020", "#ffffff", 0.75);
	sheet.contours(ink, { opacity: 0.4 });
	sheet.rivers(mixColors("#2f7fc4", ink, 0.15));
	sheet.flood([mixColors(inks.paper, "#6db4e0", 0.6)], { color: ink, width: 1.1 });
	drawGrid(sheet, { color: ink, apart: 160, width: 0.6 });
	drawTheRest(sheet, {});

	// Faults cut across everything, with a tooth on the side that went down.
	for (let i = 0; i < Math.round(2 * sheet.share("overprint")); i++) {
		const off = i === 0 ? 0 : sheet.height * 0.36;
		const fault = Array.from({ length: 60 }, (_, k): TVec => {
			const by = (k / 59 - 0.5) * (sheet.width + sheet.height) * 1.1;
			const at: TVec = [by * cos - off * sin, by * sin + off * cos];
			const wave = (bend(at[0] + i * 400, at[1]) - 0.5) * 60;

			return [at[0] - sin * wave, at[1] + cos * wave];
		});
		sheet.line(fault, {
			color: ink,
			width: i === 0 ? 3.2 : 2,
			isRound: true,
			...(i > 0 && { dash: 6, gap: 3 }),
		});

		for (const { at, way } of spacedAlong(fault, 70)) {
			sheet.line([at, [at[0] - way[1] * 9, at[1] + way[0] * 9]], { color: ink, width: 2 });
		}
	}

	// How the beds lie, and what they are.
	const eraStyle = { color: ink, size: 10, isCentered: true, halo: null };

	if (sheet.own.climb > 0) {
		sheet.ready(eraStyle, ERAS.join(""));
	}

	sheet.strewn(86, 44, 150).forEach((at, i) => {
		if (!sheet.hasRoom(at, 13, 9)) {
			return;
		}

		if (i % 2 === 0) {
			if (i / 150 > sheet.share("names")) {
				return;
			}

			sheet.label(at, [ERAS[mod(bedAt(tilt(...at)), units.length)]], eraStyle);
		} else if (i / 150 < sheet.share("symbols")) {
			const share = Math.round((bend(at[0], at[1]) * 2 + random() * 0.05) * 24) / 24;
			sheet.keep(at, 11, 8);
			sheet.line([out(at, share, 7), out(at, share + 0.5, 7)], { color: ink, width: 1.3 });
			sheet.line([at, out(at, share + 0.25, 4.6)], { color: ink, width: 1.3 });
			sheet.write(String(8 + Math.floor(random() * 70)), out(at, share + 0.25, 11), {
				color: ink,
				size: 6.8,
				align: "center",
				face: "plain",
			});
		}
	});
	drawTops(sheet, ink, { size: 7.5, most: 8 });
	drawTravelers(
		sheet,
		sheet.land.rivers.slice(0, 6).map(({ spots }) => spots),
		{
			kind: "dot",
			color: "#ffffff",
			size: 2.6,
		},
	);
};

const drawSki = (sheet: TMapSheet) => {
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

const drawOldWorld = (sheet: TMapSheet) => {
	const { inks } = sheet;
	const amount = sheet.share("shading");
	sheet.tint(
		[0.2, 0.45].map((from, i) => ({
			from,
			color: mixColors(inks.paper, inks.green, 0.12 + i * 0.12),
		})),
	);
	// The sea is lined along its shores, fainter and further apart as it goes out.
	const sea = mixColors(inks.paper, inks.water, 0.5);
	sheet.flood([sea], { color: inks.ink, width: 2.4 });
	const out_ = [0.022, 0.05, 0.085, 0.13, 0.19, 0.27];
	out_.forEach((deep, i) => {
		for (const { spots, isClosed } of contourLines(sheet.land.grid, sheet.sea - deep)) {
			if (spots.length > 8) {
				sheet.line(isClosed ? slimLoop(spots, 0.5) : simplified(spots, 0.5), {
					color: withAlpha(inks.ink, 0.6 - i * 0.085),
					width: 0.9,
					isClosed,
					isSmooth: true,
				});
			}
		}
	});
	sheet.contours(inks.relief, { opacity: 0.6 });
	sheet.rivers(inks.ink, 0.7);
	// Hills are drawn in strokes that run down them, thick at the top.
	const strokes: { spots: TVec[]; steep: number }[] = [];
	const random = sheet.random(900);
	const apart = Math.max(7.4, Math.sqrt((sheet.width * sheet.height) / 16_000));
	const [columns, rows] = [Math.ceil(sheet.width / apart), Math.ceil(sheet.height / apart)];

	for (let r = 0; r <= rows; r++) {
		for (let c = 0; c <= columns; c++) {
			const [jx, jy, long] = [random(), random(), random()];
			const at: TVec = [(c + jx - columns / 2) * apart, (r + jy - rows / 2) * apart];

			if (!sheet.isDry(at)) {
				continue;
			}

			const [sx, sy] = sheet.slopeAt(...at);
			const steep = Math.sqrt(sx * sx + sy * sy);
			const dark = steep * (1 - sheet.lightAt(...at) * 0.55);

			if (dark * amount < 0.24 + jx * 0.16) {
				continue;
			}

			const spots: TVec[] = [at];
			let [x, y] = at;

			for (let k = 0; k < 3; k++) {
				const [dx, dy] = sheet.slopeAt(x, y);
				const by = Math.sqrt(dx * dx + dy * dy) || 1;
				x -= (dx / by) * (2.6 + long * 2.4);
				y -= (dy / by) * (2.6 + long * 2.4);
				spots.push([x, y]);
			}

			strokes.push({ spots, steep: dark });
		}
	}

	for (const { spots, steep } of strokes) {
		sheet.line(spots, {
			color: inks.ink,
			width: steep > 1.1 ? 1.5 : steep > 0.65 ? 1.15 : 0.8,
			isSmooth: true,
			isRound: true,
			widthShares: [1, 0.8, 0.5, 0.15],
		});
	}

	drawTrees(sheet, mixColors(inks.green, inks.ink, 0.35), 4, 12);
	drawGrid(sheet, { color: inks.ink, apart: 180, width: 0.6 });
	drawRailways(sheet, inks.ink);
	drawRoads(sheet, {
		casing: inks.ink,
		fill: inks.paper,
		minor: inks.ink,
		isMinorDashed: true,
		width: 1.6,
	});
	const towns = sheet.towns();
	const castles: TVec[][] = [];

	for (const { at, rank } of towns) {
		const s = [4, 5, 7][rank];
		castles.push(
			[
				[-1, 0.8],
				[-1, -0.5],
				[-0.6, -1.1],
				[-0.2, -0.5],
				[-0.2, -0.9],
				[0.2, -1.7],
				[0.6, -0.9],
				[0.6, -0.3],
				[1, -0.3],
				[1, 0.8],
			].map(([x, y]): TVec => [at[0] + x * s, at[1] + y * s]),
		);
		sheet.keep(at, s + 1, s * 1.6);
	}

	sheet.area(castles, inks.accent, { name: "Towns", line: { color: inks.ink, width: 0.8 } });

	// Lines from the compass over the sea, a voyage, and an X.
	const print = sheet.share("overprint");
	const wet = sheet.strewn(92, 60, 60).filter(
		(at) =>
			[0, 0.2, 0.4, 0.6, 0.8].every((share) => {
				const [x, y] = out(at, share, 42);

				return sheet.land.heightAt(x, y) < sheet.sea;
			}) &&
			Math.abs(at[0]) < sheet.width / 2 - 80 &&
			Math.abs(at[1]) < sheet.height / 2 - 80,
	);
	const star = wet[0] ?? [sheet.width / 2 - 90, 90 - sheet.height / 2];
	const voyages: TVec[][] = [];

	if (print > 0) {
		for (let i = 0; i < 16; i++) {
			sheet.line([out(star, i / 16, 56), out(star, i / 16, 2400)], {
				color: withAlpha(inks.ink, 0.16),
				width: 0.8,
			});
		}

		drawCompassStar(sheet, star, 48, { ink: inks.ink, paper: inks.paper, accent: inks.accent });
		const trails = trailsOver(sheet, 2, false);
		trails.slice(0, Math.round(2 * print)).forEach((trail) => {
			voyages.push(trail);
			sheet.line(simplified(trail, 0.9), { color: inks.accent, width: 2, dash: 4, gap: 3 });
			const end = trail[trail.length - 1];

			for (const way of [1, -1]) {
				sheet.line(
					[
						[end[0] - 8, end[1] - 8 * way],
						[end[0] + 9, end[1] + 7 * way],
					],
					{ color: inks.accent, width: 3.4, isRound: true },
				);
			}
		});
	}

	// Beasts and ships, where the sea is empty.
	wet.slice(1, 1 + Math.round(5 * sheet.share("symbols"))).forEach((at, i) => {
		if (!sheet.hasRoom(at, 24, 16)) {
			return;
		}

		sheet.keep(at, 24, 16);
		const drawn = (spots: TVec[], width = 1.4) =>
			sheet.line(
				spots.map(([x, y]): TVec => [at[0] + x, at[1] + y]),
				{ color: inks.ink, width, isSmooth: true, isRound: true },
			);

		if (i % 2 === 0) {
			// A serpent, its back out of the water in three humps.
			const hump = (x: number, half: number, up: number) =>
				drawn(
					Array.from({ length: 9 }, (_, k): TVec => {
						const [cos, sin] = turnOf(0.5 + k / 16);

						return [x + cos * half, 6 + sin * up];
					}),
					2.6,
				);
			hump(-4, 5, 13);
			hump(8, 4.4, 10);
			hump(18, 3.4, 6.5);
			drawn(
				[
					[-15, 6],
					[-16.5, -3],
					[-15.5, -11],
					[-19, -14.5],
					[-25, -11.5],
				],
				3,
			);
			drawn(
				[
					[-19, -11],
					[-24, -8.5],
				],
				1.2,
			);

			for (const y of [8, 11]) {
				drawn(
					Array.from({ length: 9 }, (_, k): TVec => [-24 + k * 6, y + (k % 2) * 1.6]),
					0.9,
				);
			}
		} else {
			drawn(
				[
					[-13, 3],
					[-9, 9],
					[8, 9],
					[14, 2],
				],
				1.8,
			);
			drawn(
				[
					[-13, 3],
					[14, 2],
				],
				1.6,
			);

			for (const [x, tall] of [
				[-6, 14],
				[3, 18],
			]) {
				drawn(
					[
						[x, 3],
						[x, -tall],
					],
					1.2,
				);
				drawn(
					[
						[x + 1, -tall + 1],
						[x + 9, -tall * 0.45],
						[x + 1, 0],
					],
					1.4,
				);
			}

			drawn(
				[
					[-20, 11],
					[-10, 12.5],
					[0, 11],
					[10, 12.5],
					[20, 11],
				],
				0.9,
			);
		}
	});
	nameTowns(sheet, inks.ink, { sizes: [10.5, 13, 18], gap: 9 });
	const [large] = sheet.places().towns;

	if (large && sheet.share("names") > 0.3 && wet[7]) {
		sheet.label(wet[7], [`The ${large.name} Sea`], {
			color: inks.ink,
			size: 20,
			halo: null,
			isCentered: true,
		});
	}

	drawTops(sheet, inks.ink, { size: 9, most: 5 });
	drawTravelers(sheet, voyages, {
		kind: "dot",
		color: inks.ink,
		size: 3.4,
		each: 1,
		line: inks.paper,
	});
};
/** How many sizes a high or a low comes in, as it grows in and shrinks away. */
const SIZES_OF_CENTERS = 8;

const drawWeather = (sheet: TMapSheet) => {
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

const drawSurvey = (sheet: TMapSheet) => {
	const { inks } = sheet;
	sheet.tint(
		[0.25, 0.5, 0.75].map((from, i) => ({
			from,
			color: mixColors(inks.paper, inks.relief, 0.05 + i * 0.05),
		})),
	);
	sheet.woods(mixColors(inks.paper, inks.green, 0.7));
	sheet.shade(inks.relief, "#ffffff", 0.9);
	const heavy = sheet.contours(inks.relief);
	sheet.rivers(inks.water);
	sheet.flood([mixColors(inks.paper, inks.water, 0.28)], { color: inks.relief, width: 1.6 });
	drawGrid(sheet, { color: inks.ink, apart: 120, width: 0.7, sort: "crosses" });
	drawTheRest(sheet, {});
	drawContourNumbers(sheet, heavy, inks.relief, inks.paper);
	// Points sighted from one another.
	const points = topsOn(sheet, 12);
	const many = Math.round(points.length * sheet.share("overprint"));
	points.slice(0, many).forEach((at, i) => {
		for (const other of points.slice(0, i)) {
			if ((other[0] - at[0]) ** 2 + (other[1] - at[1]) ** 2 < 90_000) {
				sheet.line([at, other], { color: withAlpha(inks.accent, 0.75), width: 0.9 });
			}
		}
	});
	drawTops(sheet, inks.accent, { sort: "ring", size: 8.5, most: 12 });
	const lines = heavy.filter(({ spots }) => spots.length > 40).map(({ spots }) => spots);
	drawTravelers(sheet, lines.slice(0, 14), {
		kind: "dot",
		color: inks.accent,
		size: 3,
		line: inks.paper,
	});
};

/** The land in tints from low to high, each edge a shadow over the last. */
const drawRelief = (sheet: TMapSheet) => {
	const { inks, options } = sheet;
	const ramp = [...inks.all];
	const steps = 16;
	const amount = Math.min(sheet.share("heightColors"), 1);
	const floor = Math.max(sheet.sea, 0) + 0.001;
	const colorOf = (share: number) =>
		mixColors(inks.paper, rampOf(ramp, clamp(share, 0, 1) ** 0.85), amount);
	sheet.fillAbove(floor, colorOf(0), { name: "Height" });
	const risen = mod(sheet.flow * sheet.own.climb, 1);

	for (let i = 0; i < steps; i++) {
		const from = floor + ((i + risen) / steps) * (1 - floor) * 0.94;
		sheet.fillAbove(from, colorOf((i + risen) / (steps - 1)), { name: "Height" });
	}

	sheet.woods(withAlpha(mixColors(ramp[0], "#000000", 0.35), 0.45));
	sheet.shade("#0a1420", "#fff6df", 1.05, 11);
	sheet.contours(options.lineColor ?? inks.paper, { opacity: 0.35 });
	sheet.rivers(mixColors(inks.paper, "#ffffff", 0.15));
	const low = mixColors(inks.paper, ramp[0], 0.3);
	sheet.flood([
		low,
		mixColors(low, inks.paper, 0.5),
		inks.paper,
		mixColors(inks.paper, "#000000", 0.18),
	]);
	const ink = mixColors(inks.paper, "#000000", 0.4);
	drawGrid(sheet, { color: "#ffffff", apart: 150, width: 0.6 });
	drawRailways(sheet, ink);
	drawRoads(sheet, { casing: ink, fill: ramp[ramp.length - 1], minor: ink, width: 1.8 });
	const towns = sheet.towns();
	sheet.dots(
		towns.map(({ at }) => at),
		ink,
		6,
	);
	sheet.dots(
		towns.map(({ at }) => at),
		"#ffffff",
		3,
	);
	const cream = mixColors(ramp[ramp.length - 1], "#ffffff", 0.5);
	nameTowns(sheet, cream, { halo: ink, gap: 6 });
	drawTops(sheet, cream, { size: 8.5, most: 14 });
	const trails = trailsOver(sheet, 3).slice(0, Math.round(3 * sheet.share("overprint")));

	for (const trail of trails) {
		sheet.line(trail, { color: cream, width: 2, dash: 4, gap: 3 });
	}

	drawTravelers(
		sheet,
		sheet.land.rivers.slice(0, 10).map(({ spots }) => spots),
		{ kind: "dot", color: cream, size: 2.2 },
	);
};

/** Sheets of paper cut to the land's outlines and stacked, each throwing a shadow on the last. */
const drawCutPaper = (sheet: TMapSheet) => {
	const { inks, options, own } = sheet;
	const sheets = clamp(Math.round(options.count), 2, 24);
	const climb = mod(sheet.flow * own.climb, 1);
	const [cos, sin] = turnOf(0.625 + options.angle / 360);
	const shadow = sheet.share("shading");
	const amount = Math.min(sheet.share("heightColors"), 1);
	const low = -0.32;

	for (let i = 0; i <= sheets; i++) {
		const share = (i + climb) / sheets;
		const level = low + share * (1.02 - low) + sheet.sea;
		// The lowest comes up out of the ground, with nothing round it yet.
		const up = clamp(share * sheets, 0, 1);
		const color = mixColors(inks.paper, rampOf([inks.paper, ...inks.all], share), amount);
		const { outlines, holes } = sheet.landAbove(level);

		if (shadow > 0) {
			for (const [by, strength] of [
				[9, 0.1],
				[5.5, 0.14],
				[2.5, 0.2],
			]) {
				sheet.area(
					outlines.map((outline) => outline.map(([x, y]): TVec => [x - cos * by, y - sin * by])),
					withAlpha("#050a14", Math.round(strength * shadow * up * 1000) / 1000),
					{ name: "Shadow", holes, isSmooth: true, level: Math.max(level, 0) },
				);
			}
		}

		sheet.area(outlines, color, {
			name: "Sheet",
			holes,
			isSmooth: true,
			level: Math.max(level, 0),
			...(options.hasLines && {
				line: {
					color: options.lineColor ?? mixColors(color, "#ffffff", 0.32 * up),
					width: options.lineWidth,
				},
			}),
		});
	}

	const ink = mixColors(inks.paper, "#000000", 0.35);
	sheet.rivers(inks.paper);
	drawTrees(sheet, ink, 4.4, 13);
	drawGrid(sheet, { color: "#ffffff", width: 0.7 });
	drawRailways(sheet, ink);
	drawRoads(sheet, { casing: ink, fill: "#ffffff", minor: ink, width: 1.8 });
	const towns = sheet.towns();
	sheet.dots(
		towns.map(({ at }) => at),
		"#ffffff",
		5.5,
	);
	nameTowns(sheet, "#ffffff", { halo: ink, gap: 7 });
	drawTops(sheet, "#ffffff", { size: 9, most: 8 });
	const trails = trailsOver(sheet, 3).slice(0, Math.round(3 * sheet.share("overprint")));

	for (const trail of trails) {
		sheet.line(trail, { color: "#ffffff", width: 2.2, dash: 0.01, gap: 2.4, isRound: true });
	}

	drawTravelers(sheet, trails, { kind: "dot", color: "#ffffff", size: 3.4 });
};

/** The land as a cloud of points, each as bright as the ground there is lit and high. */
const drawLaserScan = (sheet: TMapSheet) => {
	const { inks, width, height } = sheet;
	const amount = Math.max(sheet.share("shading"), 0.05);
	const ramp = [inks.paper, ...inks.all];
	const steps = 11;
	const groups: TVec[][] = Array.from({ length: steps }, () => []);
	const apart = Math.max(Math.sqrt((width * height) / 60_000), 2.2);
	const [columns, rows] = [Math.ceil(width / apart), Math.ceil(height / apart)];
	const random = sheet.random(960);
	const sweep = mod(sheet.flow, 1);
	const colored = sheet.share("heightColors");

	for (let r = 0; r <= rows; r++) {
		for (let c = 0; c <= columns; c++) {
			const at: TVec = [(c + random() - columns / 2) * apart, (r + random() - rows / 2) * apart];
			const thrown = random();
			const high = sheet.land.heightAt(...at);

			if (high < sheet.sea) {
				if (thrown > 0.16) {
					continue;
				}
			}

			const light = clamp(0.5 + sheet.lightAt(...at) * 0.62 * amount, 0, 1);
			// A bar of light goes over once a loop.
			const past = mod(sweep - (at[0] / width + 0.5), 1);
			const lit =
				sweep === 0 ? 0 : Math.max(1 - past * 9, 0) * Math.min(sweep * 8, (1 - sweep) * 8, 1);
			const value =
				lerp(light * 0.55, light * (0.24 + Math.max(high - sheet.sea, 0) * 1.05), colored) +
				lit * 0.35;
			const step = Math.floor(clamp(value, 0, 0.999) * steps + (thrown - 0.5) * 0.7);

			if (step >= 1) {
				groups[Math.min(step, steps - 1)].push(at);
			}
		}
	}

	groups.forEach((spots, i) => {
		if (i > 0) {
			sheet.dots(spots, rampOf(ramp, i / (steps - 1)), apart * (0.52 + i * 0.055));
		}
	});
	const bright = ramp[ramp.length - 1];
	sheet.woods(withAlpha(inks.green, 0.25));
	const heavy = sheet.contours(inks.all[Math.floor(inks.all.length / 2)], { opacity: 0.7 });
	const water = mixColors(inks.water, "#7fe8ff", 0.45);
	sheet.rivers(water, 0.6);

	for (const { spots, isClosed } of contourLines(sheet.land.grid, sheet.sea)) {
		if (spots.length > 8 && sheet.share("rivers") > 0) {
			sheet.line(isClosed ? slimLoop(spots, 0.5) : simplified(spots, 0.5), {
				color: water,
				width: 1.2,
				isClosed,
				isSmooth: true,
			});
		}
	}

	drawGrid(sheet, { color: bright, apart: 120, width: 0.7, sort: "crosses" });
	drawRailways(sheet, bright);
	drawRoads(sheet, { casing: bright, fill: inks.paper, minor: bright, width: 1.4 });
	sheet.dots(
		sheet.towns().map(({ at }) => at),
		bright,
		5,
	);
	nameTowns(sheet, bright, { gap: 6, sizes: [8, 9.5, 12] });
	// Squares picked out to be looked at closer.
	const tops = topsOn(sheet, 10);
	tops.slice(0, Math.round(10 * sheet.share("overprint"))).forEach((at, i) => {
		const r = 20;

		for (const [x, y] of [
			[-1, -1],
			[1, -1],
			[1, 1],
			[-1, 1],
		]) {
			sheet.line(
				[
					[at[0] + x * r, at[1] + y * (r - 8)],
					[at[0] + x * r, at[1] + y * r],
					[at[0] + x * (r - 8), at[1] + y * r],
				],
				{ color: bright, width: 1.4 },
			);
		}

		sheet.keep(at, r);
		sheet.label(
			at,
			[`Z ${sheet.metersAt(at)}.${(i * 37) % 10}`, `P ${String(i + 1).padStart(2, "0")}`],
			{ color: bright, size: 7.5, gap: r + 4, box: inks.paper },
		);
	});
	drawTops(sheet, bright, { sort: "dot", size: 7.5, most: 14 });
	drawTravelers(
		sheet,
		heavy.slice(0, 12).map(({ spots }) => spots),
		{ kind: "dot", color: bright, size: 2.4 },
	);
};

const drawRecon = (sheet: TMapSheet) => {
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

const drawMoon = (sheet: TMapSheet) => {
	const { inks } = sheet;
	const dark = inks.ink;
	const pale = mixColors(inks.paper, "#ffffff", 0.35);
	const maria = noiseField(sheet.options.seed + 73, 380, 0.35);
	sheet.fillWhere(
		sheet.gridOf((x, y) => maria(x, y), 12),
		0.52,
		withAlpha(inks.water, 0.55 * Math.min(sheet.share("heightColors"), 1)),
		"Mare",
	);
	sheet.tint(
		[0.55, 0.75].map((from, i) => ({
			from,
			color: mixColors(inks.paper, inks.green, 0.4 + i * 0.4),
		})),
	);
	sheet.shade(dark, "#fffaf0", 1.5, 11);
	sheet.woods(withAlpha(inks.green, 0.4));
	const heavy = sheet.contours(inks.relief, { opacity: 0.6 });
	sheet.rivers(inks.water);
	sheet.flood([mixColors(inks.paper, inks.water, 0.7)], { color: inks.relief, width: 1.2 });
	drawGrid(sheet, { color: inks.relief, apart: 150, width: 0.6 });
	drawTheRest(sheet, {});
	const names = [
		"Halloran",
		"Aldmere",
		"Ilex",
		"Tarn",
		"Vesper",
		"Orrin",
		"Calder",
		"Sable",
		"Wren",
		"Marrow",
		"Fenn",
		"Lowe",
	];
	sheet.strewn(75, 135, 12).forEach((at, i) => {
		sheet.label(at, [names[i].toUpperCase()], {
			color: dark,
			size: 8.5 + (i % 3) * 2,
			spacing: 0.16,
			isCentered: true,
			halo: pale,
			face: "plain",
		});
	});
	const sites = sheet.strewn(76, 190, 8);
	const many = Math.round(8 * sheet.share("overprint"));
	const drives: TVec[][] = [];
	sites.slice(0, many).forEach((at, i) => {
		sheet.pen.lift();
		sheet.line(ringOf(at, 9, 34), { color: inks.accent, width: 2, isClosed: true });

		for (let k = 0; k < 4; k++) {
			sheet.line([out(at, k / 4, 5), out(at, k / 4, 13)], { color: inks.accent, width: 2 });
		}

		sheet.keep(at, 13);
		sheet.label(at, [`SITE ${String.fromCharCode(65 + i)}`], {
			color: inks.accent,
			size: 9,
			gap: 15,
			halo: pale,
			face: "plain",
			isBold: true,
		});
		const to = topsOn(sheet, 8)[i % 8];

		if (to) {
			const drive = simplified(sheet.places().wayTo(at, to, 20), 0.8).slice(1);

			if (drive.length > 2) {
				drives.push(drive);
				sheet.line(drive, { color: inks.accent, width: 1.8, dash: 4, gap: 2.6 });
			}
		}
	});
	drawTops(sheet, dark, { size: 7.5, most: 10 });
	drawContourNumbers(sheet, heavy, dark, pale);
	drawTravelers(sheet, drives, {
		kind: "dot",
		color: inks.accent,
		size: 4,
		each: 1,
		line: "#ffffff",
	});
};

const PLACES = { rivers: 0.6, towns: 0.6, roads: 0.7, names: 1, symbols: 0.7, travelers: 0.5 };

export const MAP_LOOKS: Record<TMapStyle, IMapStyle> = {
	hiking: {
		name: "Hiking",
		colorSets: [
			{
				name: "Trail map",
				colors: ["#f7efd9", "#b8693a", "#3f8cc0", "#a5cc86", "#d8343a", "#2f2a24"],
			},
			{
				name: "Trail by night",
				colors: ["#15212a", "#b98a5a", "#4d9cc8", "#24493c", "#ff7a4a", "#efe6d2"],
			},
		],
		count: 22,
		lineWidth: 0.8,
		heavyLineEvery: 5,
		look: lookOf("hills", "serif", {
			...PLACES,
			shading: 0.6,
			heightColors: 0.7,
			woods: 0.55,
			overprint: 0.5,
			grid: 0.4,
		}),
		draw: drawHiking,
	},
	military: {
		name: "Military",
		colorSets: [
			{
				name: "Field issue",
				colors: ["#dad4b0", "#8a5a38", "#2f6ea6", "#98a262", "#c6281e", "#1c1b18"],
			},
		],
		count: 22,
		lineWidth: 0.8,
		heavyLineEvery: 5,
		look: lookOf("hills", "plain", {
			...PLACES,
			railways: 0.5,
			shading: 0.55,
			woods: 0.55,
			overprint: 0.6,
			grid: 0.75,
			symbols: 0.6,
		}),
		draw: drawMilitary,
	},
	flight: {
		name: "Flight",
		colorSets: [
			{
				name: "Flight chart",
				colors: ["#cfe2b8", "#a5683a", "#1b4a9c", "#8cba78", "#a8246b", "#1c1c1c", "#fff04a"],
			},
			{
				name: "Night flight",
				colors: ["#1a2230", "#6d5a48", "#7ab4ff", "#24463c", "#ff8ac6", "#e8edf2", "#ffd84a"],
			},
		],
		count: 18,
		lineWidth: 0.7,
		heavyLineEvery: 5,
		look: lookOf("hills", "plain", {
			rivers: 0.55,
			towns: 0.65,
			roads: 0.6,
			railways: 0.5,
			names: 1,
			symbols: 0.8,
			overprint: 0.85,
			grid: 0.65,
			shading: 0.5,
			heightColors: 1,
			travelers: 0.5,
		}),
		draw: drawFlight,
	},
	sea: {
		name: "Sea chart",
		colorSets: [
			{
				name: "Sea chart",
				colors: ["#f2e2b2", "#a88c4e", "#94cadd", "#c9d99a", "#b0308c", "#26282c"],
			},
			{
				name: "Night watch",
				colors: ["#3a3220", "#8a7848", "#0e2a3c", "#4a5530", "#ff6a8a", "#cfe4ea"],
			},
		],
		count: 14,
		lineWidth: 0.7,
		heavyLineEvery: 5,
		look: lookOf("islands", "italic", {
			rivers: 0.4,
			towns: 0.3,
			names: 1,
			symbols: 0.8,
			overprint: 0.7,
			grid: 0.5,
			shading: 0.5,
			heightColors: 0.8,
			travelers: 0.6,
		}),
		draw: drawSea,
	},
	orienteering: {
		name: "Orienteering",
		colorSets: [
			{
				name: "Forest run",
				colors: ["#fffefa", "#c8763a", "#22a6e0", "#2fa05a", "#c2188f", "#1c1c1c", "#fdc24a"],
			},
		],
		count: 26,
		lineWidth: 0.9,
		heavyLineEvery: 5,
		look: lookOf("hills", "plain", {
			rivers: 0.6,
			towns: 0.2,
			roads: 0.35,
			names: 0.8,
			symbols: 0.6,
			overprint: 0.7,
			grid: 0.4,
			woods: 0.55,
			travelers: 0.5,
		}),
		draw: drawOrienteering,
	},
	atlas: {
		name: "Road atlas",
		colorSets: [
			{
				name: "Road atlas",
				colors: ["#fbf8ec", "#b59f86", "#7cbde0", "#b7d896", "#ea5a30", "#26262a", "#f7d35a"],
			},
			{
				name: "Night drive",
				colors: ["#1b1f2b", "#3a3f52", "#264a6b", "#24382f", "#ff8a4a", "#e9ecf4", "#c9a24a"],
			},
		],
		count: 10,
		lineWidth: 0.6,
		heavyLineEvery: 5,
		hasLines: false,
		look: lookOf("hills", "plain", {
			rivers: 0.55,
			towns: 0.85,
			roads: 0.95,
			railways: 0.5,
			names: 1,
			symbols: 0.7,
			shading: 0.5,
			heightColors: 0.6,
			woods: 0.55,
			travelers: 0.6,
		}),
		draw: drawAtlas,
	},
	geology: {
		name: "Geology",
		colorSets: [
			{
				name: "Bedrock",
				colors: [
					"#f6e58d",
					"#f0a37a",
					"#e2705c",
					"#f2a7c3",
					"#a58ad6",
					"#5a9fd8",
					"#7cc79a",
					"#241c22",
				],
			},
			{
				name: "Sandstone",
				colors: [
					"#f3e6c8",
					"#e0b184",
					"#c97f55",
					"#a3553f",
					"#d8c49a",
					"#8fa08a",
					"#5f7a78",
					"#2a1d18",
				],
			},
		],
		count: 18,
		lineWidth: 0.6,
		heavyLineEvery: 5,
		climb: 1,
		look: lookOf("mountains", "serif", {
			rivers: 0.5,
			names: 1,
			symbols: 0.7,
			overprint: 0.5,
			shading: 0.6,
			heightColors: 1,
			travelers: 0,
		}),
		draw: drawGeology,
	},
	ski: {
		name: "Ski map",
		colorSets: [
			{
				name: "Fresh snow",
				colors: ["#f4f9fd", "#7ca5cc", "#1f74c4", "#5e9a83", "#d62f2f", "#16324a"],
			},
			{
				name: "Last run",
				colors: ["#fbe6df", "#9a86b8", "#3f6fc4", "#5a6f8a", "#e2443f", "#2a2348"],
			},
		],
		count: 20,
		lineWidth: 0.7,
		heavyLineEvery: 5,
		look: lookOf("mountains", "plain", {
			rivers: 0.35,
			towns: 0.35,
			roads: 0.2,
			names: 1,
			symbols: 0.5,
			overprint: 0.65,
			shading: 0.75,
			heightColors: 1,
			woods: 0.6,
			travelers: 0.6,
		}),
		draw: drawSki,
	},
	oldWorld: {
		name: "Old world",
		colorSets: [
			{
				name: "Vellum",
				colors: ["#efdcae", "#8a5a2c", "#cfb27a", "#a98a4c", "#a83a24", "#2e180a"],
			},
			{
				name: "Inkwell",
				colors: ["#e8ead9", "#5f7a80", "#9fbcc0", "#8fa88a", "#c4502e", "#12303c"],
			},
		],
		count: 10,
		lineWidth: 0.7,
		heavyLineEvery: 5,
		hasLines: false,
		look: lookOf("islands", "italic", {
			rivers: 0.5,
			towns: 0.45,
			names: 1,
			symbols: 0.8,
			overprint: 0.6,
			shading: 0.8,
			heightColors: 0.6,
			woods: 0.3,
			travelers: 0.5,
		}),
		draw: drawOldWorld,
	},
	weather: {
		name: "Weather",
		colorSets: [
			{
				name: "Forecast",
				colors: ["#eef1dd", "#7d8894", "#b9d9ea", "#c4d9a6", "#d6342f", "#22303a", "#1f66c0"],
			},
			{
				name: "Storm watch",
				colors: ["#26323c", "#93a4b4", "#0f1a26", "#33493f", "#ff5a4a", "#e6eef4", "#4aa8ff"],
			},
		],
		count: 18,
		lineWidth: 1.1,
		heavyLineEvery: 4,
		look: lookOf("coast", "plain", {
			rivers: 0.2,
			names: 0.7,
			symbols: 0.6,
			overprint: 0.7,
			grid: 0.35,
			shading: 0.35,
			heightColors: 0.8,
			travelers: 0.6,
		}),
		draw: drawWeather,
	},
	survey: {
		name: "Survey",
		colorSets: [
			{
				name: "Survey",
				colors: ["#f4efe4", "#24506b", "#8fb7c9", "#dfe3cf", "#e2552f", "#1d2a33"],
			},
			{
				name: "Night survey",
				colors: ["#0d1826", "#6fc4d8", "#2c5f7a", "#16302f", "#ffb35a", "#dcecf0"],
			},
			{
				name: "Clay survey",
				colors: ["#c9583a", "#fbe4d0", "#f0a987", "#b84a30", "#2a1418", "#fff6ea"],
			},
		],
		count: 34,
		lineWidth: 1,
		heavyLineEvery: 5,
		climb: 1,
		look: lookOf("mountains", "plain", { names: 0.6, symbols: 0.6, grid: 0.35, travelers: 0 }),
		draw: drawSurvey,
	},
	relief: {
		name: "Relief",
		colorSets: [
			{
				name: "Painted relief",
				colors: ["#123f55", "#2f7a5c", "#a9c46c", "#f0d98a", "#d98a4c", "#f7efe2"],
			},
			{
				name: "First light",
				colors: ["#1e2a4a", "#4a4a7e", "#a05c8a", "#ec8a72", "#f8c98a", "#fff4dc"],
			},
			{
				name: "Ice field",
				colors: ["#0a2438", "#1f5674", "#5c9cb4", "#a9d0d8", "#e2f0ee", "#ffffff"],
			},
		],
		count: 16,
		lineWidth: 0.6,
		heavyLineEvery: 5,
		hasLines: false,
		climb: 1,
		look: lookOf("islands", "serif", { rivers: 0.45, shading: 1, heightColors: 1, travelers: 0 }),
		draw: drawRelief,
	},
	cutPaper: {
		name: "Cut paper",
		colorSets: [
			{
				name: "Paper lagoon",
				colors: ["#0f2d44", "#1c5872", "#4f9a94", "#e8c46a", "#e2733f", "#b23a2e"],
			},
			{
				name: "Paper canyon",
				colors: ["#3a1a30", "#7a2f48", "#c4545a", "#f0946c", "#fbd3a0", "#fff2dc"],
			},
			{
				name: "Paper woods",
				colors: ["#13281f", "#24493a", "#4c7a55", "#93ad6c", "#dcd49a", "#f6f0dc"],
			},
		],
		count: 11,
		lineWidth: 0.8,
		heavyLineEvery: 0,
		climb: 1,
		look: lookOf("islands", "serif", { shading: 0.85, heightColors: 1, travelers: 0 }),
		draw: drawCutPaper,
	},
	laserScan: {
		name: "Laser scan",
		colorSets: [
			{
				name: "Point cloud",
				colors: ["#07041a", "#2a1560", "#7b2482", "#d94a5e", "#fca65a", "#fdf0a0"],
			},
			{ name: "Echo", colors: ["#03101a", "#0b3a50", "#12707e", "#2fb59a", "#a4e8a0", "#f6ffd8"] },
		],
		count: 12,
		lineWidth: 0.7,
		heavyLineEvery: 4,
		hasLines: false,
		look: lookOf("canyon", "typewriter", {
			rivers: 0.45,
			names: 0.8,
			shading: 1,
			heightColors: 1,
			overprint: 0.3,
			symbols: 0.3,
			travelers: 0,
		}),
		draw: drawLaserScan,
	},
	recon: {
		name: "Recon",
		colorSets: [
			{ name: "Recon", colors: ["#04100f", "#1f6f66", "#2a8aa0", "#0d2b28", "#ffb547", "#5cf2d6"] },
			{
				name: "Red alert",
				colors: ["#120506", "#7a2626", "#a04a2a", "#2b1010", "#ffd24a", "#ff6a5a"],
			},
		],
		count: 26,
		lineWidth: 0.8,
		heavyLineEvery: 5,
		look: lookOf("coast", "typewriter", {
			rivers: 0.5,
			names: 1,
			symbols: 0.6,
			overprint: 0.8,
			grid: 0.6,
			shading: 0.6,
			heightColors: 1,
			travelers: 0.8,
		}),
		draw: drawRecon,
	},
	moon: {
		name: "Moon",
		colorSets: [
			{
				name: "Near side",
				colors: ["#a39e97", "#f6f0e4", "#5c5752", "#d8d2c6", "#ff6a3a", "#1e1b1a"],
			},
			{
				name: "Red planet",
				colors: ["#c4683f", "#ffe2c0", "#7a3626", "#eaa878", "#2fd0c4", "#2a100c"],
			},
		],
		count: 14,
		lineWidth: 0.8,
		heavyLineEvery: 5,
		look: lookOf("craters", "serif", {
			names: 0.8,
			symbols: 0.4,
			overprint: 0.4,
			grid: 0.25,
			shading: 0.9,
			heightColors: 1,
			travelers: 0.5,
		}),
		draw: drawMoon,
	},
};
