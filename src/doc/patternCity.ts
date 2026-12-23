import { clamp, lerp, seededRandom, type TVec } from "#/lib/math";

import { makeGroup, newShape } from "./makers";
import {
	builtBlock,
	greenBlock,
	type IBlockSetting,
	type IPatch,
	type TCityStyle,
} from "./patternCityBlocks";
import { carAt, type ITree, type IVolume, type TStanding } from "./patternCityBuildings";
import { CITY_SHADES, cityColorsOf, type TFacing } from "./patternCityColors";
import {
	cityHeightsOf,
	cityPlanOf,
	type ICityPlan,
	type ILaidPlace,
	type IPlot,
	type ITrack,
	ownRandom,
} from "./patternCityPlan";
import { faceOf, type IFace, newHorizon } from "./patternHorizon";
import { patternStrokeOf } from "./patternMarks";
import {
	backdropOf,
	type IPatternMade,
	middleOf,
	NO_STROKE,
	numberedIds,
	sizeFor,
	type TPatternOptions,
	withinBox,
} from "./patternParts";
import type { TEdge, TPoint, TShape } from "./schema";

/**
 * Isometric city: a city seen from above at an angle, from edge to edge. It's planned
 * (`patternCityPlan.ts`), built up block by block (`patternCityBlocks.ts`) and drawn here, from
 * the front to the back. What each face shows over all that's nearer is cut out exactly
 * (`patternHorizon.ts`), so nothing nearer has to be drawn over it, the order of what's on the
 * ground stops mattering, and thousands of faces are gathered into a few dozen shapes by color.
 * Only what stands on a building, or is printed on it, lies on a level over it.
 */

/** How long a shadow is for how high what throws it stands. */
const SHADOW_LENGTH = 0.55;
/** How high one floor is, and how far apart windows are, in plots. */
const FLOOR = 0.34;
const WINDOW_STEP = 0.3;
/** The least a floor and a window's place measure, in px of a picture 1080 px along its shorter side. */
const LEAST_FLOOR = 11;
const LEAST_WINDOW = 9;

/** How many cells a square of a plot's width counts for: how small plots can be goes by it. */
export const CITY_CELLS = 3.3;

/** The levels things lie on: the ground's, and from 1 up each story of buildings on buildings. */
const LEVEL = {
	pavement: 0.1,
	lawn: 0.2,
	path: 0.3,
	water: 0.4,
	marking: 0.5,
	shadow: 0.6,
} as const;

/** Gathers outlines by level and color, and makes a shape of each lot. */
const makeSheet = (options: TPatternOptions, groupId: string) => {
	const lots = new Map<
		string,
		{ level: number; color: string; hasLines: boolean; loops: TVec[][] }
	>();
	const lined = options.hasLines
		? patternStrokeOf(options, {
				kind: "solid",
				color: options.lineColor ?? cityColorsOf(options).ground,
			})
		: null;
	return {
		put: (level: number, color: string, loops: TVec[][], hasLines = false) => {
			const key = `${level}|${color}`;
			let lot = lots.get(key);
			if (!lot) {
				lot = { level, color, hasLines, loops: [] };
				lots.set(key, lot);
			}
			for (const loop of loops) {
				lot.loops.push(loop);
			}
		},
		shapes: (names: (level: number) => string): TShape[] => {
			const idOf = numberedIds("c");
			const origin = middleOf(options.box);
			return [...lots.values()]
				.filter(({ loops }) => loops.length > 0)
				.sort((one, other) => one.level - other.level)
				.map(({ level, color, hasLines, loops }) => {
					const points: TPoint[] = [];
					const edges: TEdge[] = [];
					const edgeOf = (a: string, b: string): TEdge => ({
						id: idOf(),
						a,
						b,
						handleA: null,
						handleB: null,
						color: null,
						width: null,
						isHidden: false,
					});
					for (const loop of loops) {
						const first = points.length;
						for (const [x, y] of loop) {
							points.push({ id: idOf(), x: x + 0, y: y + 0, isDot: false, cornerRadius: null });
						}
						for (let i = 0; i < loop.length; i++) {
							edges.push(edgeOf(points[first + i].id, points[first + ((i + 1) % loop.length)].id));
						}
					}
					return newShape({
						name: names(level),
						groupId,
						points,
						edges,
						origin,
						fill: { kind: "solid", color },
						stroke: hasLines && lined ? lined : NO_STROKE,
					} as Partial<TShape>);
				});
		},
	};
};

/** Where a face of a box looks, for each side of its roof. */
interface IRoofSide {
	facing: TFacing;
	corners: [number, number, number][];
}

/** The sides of a roof, each given round clockwise as it's seen from outside. */
const roofSidesOf = ({ i0, j0, i1, j1, z1, roof, pitch }: IVolume): IRoofSide[] => {
	const top = z1 + pitch;
	const [mi, mj] = [(i0 + i1) / 2, (j0 + j1) / 2];
	switch (roof) {
		case "ridgeI":
			return [
				{
					facing: "slopeLight",
					corners: [
						[i0, mj, top],
						[i1, mj, top],
						[i1, j1, z1],
						[i0, j1, z1],
					],
				},
				{
					facing: "slopeBack",
					corners: [
						[i0, j0, z1],
						[i1, j0, z1],
						[i1, mj, top],
						[i0, mj, top],
					],
				},
			];
		case "ridgeJ":
			return [
				{
					facing: "slopeShade",
					corners: [
						[mi, j0, top],
						[i1, j0, z1],
						[i1, j1, z1],
						[mi, j1, top],
					],
				},
				{
					facing: "slopeBack",
					corners: [
						[i0, j0, z1],
						[mi, j0, top],
						[mi, j1, top],
						[i0, j1, z1],
					],
				},
			];
		case "point":
			return [
				{
					facing: "slopeLight",
					corners: [
						[mi, mj, top],
						[i1, j1, z1],
						[i0, j1, z1],
					],
				},
				{
					facing: "slopeShade",
					corners: [
						[mi, mj, top],
						[i1, j0, z1],
						[i1, j1, z1],
					],
				},
				{
					facing: "slopeBack",
					corners: [
						[i0, j0, z1],
						[mi, mj, top],
						[i0, j1, z1],
					],
				},
				{
					facing: "up",
					corners: [
						[i0, j0, z1],
						[i1, j0, z1],
						[mi, mj, top],
					],
				},
			];
		default:
			return [
				{
					facing: "up",
					corners: [
						[i0, j0, z1],
						[i1, j0, z1],
						[i1, j1, z1],
						[i0, j1, z1],
					],
				},
			];
	}
};

/** Whether corners go round clockwise on the page: a side that does is seen from outside. */
const isTurnedHere = (spots: TVec[]) =>
	spots.reduce((sum, [x, y], i) => {
		const [nextX, nextY] = spots[(i + 1) % spots.length];
		return sum + x * nextY - nextX * y;
	}, 0) > 0.01;

/** Stretches of numbers put together where they meet or overlap. */
const joinedStretches = (stretches: [number, number][]) => {
	const joined: [number, number][] = [];
	for (const [from, to] of stretches.sort((a, b) => a[0] - b[0])) {
		const last = joined[joined.length - 1];
		if (last && from <= last[1] + 1e-6) {
			last[1] = Math.max(last[1], to);
		} else {
			joined.push([from, to]);
		}
	}
	return joined;
};

/** Plots that may overlap as plots that don't, covering the same. */
const unitedPlots = (plots: IPlot[]): IPlot[] => {
	const edges = [...new Set(plots.flatMap(({ j0, j1 }) => [j0, j1]))].sort((a, b) => a - b);
	const open = new Map<string, IPlot>();
	const made: IPlot[] = [];
	const sorted = [...plots].sort((a, b) => a.j0 - b.j0);
	let next = 0;
	let active: IPlot[] = [];
	for (let k = 0; k < edges.length - 1; k++) {
		const [j0, j1] = [edges[k], edges[k + 1]];
		while (next < sorted.length && sorted[next].j0 <= j0) {
			active.push(sorted[next++]);
		}
		active = active.filter((plot) => plot.j1 > j0);
		const here = new Set<string>();
		for (const [i0, i1] of joinedStretches(active.map((plot) => [plot.i0, plot.i1]))) {
			const key = `${i0}|${i1}`;
			here.add(key);
			const known = open.get(key);
			if (known) {
				known.j1 = j1;
			} else {
				const plot = { i0, i1, j0, j1 };
				open.set(key, plot);
				made.push(plot);
			}
		}
		for (const key of [...open.keys()]) {
			if (!here.has(key)) {
				open.delete(key);
			}
		}
	}
	return made;
};

const isTree = (one: TStanding): one is ITree => one.kind === "tree";

export const isometricCityIn = (asked: TPatternOptions): IPatternMade => {
	const options = { ...asked, size: sizeFor(asked.box, asked.size, CITY_CELLS) };
	const { box, seed, city, stray } = options;
	const style = (options.variant || "metropolis") as TCityStyle;
	const group = makeGroup("Isometric city");
	const colors = cityColorsOf(options);
	const sheet = makeSheet(options, group.id);
	const { tallest, highest, towerHeight, usualHeight } = cityHeightsOf(options, {
		width: box.maxX - box.minX,
		height: box.maxY - box.minY,
	});
	const plan = cityPlanOf(options, highest);
	const { view } = plan;
	const horizon = newHorizon(box);
	const shorter = Math.min(box.maxX - box.minX, box.maxY - box.minY);
	/** What a px of a picture 1080 px along its shorter side measures here. */
	const unit = shorter / 1080;
	const shareOf = (value: number) => Math.round(clamp(value, 0, 1) * CITY_SHADES) / CITY_SHADES;

	const shadeOf = (height: number, quarter: number) =>
		city.colorsBy === "quarter"
			? clamp(quarter * 0.85 + (height / tallest) * 0.25, 0, 1)
			: clamp((height / (tallest * 0.85)) ** 0.62 * 0.92 + (quarter - 0.5) * 0.55, 0, 1);

	// Ground: outlines on the plan, cut off at the picture's edges.
	const flat = (level: number, color: string, plots: IPlot[]) =>
		sheet.put(
			level,
			color,
			plots.flatMap(({ i0, j0, i1, j1 }) => {
				const outline = withinBox(
					[view.at(i0, j0), view.at(i1, j0), view.at(i1, j1), view.at(i0, j1)],
					box,
				);
				return outline.length > 2 ? [outline] : [];
			}),
		);

	/** The walls down to water that's sunk so deep: along the two sides away from who looks. */
	const layQuays = (waters: IPlot[], deep: number) => {
		const down = (deep * view.rise) / (2 * view.halfHeight);
		const isWater = (i: number, j: number) =>
			waters.some(({ i0, i1, j0, j1 }) => i > i0 && i < i1 && j > j0 && j < j1);
		const lay = (color: string, corners: [number, number][]) => {
			const outline = withinBox(
				corners.map(([i, j]) => view.at(i, j)),
				box,
			);
			if (outline.length > 2) {
				sheet.put(LEVEL.water + 0.02, color, [outline]);
			}
		};
		for (const { i0, i1, j0, j1 } of waters) {
			const [mi, mj] = [(i0 + i1) / 2, (j0 + j1) / 2];
			if (!isWater(mi, j0 - 0.01)) {
				const end = isWater(i1 + 0.01, mj) ? i1 + down : i1;
				lay(colors.quay.light, [
					[i0, j0],
					[i1, j0],
					[end, j0 + down],
					[i0 + down, j0 + down],
				]);
			}
			if (!isWater(i0 - 0.01, mj)) {
				const end = isWater(mi, j1 + 0.01) ? j1 + down : j1;
				lay(colors.quay.shade, [
					[i0, j0],
					[i0 + down, j0 + down],
					[i0 + down, end],
					[i0, j1],
				]);
			}
		}
	};

	/** Short glints on the water, in twos and threes, where it's laid out by its own places. */
	const ripplesOn = (waters: IPlot[]) =>
		view.halfWidth * 0.04 < unit * 0.7
			? []
			: waters.flatMap(({ i0, i1, j0, j1 }) => {
					const ripples: IPlot[] = [];
					for (let a = Math.ceil(i0 / 1.6); a * 1.6 < i1; a++) {
						for (let b = Math.ceil(j0 / 1.6); b * 1.6 < j1; b++) {
							const own = ownRandom(seed, a, b, 31);
							const [isIn, x, y, long, count] = [own(), own(), own(), own(), own()];
							if (isIn > 0.42) {
								continue;
							}
							for (let k = 0; k < 1 + count * 2; k++) {
								const i = a * 1.6 + x * 1.2 + k * 0.22;
								const j = b * 1.6 + y * 1.2 + k * 0.2;
								const to = i + 0.3 + long * 0.4 - k * 0.1;
								if (i > i0 + 0.4 && to < i1 - 0.2 && j > j0 + 0.4 && j < j1 - 0.2) {
									ripples.push({ i0: i, i1: to, j0: j, j1: j + 0.05 });
								}
							}
						}
					}
					return ripples;
				});

	// Everything that stands, from the front to the back: cell by cell, along the way it's seen.
	const cells: { across: ITrack; down: ITrack; away: number }[] = [];
	plan.alongI.forEach((across, a) => {
		plan.alongJ.forEach((down, b) => {
			cells.push({ across, down, away: a + b });
		});
	});
	cells.sort((one, other) => other.away - one.away);
	const greenAt = new Map<string, ILaidPlace | null>();
	const greenOf = (across: ITrack, down: ITrack) => {
		const key = `${across.index}|${down.index}`;
		let known = greenAt.get(key);
		if (known === undefined) {
			known = plan.greenOf(across, down);
			greenAt.set(key, known);
		}
		return known;
	};
	const towers = towersOn(plan);
	const standing: TStanding[] = [];
	const lawns: IPlot[] = [];
	const patches: IPatch[] = [];
	const pavements: IPlot[] = [];
	const lakes: IPlot[] = [];
	const dashes: IPlot[] = [];
	const laneWide = 0.17 * view.halfWidth;
	const hasCars = city.detail > 0.35 && style !== "blocks" && laneWide > unit * 3;
	/** A street between two crossings: a dashed line down an avenue, stripes to cross at, and cars. */
	const layStreet = (plot: IPlot, isAlongI: boolean, isAvenue: boolean) => {
		const [from, to] = isAlongI ? [plot.i0, plot.i1] : [plot.j0, plot.j1];
		const [near, far] = isAlongI ? [plot.j0, plot.j1] : [plot.i0, plot.i1];
		const wide = far - near;
		const across = (a0: number, a1: number, b0: number, b1: number): IPlot =>
			isAlongI ? { i0: a0, i1: a1, j0: b0, j1: b1 } : { j0: a0, j1: a1, i0: b0, i1: b1 };
		if (style === "blocks" || city.detail <= 0 || view.halfWidth * 0.05 < unit * 0.7) {
			return;
		}
		if (isAvenue && wide > 0.5) {
			const middle = (near + far) / 2;
			for (let at = from + 0.5; at < to - 0.7; at += 0.62) {
				dashes.push(across(at, at + 0.3, middle - 0.022, middle + 0.022));
			}
			for (let at = near + 0.1; at < far - 0.1; at += 0.15) {
				dashes.push(across(from + 0.1, from + 0.32, at, at + 0.075));
			}
		}
		if (!hasCars || wide < 0.45) {
			return;
		}
		const lanes = [near + wide * 0.76, near + wide * 0.24];
		lanes.forEach((lane, side) => {
			const random = ownRandom(seed, Math.round(plot.i0 * 8), Math.round(plot.j0 * 8), 20 + side);
			for (let at = to - 0.55; at > from + 0.6; at -= 0.62) {
				const [isIn, off, shade] = [random(), random(), random()];
				if (isIn < 0.2 * (city.detail + 0.3)) {
					const spot = at + (off - 0.5) * 0.2;
					standing.push(carAt(isAlongI ? spot : lane, isAlongI ? lane : spot, isAlongI, shade));
				}
			}
		});
	};
	for (const { across, down } of cells) {
		const plot: IPlot = { i0: across.from, i1: across.to, j0: down.from, j1: down.to };
		if (!isInSight(plot, view, box, highest)) {
			continue;
		}
		const green = greenOf(across, down);
		if (across.isStreet || down.isStreet) {
			// A street between two blocks of one park is part of it, but for an avenue over a lake.
			const next = (tracks: ITrack[], track: ITrack) =>
				track.isStreet ? (tracks[tracks.indexOf(track) + 1] ?? track) : track;
			const beyond = greenOf(next(plan.alongI, across), next(plan.alongJ, down));
			const isBridge =
				green?.kind === "lake" &&
				((across.isStreet && across.isAvenue) || (down.isStreet && down.isAvenue));
			if (green && green === beyond && !isBridge) {
				(green.kind === "lake" ? lakes : lawns).push(plot);
			} else if (across.isStreet !== down.isStreet) {
				layStreet(plot, down.isStreet, across.isAvenue || down.isAvenue);
			}
			continue;
		}
		const setting: IBlockSetting = {
			style,
			plan,
			seed,
			city,
			stray,
			shadeOf,
			towerHeight,
			usualHeight,
			towers: towers.get(`${across.index}|${down.index}`) ?? [],
			a: across.index,
			b: down.index,
		};
		const made = green ? greenBlock(plot, green, setting) : builtBlock(plot, setting);
		(green ? (green.kind === "lake" ? lakes : lawns) : pavements).push(plot);
		patches.push(...made.patches);
		for (const one of made.standing) {
			standing.push(one);
		}
	}
	flat(LEVEL.pavement, colors.pavement, pavements);
	flat(LEVEL.lawn, colors.lawn, [
		...unitedPlots(lawns),
		...patches.filter(({ kind }) => kind === "lawn"),
	]);
	flat(LEVEL.path, colors.path, unitedPlots(patches.filter(({ kind }) => kind === "path")));

	flat(LEVEL.marking, colors.marking, dashes);
	const pools = patches.filter(({ kind }) => kind === "water");
	flat(LEVEL.water, colors.water, [...unitedPlots(lakes), ...pools]);
	flat(LEVEL.water + 0.01, colors.ripple, ripplesOn(unitedPlots(lakes)));
	layQuays(lakes, 0.3);
	layQuays(pools, 0.1);

	// Shadows: what each box throws on the ground, along the plan.
	const volumes: IVolume[] = [];
	const thrown: IPlot[] = [];
	/** A box and what stands on it, but for shadows that lie inside the one of what they stand on. */
	const gather = (one: IVolume, under: IPlot | null) => {
		volumes.push(one);
		const shadow: IPlot = {
			i0: one.i0 + one.z0 * SHADOW_LENGTH,
			i1: one.i1 + one.z1 * SHADOW_LENGTH,
			j0: one.j0,
			j1: one.j1,
		};
		const isInside =
			under !== null &&
			shadow.i1 <= under.i1 &&
			shadow.i0 >= under.i0 &&
			shadow.j0 >= under.j0 &&
			shadow.j1 <= under.j1;
		if (!isInside) {
			thrown.push(shadow);
		}
		for (const other of one.on) {
			gather(other, isInside ? under : shadow);
		}
	};
	for (const one of standing) {
		if (!isTree(one)) {
			gather(one, null);
		}
	}
	if (city.shadowStrength > 0) {
		flat(LEVEL.shadow, colors.shadow, unitedPlots(thrown));
	}
	const casters = new Map<number, IVolume[]>();
	for (const one of volumes) {
		for (let j = Math.floor(one.j0); j < one.j1; j++) {
			const known = casters.get(j);
			if (known) {
				known.push(one);
			} else {
				casters.set(j, [one]);
			}
		}
	}
	/** Where higher houses beside a roof, and what stands on it, leave it in shade. */
	const shadowsOn = (roof: IVolume): IPlot[] => {
		const plots: IPlot[] = [];
		const seen = new Set<IVolume>();
		for (let j = Math.floor(roof.j0); j < roof.j1; j++) {
			for (const one of casters.get(j) ?? []) {
				const over = one.z1 - roof.z1;
				if (over <= 0.03 || one === roof || seen.has(one) || one.i0 >= roof.i1) {
					continue;
				}
				seen.add(one);
				const plot: IPlot = {
					i0: Math.max(one.i0 + Math.max(one.z0 - roof.z1, 0) * SHADOW_LENGTH, roof.i0),
					i1: Math.min(one.i1 + over * SHADOW_LENGTH, roof.i1),
					j0: Math.max(one.j0, roof.j0),
					j1: Math.min(one.j1, roof.j1),
				};
				if (plot.i1 - plot.i0 > 0.01 && plot.j1 - plot.j0 > 0.01) {
					plots.push(plot);
				}
			}
		}
		return plots.length > 1 ? unitedPlots(plots) : plots;
	};

	const hasDetail = city.detail > 0 && style !== "blocks";
	const floors = FLOOR * Math.max(Math.ceil((LEAST_FLOOR * unit) / (FLOOR * view.rise)), 1);
	const steps =
		WINDOW_STEP * Math.max(Math.ceil((LEAST_WINDOW * unit) / (WINDOW_STEP * view.halfWidth)), 1);

	const seen = (level: number, color: string, face: IFace, hasLines = false) => {
		// The horizon keeps to the other three sides of the picture; the top one cuts it here.
		const pieces = horizon
			.seenOf(face)
			.map((piece) => (piece.some(([, y]) => y < box.minY) ? withinBox(piece, box) : piece))
			.filter((piece) => piece.length > 2);
		if (pieces.length > 0) {
			sheet.put(level, color, pieces, hasLines);
		}
		return pieces.length > 0;
	};

	/** What's on a wall: `along` gives the place on the page so far along it and so high up. */
	const windowsOn = (
		one: IVolume,
		facing: "light" | "shade",
		long: number,
		along: (at: number, z: number) => TVec,
		level: number,
	) => {
		const share = shareOf(one.shade);
		const random = seededRandom(one.salt * 2 + (facing === "light" ? 1 : 0));
		const [tall, wide] = [one.z1 - one.z0, long];
		const count = Math.floor((tall - 0.12) / floors);
		const columns = Math.floor((wide - 0.08) / steps);
		if (count < 1 || columns < 1 || one.windows === "none") {
			return;
		}
		const lit = city.litShare * one.lit;
		const quad = (from: number, to: number, low: number, high: number): IFace => ({
			upper: [along(from, high), along(to, high)],
			lower: [along(from, low), along(to, low)],
		});
		const margin = (wide - columns * steps) / 2;
		const unlit = colors.inset(share, facing, facing === "light" ? -0.2 : -0.26);
		const zOf = (floor: number) => one.z0 + 0.1 + floor * floors;
		if (one.windows === "strips") {
			for (let column = 0; column < columns; column++) {
				const from = margin + (column + 0.28) * steps;
				seen(level, unlit, quad(from, from + steps * 0.44, one.z0 + 0.1, one.z1 - 0.1));
			}
		}
		for (let floor = 0; floor < count; floor++) {
			const low = zOf(floor) + floors * 0.2;
			const high = low + floors * 0.52;
			// Now and then a whole floor is lit, or a wall stays dark.
			const isWhole = random() < lit * 0.22;
			if (one.windows === "bands") {
				const color = isWhole ? colors.lit : unlit;
				seen(level, color, quad(margin * 0.6 + 0.02, wide - margin * 0.6 - 0.02, low, high));
				continue;
			}
			for (let column = 0; column < columns; column++) {
				const from = margin + (column + 0.24) * steps;
				const face = quad(from, from + steps * 0.52, low, high);
				const isLit = random() < lit * (isWhole ? 3 : 0.55);
				if (isLit) {
					seen(level + 0.1, colors.lit, face);
				} else if (one.windows === "grid") {
					seen(level, unlit, face);
				}
			}
		}
	};

	const drawBox = (one: IVolume, level: number) => {
		const { i0, j0, i1, j1, z0, z1 } = one;
		const faces: IFace[] = [];
		const share = shareOf(one.shade);
		const wall = (facing: "light" | "shade", face: IFace) => {
			faces.push(face);
			const color = one.isGreen
				? facing === "light"
					? colors.tree.light
					: colors.tree.shade
				: colors.faceOf(share, facing);
			return seen(level, color, face, true);
		};
		const isRidged = one.roof === "ridgeI" || one.roof === "ridgeJ";
		const top = z1 + one.pitch;
		const gableOf = (from: TVec, to: TVec, low: [TVec, TVec], ridge: TVec): IFace => ({
			upper: [from, ridge, to],
			lower: low,
		});
		// The side the light's on, along `i`, and the one in shade, along `j`.
		const lit = wall(
			"light",
			one.roof === "ridgeJ"
				? gableOf(
						view.at(i0, j1, z1),
						view.at(i1, j1, z1),
						[view.at(i0, j1, z0), view.at(i1, j1, z0)],
						view.at((i0 + i1) / 2, j1, top),
					)
				: {
						upper: [view.at(i0, j1, z1), view.at(i1, j1, z1)],
						lower: [view.at(i0, j1, z0), view.at(i1, j1, z0)],
					},
		);
		const shaded = wall(
			"shade",
			one.roof === "ridgeI"
				? gableOf(
						view.at(i1, j1, z1),
						view.at(i1, j0, z1),
						[view.at(i1, j1, z0), view.at(i1, j0, z0)],
						view.at(i1, (j0 + j1) / 2, top),
					)
				: {
						upper: [view.at(i1, j1, z1), view.at(i1, j0, z1)],
						lower: [view.at(i1, j1, z0), view.at(i1, j0, z0)],
					},
		);
		if (hasDetail || style === "blocks") {
			if (lit) {
				windowsOn(one, "light", i1 - i0, (at, z) => view.at(i0 + at, j1, z), level + 0.3);
			}
			if (shaded) {
				windowsOn(one, "shade", j1 - j0, (at, z) => view.at(i1, j1 - at, z), level + 0.3);
			}
		}
		const roofShare = shareOf(one.roofShade);
		if (one.roof === "saw") {
			// Each ridge is upright towards the light and slopes away behind, the front one first.
			const count = Math.max(Math.round((j1 - j0) / 0.5), 1);
			const step = (j1 - j0) / count;
			for (let k = count - 1; k >= 0; k--) {
				const [back, front] = [j0 + k * step, j0 + (k + 1) * step];
				const pane = faceOf([
					view.at(i0, front, z1),
					view.at(i1, front, z1),
					view.at(i1, front, top),
					view.at(i0, front, top),
				]);
				const side = faceOf([
					view.at(i1, front, z1),
					view.at(i1, front, top),
					view.at(i1, back, z1),
				]);
				const slope = faceOf([
					view.at(i0, front, top),
					view.at(i1, front, top),
					view.at(i1, back, z1),
					view.at(i0, back, z1),
				]);
				seen(level, colors.inset(roofShare, "light", -0.12), pane, true);
				seen(level, colors.faceOf(share, "shade"), side, true);
				seen(level, colors.faceOf(roofShare, "up"), slope, true);
				for (const face of [pane, side, slope]) {
					horizon.cover(face);
				}
			}
		} else {
			for (const { facing, corners } of roofSidesOf(one)) {
				const spots = corners.map(([i, j, z]) => view.at(i, j, z));
				if (!isTurnedHere(spots)) {
					continue;
				}
				const face = faceOf(spots);
				const color = one.isGreen ? colors.lawn : colors.faceOf(roofShare, facing);
				const isSeen = seen(level, color, face, true);
				faces.push(face);
				if (!isSeen || isRidged || one.roof === "point") {
					continue;
				}
				// A rim round the roof, and what lies in shade on it.
				const rim = 0.055;
				if (
					hasDetail &&
					!one.isGreen &&
					rim * view.halfWidth > unit * 1.1 &&
					i1 - i0 > 0.3 &&
					j1 - j0 > 0.3
				) {
					seen(
						level + 0.3,
						colors.inset(roofShare, "up", -0.1),
						faceOf([
							view.at(i0 + rim, j0 + rim, z1),
							view.at(i1 - rim, j0 + rim, z1),
							view.at(i1 - rim, j1 - rim, z1),
							view.at(i0 + rim, j1 - rim, z1),
						]),
					);
				}
				if (city.shadowStrength > 0) {
					for (const plot of shadowsOn(one)) {
						seen(
							level + 0.4,
							colors.shadow,
							faceOf([
								view.at(plot.i0, plot.j0, z1),
								view.at(plot.i1, plot.j0, z1),
								view.at(plot.i1, plot.j1, z1),
								view.at(plot.i0, plot.j1, z1),
							]),
						);
					}
				}
			}
		}
		return faces;
	};

	/** A round one, as wide as fits its plot: a drum, a dome or a cone. */
	const drawRound = (one: IVolume, level: number) => {
		const radius = Math.min(one.i1 - one.i0, one.j1 - one.j0) / 2;
		const [i, j] = [(one.i0 + one.i1) / 2, (one.j0 + one.j1) / 2];
		const share = shareOf(one.shade);
		const [wide, deep] = [
			radius * Math.SQRT2 * view.halfWidth,
			radius * Math.SQRT2 * view.halfHeight,
		];
		const sides = clamp(Math.round(wide / (3 * unit)), 4, 14);
		const foot = view.at(i, j, one.z0);
		const head = view.at(i, j, one.z1);
		/**
		 * From the left at 0 to the right at 1, along the front of a ring: always round the same
		 * corners, so what meets there meets exactly.
		 */
		const front = ([x, y]: TVec, from: number, to: number): TVec[] => {
			const stops = new Set([from, to]);
			for (const stop of [0.42, 0.68, ...Array.from({ length: sides + 1 }, (_, k) => k / sides)]) {
				if (stop > from && stop < to) {
					stops.add(stop);
				}
			}
			return [...stops]
				.sort((a, b) => a - b)
				.map((stop) => {
					const angle = Math.PI * (1 - stop);
					return [x + Math.cos(angle) * wide, y + Math.sin(angle) * deep];
				});
		};
		const parts: [TFacing, number, number][] = [
			["light", 0, 0.42],
			["slopeShade", 0.42, 0.68],
			["shade", 0.68, 1],
		];
		const faces: IFace[] = [];
		if (one.kind === "dome") {
			const tall = Math.max(head[1] < foot[1] ? foot[1] - head[1] : 1, 1);
			const over = (from: number, to: number) =>
				Array.from({ length: sides + 1 }, (_, k): TVec => {
					const angle = Math.PI * (1 - lerp(from, to, k / sides));
					return [foot[0] + Math.cos(angle) * wide, foot[1] - Math.sin(angle) * tall];
				});
			const whole: IFace = { upper: over(0, 1), lower: front(foot, 0, 1) };
			seen(level, colors.faceOf(share, "up"), whole, true);
			// The side in shade, bounded by a curve down from the top.
			const bend = Array.from({ length: sides + 1 }, (_, k): TVec => {
				const angle = (Math.PI / 2) * (k / sides);
				return [
					foot[0] + Math.sin(angle) * wide * 0.35,
					foot[1] + deep * 0.92 - (tall + deep * 0.92) * Math.cos(angle),
				];
			});
			const [lastX] = bend[bend.length - 1];
			const right = over(0.5, 1);
			const under = front(foot, 0, 1).filter(([x]) => x > lastX + 0.01);
			seen(level + 0.3, colors.faceOf(share, "slopeShade"), {
				upper: right,
				lower: [...bend, ...under],
			});
			faces.push(whole);
			return faces;
		}
		for (const [facing, from, to] of parts) {
			const face: IFace = { upper: front(head, from, to), lower: front(foot, from, to) };
			seen(level, colors.faceOf(share, facing), face);
			faces.push(face);
		}
		const lid: IFace = {
			upper: Array.from({ length: sides + 1 }, (_, k): TVec => {
				const angle = Math.PI * (1 - k / sides);
				return [head[0] + Math.cos(angle) * wide, head[1] - Math.sin(angle) * deep];
			}),
			lower: front(head, 0, 1),
		};
		seen(level, colors.faceOf(shareOf(one.roofShade), "up"), lid, true);
		faces.push(lid);
		if (one.windows !== "none" && hasDetail) {
			const count = Math.floor((one.z1 - one.z0 - 0.12) / floors);
			const random = seededRandom(one.salt);
			for (let floor = 0; floor < count; floor++) {
				const low = one.z0 + 0.1 + (floor + 0.2) * floors;
				const isLit = random() < city.litShare * 0.4;
				seen(level + 0.3, isLit ? colors.lit : colors.inset(share, "shade", isLit ? 0 : -0.05), {
					upper: front(view.at(i, j, low + floors * 0.5), 0.04, 0.96),
					lower: front(view.at(i, j, low), 0.04, 0.96),
				});
			}
		}
		return faces;
	};

	const drawVolume = (one: IVolume, level: number) => {
		const faces = one.kind === "box" ? drawBox(one, level) : drawRound(one, level);
		// What stands on it is nearer than all of what's behind, and lies over it.
		for (const other of one.on) {
			drawVolume(other, level + 1);
		}
		for (const face of faces) {
			horizon.cover(face);
		}
	};

	const drawTree = ({ i, j, radius, height, isPointed, isSail }: ITree) => {
		const { light, shade } = isSail ? colors.sail : colors.tree;
		const [x, y] = view.at(i, j);
		const wide = radius * Math.SQRT2 * view.halfWidth;
		if (wide < unit * 4.4) {
			return;
		}
		if (isPointed) {
			const tip: TVec = [x, y - height * view.rise];
			const low = wide * 0.5;
			const left = faceOf([[x - wide, y], tip, [x, y + low]]);
			const right = faceOf([tip, [x + wide, y], [x, y + low]]);
			seen(1, light, left);
			seen(1, shade, right);
			horizon.cover(left);
			horizon.cover(right);
			return;
		}
		const sides = clamp(Math.round(wide * 1.2), 4, 9);
		const middle = y - Math.max(height * view.rise * 0.72, wide * 0.85);
		const arc = (from: number, to: number, [cx, cy]: TVec, across: number, tall: number): TVec[] =>
			Array.from({ length: sides + 1 }, (_, k) => {
				const angle = Math.PI * lerp(from, to, k / sides);
				return [cx - Math.cos(angle) * across, cy - Math.sin(angle) * tall];
			});
		// A crown right down to the ground, lit from the upper left.
		const crown: IFace = {
			upper: arc(0, 1, [x, middle], wide, wide),
			lower: arc(0, 1, [x, middle], wide, middle - y - wide * 0.2),
		};
		seen(1, colors.tree.shade, crown);
		seen(1.3, colors.tree.light, {
			upper: arc(0, 1, [x - wide * 0.12, middle - wide * 0.04], wide * 0.84, wide * 0.92),
			lower: arc(0, 1, [x - wide * 0.12, middle - wide * 0.04], wide * 0.84, -wide * 0.42),
		});
		horizon.cover(crown);
	};

	for (const one of standing) {
		if (isTree(one)) {
			drawTree(one);
		} else {
			drawVolume(one, 1);
		}
	}
	return {
		shapes: [
			{ ...backdropOf({ box, colors: [colors.ground] }, group.id), name: "Streets" },
			...sheet.shapes((level) =>
				level < 0.15
					? "Pavement"
					: level < 0.35
						? "Park"
						: level < 0.55
							? "Water"
							: level < 1
								? "Shadows"
								: "Buildings",
			),
		],
		groups: [group],
	};
};

/** Whether anything on a stretch of the plan, as high as the highest stands, is in the picture. */
const isInSight = (
	{ i0, j0, i1, j1 }: IPlot,
	view: ICityPlan["view"],
	box: TPatternOptions["box"],
	highest: number,
) =>
	view.at(i1, j0)[0] > box.minX &&
	view.at(i0, j1)[0] < box.maxX &&
	view.at(i1, j1)[1] > box.minY &&
	view.at(i0, j0)[1] - (highest + 1) * view.rise < box.maxY;

/** The plots the towers put down by hand take, by the block they're in: none on another's. */
const towersOn = (plan: ICityPlan) => {
	const blocks = (tracks: ITrack[]) => tracks.filter((track) => !track.isStreet);
	const taken = new Map<string, { place: ILaidPlace; plot: IPlot }[]>();
	for (const place of plan.places) {
		if (place.kind !== "tower") {
			continue;
		}
		let best: { key: string; plot: IPlot; off: number } | null = null;
		for (const across of blocks(plan.alongI)) {
			for (const down of blocks(plan.alongJ)) {
				const wide = Math.min(2, across.to - across.from, down.to - down.from) - 0.28;
				// Just where it's put, but for the block's edges.
				const near = (at: number, { from, to }: ITrack) =>
					clamp(at - wide / 2, from + 0.14, Math.max(to - 0.14 - wide, from + 0.14));
				const key = `${across.index}|${down.index}`;
				const [i0, j0] = [near(place.i, across), near(place.j, down)];
				const plot = { i0, j0, i1: i0 + wide, j1: j0 + wide };
				const off = Math.hypot(i0 + wide / 2 - place.i, j0 + wide / 2 - place.j);
				const isFree = !(taken.get(key) ?? []).some(
					(one) =>
						one.plot.i0 < plot.i1 &&
						plot.i0 < one.plot.i1 &&
						one.plot.j0 < plot.j1 &&
						plot.j0 < one.plot.j1,
				);
				if (isFree && (!best || off < best.off)) {
					best = { key, plot, off };
				}
			}
		}
		if (best) {
			taken.set(best.key, [...(taken.get(best.key) ?? []), { place, plot: best.plot }]);
		}
	}
	return taken;
};
