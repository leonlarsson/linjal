import { clamp, lerp, seededRandom, type TVec } from "#/lib/math";

import { builtBlock, greenBlock, type IBlockSetting, type IPatch } from "./patternCityBlocks";
import { dressed, type ITree, type IVolume, type TStanding } from "./patternCityBuildings";
import { CITY_SHADES, type TFacing } from "./patternCityColors";
import {
	cityHeightsOf,
	cityPlanOf,
	type ICityPlan,
	type ICityView,
	type ILaidPlace,
	type IPlot,
	type ITrack,
	ownRandom,
	type TCityStyle,
} from "./patternCityPlan";
import {
	facePart,
	type ICityLayer,
	type ICityPart,
	LEVEL,
	lampPart,
	newCitySheet,
	PART,
	type TCitySheet,
	treePart,
} from "./patternCitySheet";
import { throwFor } from "./patternCityThings";
import { type IRoad, type ISailing, roadsOf, sailingOn } from "./patternCityTraffic";
import {
	type ILakeGlints,
	type ILamp,
	type IPane,
	isMirroredIn,
	LAKE_DEPTH,
	layWater,
} from "./patternCityWater";
import { faceOf, type IFace, type IHorizonPart, newHorizon } from "./patternHorizon";
import { middleOf, sizeFor, type TPatternOptions, withinBox } from "./patternParts";

/**
 * An Isometric city as it's built, whatever the hour and before anything moves in it. It's planned
 * (`patternCityPlan.ts`), built up block by block (`patternCityBlocks.ts`) and drawn here, from
 * the front to the back. What each face shows over all that's nearer is cut out exactly
 * (`patternHorizon.ts`), so nothing nearer has to be drawn over it, the order of what's on the
 * ground stops mattering, and thousands of faces are gathered into a few dozen shapes.
 * Only what stands on a building, or is printed on it, lies on a level over it.
 *
 * What moves or changes with the light is handed on as it was found on the way: every window that
 * can be lit, the streets, the boats, and for each place what's in front of it.
 */

/** How high one floor is, and how far apart windows are, in plots. */
const FLOOR = 0.34;
const WINDOW_STEP = 0.3;
/** The least a floor and a window's place measure, in px of a picture 1080 px along its shorter side. */
const LEAST_FLOOR = 11;
const LEAST_WINDOW = 9;

/** How many cells a square of a plot's width counts for: how small plots can be goes by it. */
export const CITY_CELLS = 3.3;

/** How tall something is that a beacon can be on: in plots, and as a share of the tallest in sight. */
const LEAST_TIP = 1.8;
const TIP_FROM = 0.5;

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

/** A round patch on the ground about a place on the plan. */
const roundOf = (view: ICityView, i: number, j: number, reach: number, sides: number): TVec[] => {
	const [x, y] = view.at(i, j);
	const wide = reach * Math.SQRT2;

	return Array.from({ length: sides }, (_, k) => {
		const angle = (k / sides) * Math.PI * 2;

		return [
			x + Math.cos(angle) * wide * view.halfWidth,
			y + Math.sin(angle) * wide * view.halfHeight,
		];
	});
};

const isTree = (one: TStanding): one is ITree => one.kind === "tree";

/** A window that can have a light on: what's seen of it, and how many have to be lit for it to be. */
export interface ICityWindow {
	loops: TVec[][];
	/** What the lakes before it show of it. */
	inWater: TVec[][];
	litFrom: number;
	/** Where in the flow it's most likely to be lit. */
	turn: number;
	/** Which of the city's lights it has, as a number from 0 to 1. */
	deal: number;
}

/** The very top of something tall, where a beacon can be: what's seen of it and of the glow round it. */
export interface ICityTip {
	at: TVec;
	light: TVec[][];
	glow: TVec[][];
	/** How far down the list of the tallest it is, from 0 to 1. */
	rank: number;
	turn: number;
	deal: number;
}

/** A glint on the water, along `i` from its middle. */
export interface IRipple {
	i: number;
	j: number;
	long: number;
	turn: number;
}

export interface IBuiltCity {
	view: ICityView;
	/** What a px of a picture 1080 px along its shorter side measures here. */
	unit: number;
	layers: ICityLayer[];
	/** The shadows everything throws, so long for how high it stands: on the ground, and on roofs. */
	shadowsAt: (length: number) => { layers: ICityLayer[]; ground: IPlot[] };
	windows: ICityWindow[];
	tips: ICityTip[];
	roads: IRoad[];
	boats: ISailing[];
	ripples: IRipple[];
	glints: ILakeGlints;
	/** What stands in front of a place on the plan, taken from the back of what's there; none out of sight. */
	frontOf: (i: number, j: number) => IHorizonPart | null;
}

/** Room at either side of a stretch of the plan for what moves past its edge, in plots. */
const BESIDE = 0.7;

/** The settings a city is built by: the rest only color it, light it or move it. */
const builtBy = (options: TPatternOptions) => {
	const { box, size, seed, variant, stray, height, city } = options;
	const { hour, clouds, contrast, shadowStrength, traffic, lights, trees, colorSets, ...own } =
		city;

	return JSON.stringify([
		box,
		size,
		seed,
		variant,
		stray,
		height,
		own,
		// Trees in the parks' own color are one shape, and those with their own are another.
		trees.map(({ color, ...tree }) => [tree, color === null]),
		colorSets.map(({ colors, ...set }) => set),
		// Which lamp has which light: how strong that is is a color's to say.
		lights.filter(({ kind }) => kind === "lamps").map(({ id }) => id),
	]);
};

/** The last few cities built: one that plays, or has a color dragged, is built once. */
const MOST_KEPT = 4;
const kept = new Map<string, IBuiltCity>();

export const builtCityOf = (asked: TPatternOptions): IBuiltCity => {
	const options = { ...asked, size: sizeFor(asked.box, asked.size, CITY_CELLS) };
	const key = builtBy(options);
	const known = kept.get(key) ?? buildCity(options);
	// The one asked for last is the last to go.
	kept.delete(key);
	kept.set(key, known);

	if (kept.size > MOST_KEPT) {
		kept.delete(kept.keys().next().value as string);
	}

	return known;
};

const buildCity = (options: TPatternOptions): IBuiltCity => {
	const { box, seed, city, stray } = options;
	const cityStyle = (options.variant || "metropolis") as TCityStyle;
	const sheet = newCitySheet();
	const origin = middleOf(box);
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
	const flatOn = (on: TCitySheet, level: number, part: ICityPart, plots: IPlot[]) =>
		on.put(
			level,
			part,
			plots.flatMap(({ i0, j0, i1, j1 }) => {
				const outline = withinBox(
					[view.at(i0, j0), view.at(i1, j0), view.at(i1, j1), view.at(i0, j1)],
					box,
				);

				return outline.length > 2 ? [outline] : [];
			}),
		);

	const flat = (level: number, part: ICityPart, plots: IPlot[]) =>
		flatOn(sheet, level, part, plots);

	/** The walls down to water that's sunk so deep: along the two sides away from who looks. */
	const layQuays = (waters: IPlot[], deep: number) => {
		const down = (deep * view.rise) / (2 * view.halfHeight);
		const isWater = (i: number, j: number) =>
			waters.some(({ i0, i1, j0, j1 }) => i > i0 && i < i1 && j > j0 && j < j1);
		const lay = (part: ICityPart, corners: [number, number][]) => {
			const outline = withinBox(
				corners.map(([i, j]) => view.at(i, j)),
				box,
			);

			if (outline.length > 2) {
				sheet.put(LEVEL.water + 0.02, part, [outline]);
			}
		};

		for (const { i0, i1, j0, j1 } of waters) {
			const [mi, mj] = [(i0 + i1) / 2, (j0 + j1) / 2];

			if (!isWater(mi, j0 - 0.01)) {
				const end = isWater(i1 + 0.01, mj) ? i1 + down : i1;
				lay(PART.quayLight, [
					[i0, j0],
					[i1, j0],
					[end, j0 + down],
					[i0 + down, j0 + down],
				]);
			}

			if (!isWater(i0 - 0.01, mj)) {
				const end = isWater(mi, j1 + 0.01) ? j1 + down : j1;
				lay(PART.quayShade, [
					[i0, j0],
					[i0 + down, j0 + down],
					[i0 + down, end],
					[i0, j1],
				]);
			}
		}
	};

	/** Short glints on the water, in twos and threes, where it's laid out by its own places. */
	const ripplesOn = (waters: IPlot[]): IRipple[] =>
		view.halfWidth * 0.04 < unit * 0.7
			? []
			: waters.flatMap(({ i0, i1, j0, j1 }) => {
					const ripples: IRipple[] = [];

					for (let a = Math.ceil(i0 / 1.6); a * 1.6 < i1; a++) {
						for (let b = Math.ceil(j0 / 1.6); b * 1.6 < j1; b++) {
							const own = ownRandom(seed, a, b, 31);
							const [isIn, x, y, long, count, turn] = [own(), own(), own(), own(), own(), own()];

							if (isIn > 0.42) {
								continue;
							}

							for (let k = 0; k < 1 + count * 2; k++) {
								const from = a * 1.6 + x * 1.2 + k * 0.22;
								const j = b * 1.6 + y * 1.2 + k * 0.2;
								const to = from + 0.3 + long * 0.4 - k * 0.1;

								if (from > i0 + 0.4 && to < i1 - 0.2 && j > j0 + 0.4 && j < j1 - 0.2) {
									ripples.push({ i: (from + to) / 2, j, long: to - from, turn: turn + k * 0.12 });
								}
							}
						}
					}

					return ripples;
				});

	// Everything that stands, from the front to the back: cell by cell, along the way it's seen.
	const cells: { across: ITrack; down: ITrack; a: number; b: number; away: number }[] = [];
	plan.alongI.forEach((across, a) => {
		plan.alongJ.forEach((down, b) => {
			cells.push({ across, down, a, b, away: a + b });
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
	const towers = towersOn(plan, box);
	/** A tall house cut off by the picture's edge looks like a mistake; low ones just go on past it. */
	const roomOver = ({ i0, j0 }: IPlot) =>
		Math.max((view.at(i0, j0)[1] - box.minY) / view.rise - 0.6, tallest * 0.4, 1);
	/** What stands in each cell, from the front, and whether anything moves there. */
	const standing: { cell: string; isOpen: boolean; ones: TStanding[] }[] = [];
	const boats: ISailing[] = [];
	const lawns: IPlot[] = [];
	const patches: IPatch[] = [];
	const pavements: IPlot[] = [];
	const lakes: IPlot[] = [];
	const dashes: IPlot[] = [];
	const lamps: TVec[] = [];
	/** A street between two crossings: a dashed line down an avenue and stripes to cross at. */
	const layStreet = (plot: IPlot, isAlongI: boolean, isAvenue: boolean) => {
		const [from, to] = isAlongI ? [plot.i0, plot.i1] : [plot.j0, plot.j1];
		const [near, far] = isAlongI ? [plot.j0, plot.j1] : [plot.i0, plot.i1];
		const wide = far - near;
		const across = (a0: number, a1: number, b0: number, b1: number): IPlot =>
			isAlongI ? { i0: a0, i1: a1, j0: b0, j1: b1 } : { j0: a0, j1: a1, i0: b0, i1: b1 };
		// Street lights, now on one side and now on the other.
		const apart = isAvenue ? 0.95 : 1.25;
		const lights = Math.max(Math.round((to - from) / apart), 1);

		for (let k = 0; k < lights && view.halfWidth * 0.3 > unit * 3; k++) {
			const at = lerp(from, to, (k + 0.5) / lights);
			const over = k % 2 === 0 ? near + 0.06 : far - 0.06;
			lamps.push(isAlongI ? [at, over] : [over, at]);
		}

		if (cityStyle === "blocks" || city.detail <= 0 || view.halfWidth * 0.05 < unit * 0.7) {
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
	};
	/** A street between two blocks of one park is part of it, but for an avenue over a lake. */
	const parkOver = (across: ITrack, down: ITrack) => {
		const green = greenOf(across, down);
		const next = (tracks: ITrack[], track: ITrack) =>
			track.isStreet ? (tracks[tracks.indexOf(track) + 1] ?? track) : track;
		const [beside, below] = [next(plan.alongI, across), next(plan.alongJ, down)];
		const isBridge =
			green?.kind === "lake" &&
			((across.isStreet && across.isAvenue) || (down.isStreet && down.isAvenue));

		return green &&
			!isBridge &&
			green === greenOf(beside, below) &&
			green === greenOf(beside, down) &&
			green === greenOf(across, below)
			? green
			: null;
	};
	/** A building in the colors its place in the city gives it: the pattern's own, or a set's. */
	const inItsColors = (
		one: IVolume,
		{ isPlain, near, a, b }: { isPlain: boolean; near: ILaidPlace[]; a: number; b: number },
	): IVolume => {
		const dress = { wallSet: 0, roofSet: 0, isPlain };
		city.colorSets.forEach(({ id, covers, placeId, share }, k) => {
			const isThere =
				placeId === null || one.placeId === placeId || near.some((place) => place.id === placeId);

			if (!isThere || throwFor(seed, id, a, b) >= share) {
				return;
			}

			if (covers !== "roofs") {
				dress.wallSet = k + 1;
			}

			if (covers !== "walls") {
				dress.roofSet = k + 1;
			}
		});

		return dressed(one, dress);
	};

	for (const { across, down, a, b } of cells) {
		const plot: IPlot = { i0: across.from, i1: across.to, j0: down.from, j1: down.to };

		if (!isInSight(plot, view, box, highest)) {
			continue;
		}

		const cell = `${a}|${b}`;

		if (across.isStreet || down.isStreet) {
			const park = parkOver(across, down);

			if (park) {
				(park.kind === "lake" ? lakes : lawns).push(plot);
			} else {
				standing.push({ cell, isOpen: true, ones: [] });

				if (across.isStreet !== down.isStreet) {
					layStreet(plot, down.isStreet, across.isAvenue || down.isAvenue);
				}
			}

			continue;
		}

		const green = greenOf(across, down);
		const style = plan.styleOf(across, down) ?? cityStyle;
		const setting: IBlockSetting = {
			style,
			plan,
			seed,
			city,
			stray,
			shadeOf,
			towerHeight,
			usualHeight,
			roomOver,
			towers: towers.get(`${across.index}|${down.index}`) ?? [],
			a: across.index,
			b: down.index,
		};
		const made = green ? greenBlock(plot, green, setting) : builtBlock(plot, setting);
		(green ? (green.kind === "lake" ? lakes : lawns) : pavements).push(plot);
		patches.push(...made.patches);
		const boat =
			green?.kind === "lake" && setting.towers.length === 0
				? sailingOn(plot, seed, across.index, down.index)
				: null;

		if (boat) {
			boats.push(boat);
		}

		const near = plan.centersOf(across, down);
		const ones = made.standing.map((one, k) =>
			isTree(one)
				? one
				: inItsColors(one, {
						isPlain: style === "blocks",
						near,
						a: across.index * 64 + (made.isAlike ? 0 : k),
						b: down.index,
					}),
		);
		standing.push({ cell, isOpen: boat !== null, ones });
	}

	flat(LEVEL.pavement, PART.pavement, pavements);
	flat(LEVEL.lawn, PART.lawn, [
		...unitedPlots(lawns),
		...patches.filter(({ kind }) => kind === "lawn"),
	]);
	flat(LEVEL.path, PART.path, unitedPlots(patches.filter(({ kind }) => kind === "path")));

	flat(LEVEL.marking, PART.marking, dashes);
	// From afar a lamp is one small patch, and up close a round one with a brighter middle.
	const isClose = view.halfWidth * 0.3 >= unit * 10;
	const room = view.halfWidth;
	const streetLamps: ILamp[] = [];
	const lampLights = city.lights.flatMap(({ kind }, at) => (kind === "lamps" ? [at] : []));

	for (const [i, j] of lampLights.length > 0 ? lamps : []) {
		const own = ownRandom(seed, Math.round(i * 20), Math.round(j * 20), 51)();
		const at = lampLights[Math.floor(own * lampLights.length)];
		const [x, y] = view.at(i, j);
		streetLamps.push({ i, j, at });

		if (x < box.minX - room || x > box.maxX + room || y < box.minY - room || y > box.maxY + room) {
			continue;
		}

		for (const [reach, isNear] of [
			[0.5, false],
			[0.27, true],
		] as const) {
			if (isNear && !isClose) {
				continue;
			}

			const pool = withinBox(roundOf(view, i, j, reach, isClose ? 16 : 10), box);

			if (pool.length > 2) {
				sheet.put(LEVEL.lamp + (isNear ? 0.01 : 0), lampPart(at, isNear), [pool]);
			}
		}
	}

	const pools = patches.filter(({ kind }) => kind === "water");
	flat(LEVEL.water, PART.water, [...unitedPlots(lakes), ...pools]);
	layQuays(lakes, LAKE_DEPTH);
	layQuays(pools, 0.1);

	const volumes: IVolume[] = [];
	const gather = (one: IVolume) => {
		volumes.push(one);
		one.on.forEach(gather);
	};

	for (const { ones } of standing) {
		for (const one of ones) {
			if (!isTree(one)) {
				gather(one);
			}
		}
	}

	/** What a box throws on what lies so high, along the plan. */
	const shadowOf = (one: IVolume, z: number, length: number): IPlot => {
		const [near, far] = [Math.max(one.z0 - z, 0) * length, (one.z1 - z) * length];

		return {
			i0: one.i0 + Math.min(near, far),
			i1: one.i1 + Math.max(near, far),
			j0: one.j0,
			j1: one.j1,
		};
	};
	/** What the houses throw on the ground, but for shadows that lie inside the one of what they stand on. */
	const shadowsOnGround = (length: number) => {
		const thrown: IPlot[] = [];
		const throwAll = (one: IVolume, under: IPlot | null) => {
			const shadow = shadowOf(one, 0, length);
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
				throwAll(other, isInside ? under : shadow);
			}
		};

		for (const { ones } of standing) {
			for (const one of ones) {
				if (!isTree(one)) {
					throwAll(one, null);
				}
			}
		}

		return unitedPlots(thrown);
	};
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
	const shadowsOn = (roof: IVolume, length: number): IPlot[] => {
		const plots: IPlot[] = [];
		const seen = new Set<IVolume>();

		for (let j = Math.floor(roof.j0); j < roof.j1; j++) {
			for (const one of casters.get(j) ?? []) {
				const over = one.z1 - roof.z1;

				if (over <= 0.03 || one === roof || seen.has(one)) {
					continue;
				}

				seen.add(one);
				const shadow = shadowOf(one, roof.z1, length);
				const plot: IPlot = {
					i0: Math.max(shadow.i0, roof.i0),
					i1: Math.min(shadow.i1, roof.i1),
					j0: Math.max(shadow.j0, roof.j0),
					j1: Math.min(shadow.j1, roof.j1),
				};

				if (plot.i1 - plot.i0 > 0.01 && plot.j1 - plot.j0 > 0.01) {
					plots.push(plot);
				}
			}
		}

		return plots.length > 1 ? unitedPlots(plots) : plots;
	};

	const hasDetailOn = ({ isPlain }: IVolume) => city.detail > 0 && !isPlain;
	const floors = FLOOR * Math.max(Math.ceil((LEAST_FLOOR * unit) / (FLOOR * view.rise)), 1);
	const steps =
		WINDOW_STEP * Math.max(Math.ceil((LEAST_WINDOW * unit) / (WINDOW_STEP * view.halfWidth)), 1);

	/** The horizon keeps to the other three sides of the picture; the top one cuts it here. */
	const withinTop = (pieces: TVec[][]) =>
		pieces
			.map((piece) => (piece.some(([, y]) => y < box.minY) ? withinBox(piece, box) : piece))
			.filter((piece) => piece.length > 2);
	const seen = (level: number, part: ICityPart, face: IFace, hasLines = false) => {
		const pieces = withinTop(horizon.seenOf(face));

		if (pieces.length > 0) {
			sheet.put(level, part, pieces, hasLines);
		}

		return pieces.length > 0;
	};
	const windows: ICityWindow[] = [];
	/** A window where one can be lit, over the wall or the dark window that's there without. */
	const lightIn = (face: IFace, litFrom: number, random: () => number) => {
		const loops = withinTop(horizon.seenOf(face));

		if (loops.length === 0) {
			return null;
		}

		const inWater: TVec[][] = [];
		windows.push({ loops, inWater, litFrom, turn: random(), deal: random() });

		return inWater;
	};
	/** The windows on what a lake shows, which it shows too. */
	const panes = new Map<IVolume, IPane[]>();
	const whole = unitedPlots(lakes);
	const noteMirrored = (one: IVolume) => {
		if (whole.some((lake) => isMirroredIn(lake, one, view))) {
			panes.set(one, []);
		}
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

		const quad = (from: number, to: number, low: number, high: number): IFace => ({
			upper: [along(from, high), along(to, high)],
			lower: [along(from, low), along(to, low)],
		});
		const margin = (wide - columns * steps) / 2;
		const unlit = facePart(share, facing, facing === "light" ? -0.2 : -0.26, one.wallSet);
		const turns = seededRandom(one.salt * 2 + (facing === "light" ? 1 : 0) + 7e6);
		const zOf = (floor: number) => one.z0 + 0.1 + floor * floors;
		const own = panes.get(one);
		const note = (
			[from, to]: [number, number],
			low: number,
			high: number,
			light: () => TVec[][] | null,
		) => {
			const inWater = light();

			if (inWater) {
				own?.push({ facing, from, to, low, high, inWater });
			}
		};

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
			const wholeFrom = random() / 0.22;

			if (one.windows === "bands") {
				const face = quad(margin * 0.6 + 0.02, wide - margin * 0.6 - 0.02, low, high);
				seen(level, unlit, face);
				note([margin * 0.6 + 0.02, wide - margin * 0.6 - 0.02], low, high, () =>
					lightIn(face, wholeFrom, turns),
				);
				continue;
			}

			for (let column = 0; column < columns; column++) {
				const from = margin + (column + 0.24) * steps;
				const face = quad(from, from + steps * 0.52, low, high);
				const own = random();

				if (one.windows === "grid") {
					seen(level, unlit, face);
				}

				note([from, from + steps * 0.52], low, high, () =>
					lightIn(face, Math.min(own / 0.55, Math.max(wholeFrom, own / 3)), turns),
				);
			}
		}
	};

	/** The flat roofs in sight, each with what stands in front of it, for the shadows on them. */
	const roofs: { roof: IVolume; level: number; front: IHorizonPart }[] = [];
	const drawBox = (one: IVolume, level: number) => {
		const { i0, j0, i1, j1, z0, z1 } = one;
		const faces: IFace[] = [];
		const share = shareOf(one.shade);
		const wall = (facing: "light" | "shade", face: IFace) => {
			faces.push(face);
			const part = one.isGreen
				? facing === "light"
					? PART.treeLight
					: PART.treeShade
				: facePart(share, facing, 0, one.wallSet);

			return seen(level, part, face, true);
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
		const hasDetail = hasDetailOn(one);

		if (hasDetail || one.isPlain) {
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
				seen(level, facePart(roofShare, "light", -0.12, one.roofSet), pane, true);
				seen(level, facePart(share, "shade", 0, one.wallSet), side, true);
				seen(level, facePart(roofShare, "up", 0, one.roofSet), slope, true);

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
				const isSeen = seen(
					level,
					one.isGreen ? PART.lawn : facePart(roofShare, facing, 0, one.roofSet),
					face,
					true,
				);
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
						facePart(roofShare, "up", -0.1, one.roofSet),
						faceOf([
							view.at(i0 + rim, j0 + rim, z1),
							view.at(i1 - rim, j0 + rim, z1),
							view.at(i1 - rim, j1 - rim, z1),
							view.at(i0 + rim, j1 - rim, z1),
						]),
					);
				}

				const xs = spots.map(([x]) => x);
				roofs.push({
					roof: one,
					level: level + 0.4,
					front: horizon.partOf(Math.min(...xs), Math.max(...xs)),
				});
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
			seen(level, facePart(share, "up", 0, one.roofSet), whole, true);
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
			seen(level + 0.3, facePart(share, "slopeShade", 0, one.roofSet), {
				upper: right,
				lower: [...bend, ...under],
			});
			faces.push(whole);

			return faces;
		}

		for (const [facing, from, to] of parts) {
			const face: IFace = { upper: front(head, from, to), lower: front(foot, from, to) };
			seen(level, facePart(share, facing, 0, one.wallSet), face);
			faces.push(face);
		}

		const lid: IFace = {
			upper: Array.from({ length: sides + 1 }, (_, k): TVec => {
				const angle = Math.PI * (1 - k / sides);

				return [head[0] + Math.cos(angle) * wide, head[1] - Math.sin(angle) * deep];
			}),
			lower: front(head, 0, 1),
		};
		seen(level, facePart(shareOf(one.roofShade), "up", 0, one.roofSet), lid, true);
		faces.push(lid);

		if (one.windows !== "none" && hasDetailOn(one)) {
			const count = Math.floor((one.z1 - one.z0 - 0.12) / floors);
			const random = seededRandom(one.salt);

			for (let floor = 0; floor < count; floor++) {
				const low = one.z0 + 0.1 + (floor + 0.2) * floors;
				const band: IFace = {
					upper: front(view.at(i, j, low + floors * 0.5), 0.04, 0.96),
					lower: front(view.at(i, j, low), 0.04, 0.96),
				};
				const litFrom = random() / 0.4;
				seen(level + 0.3, facePart(share, "shade", -0.05, one.wallSet), band);
				lightIn(band, litFrom, random);
			}
		}

		return faces;
	};

	/** What's tall enough for a beacon, and its top, as what's in front leaves it to be seen. */
	const tips: (Omit<ICityTip, "rank"> & { height: number })[] = [];
	const noteTip = (one: IVolume) => {
		const height = one.z1 + one.pitch;

		if (one.on.length > 0 || one.isGreen || height < LEAST_TIP) {
			return;
		}

		const [i, j] = [(one.i0 + one.i1) / 2, (one.j0 + one.j1) / 2];
		const [x, y] = view.at(i, j, height);
		const wide = Math.max(view.halfWidth * 0.05, unit * 2);
		const discOf = (radius: number, sides: number) =>
			withinTop(
				horizon.seenOf(
					faceOf(
						Array.from({ length: sides }, (_, k): TVec => {
							const angle = ((k + 0.5) / sides) * Math.PI * 2;

							return [x + Math.cos(angle) * radius, y - wide * 0.6 + Math.sin(angle) * radius];
						}),
					),
				),
			);
		const light = discOf(wide, 8);

		if (light.length > 0) {
			const own = ownRandom(seed, Math.round(i * 20), Math.round(j * 20), 52);
			tips.push({
				at: [x, y - wide * 0.6],
				light,
				glow: discOf(wide * 3.4, 14),
				height,
				turn: own(),
				deal: own(),
			});
		}
	};
	const drawVolume = (one: IVolume, level: number) => {
		noteTip(one);
		noteMirrored(one);
		const faces = one.kind === "box" ? drawBox(one, level) : drawRound(one, level);

		// What stands on it is nearer than all of what's behind, and lies over it.
		for (const other of one.on) {
			drawVolume(other, level + 1);
		}

		for (const face of faces) {
			horizon.cover(face);
		}
	};

	const drawTree = ({ i, j, radius, height, sort }: ITree) => {
		const { kind } = city.trees[sort];
		const [light, shade] = [treePart(city.trees, sort, true), treePart(city.trees, sort, false)];
		const [x, y] = view.at(i, j);
		const wide = radius * Math.SQRT2 * view.halfWidth;

		if (wide < unit * 4.4) {
			return;
		}

		if (kind === "pointed") {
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

		if (kind === "tall") {
			const tall = Math.max(height * view.rise, wide * 2);
			// Widest low down, and drawn in to a point at the top and a narrow foot.
			const widest = y - tall * 0.27;
			const sideOf = (across: number, isUp: boolean): TVec[] =>
				Array.from({ length: sides + 1 }, (_, k) => {
					const u = k / sides;

					return isUp
						? [x + across * (1 - u * (0.22 + 0.78 * u)), widest + (y - tall - widest) * u]
						: [x + across * (1 - 0.72 * u * u), widest + (y + wide * 0.18 - widest) * u];
				});
			const between = (left: number, right: number): IFace => ({
				upper: [...sideOf(left, true), ...sideOf(right, true).reverse().slice(1)],
				lower: [...sideOf(left, false), ...sideOf(right, false).reverse()],
			});
			const crown = between(-wide, wide);
			seen(1, shade, crown);
			// A dark edge along the lit side parts it from one right behind it.
			seen(1.3, light, between(-wide * 0.8, wide * 0.28));
			horizon.cover(crown);

			return;
		}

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
		seen(1, shade, crown);
		seen(1.3, light, {
			upper: arc(0, 1, [x - wide * 0.12, middle - wide * 0.04], wide * 0.84, wide * 0.92),
			lower: arc(0, 1, [x - wide * 0.12, middle - wide * 0.04], wide * 0.84, -wide * 0.42),
		});
		horizon.cover(crown);
	};

	const fronts = new Map<string, IHorizonPart>();
	const plotOf = (cell: string): IPlot => {
		const [across, down] = cell.split("|").map(Number);
		const { from: i0, to: i1 } = plan.alongI[across];
		const { from: j0, to: j1 } = plan.alongJ[down];

		return { i0, i1, j0, j1 };
	};

	for (const { cell, isOpen, ones } of standing) {
		if (isOpen) {
			const { i0, i1, j0, j1 } = plotOf(cell);
			const [from, to] = [
				view.at(i0 - BESIDE, j1 + BESIDE)[0],
				view.at(i1 + BESIDE, j0 - BESIDE)[0],
			];
			fronts.set(cell, horizon.partOf(from, to));
		}

		for (const one of ones) {
			if (isTree(one)) {
				drawTree(one);
			} else {
				drawVolume(one, LEVEL.building);
			}
		}
	}

	const glints = layWater(
		whole,
		standing.flatMap(({ ones }) => ones.flatMap((one) => (isTree(one) ? [] : [one]))),
		(one) => panes.get(one) ?? [],
		streetLamps,
		{ view, box, unit, seed, shareOf, put: sheet.put },
	);

	/** The shadows at one length are asked again and again while something else moves. */
	let last: { length: number; made: ReturnType<IBuiltCity["shadowsAt"]> } | null = null;
	const shadowsAt = (length: number) => {
		if (last?.length !== length) {
			const on = newCitySheet();
			const ground = shadowsOnGround(length);
			flatOn(on, LEVEL.shadow, PART.shadow, ground);

			for (const { roof, level, front } of roofs) {
				const plots = shadowsOn(roof, length);
				// Every story has its shape at every hour, so a day keeps the same ones.
				on.put(level, PART.shadow, []);

				if (plots.length === 0) {
					continue;
				}

				const over = newHorizon(box, front);

				for (const { i0, i1, j0, j1 } of plots) {
					const face = faceOf([
						view.at(i0, j0, roof.z1),
						view.at(i1, j0, roof.z1),
						view.at(i1, j1, roof.z1),
						view.at(i0, j1, roof.z1),
					]);
					on.put(level, PART.shadow, withinTop(over.seenOf(face)));
				}
			}

			last = { length, made: { ground, layers: on.layers("s", origin) } };
		}

		return last.made;
	};
	// Beacons go to the tallest first.
	tips.sort((one, other) => other.height - one.height);
	const tallTips = tips.filter(({ height }) => height >= tips[0].height * TIP_FROM);
	const trackAt = (tracks: ITrack[], at: number) =>
		tracks.findIndex(({ from, to }) => at >= from && at < to);

	return {
		view,
		unit,
		layers: sheet.layers("c", origin),
		shadowsAt,
		windows,
		tips: tallTips.map(({ height, ...tip }, k) => ({ ...tip, rank: k / tallTips.length })),
		roads: roadsOf(plan.alongI, plan.alongJ, (across, down) => parkOver(across, down) === null),
		boats,
		ripples: ripplesOn(whole),
		glints,
		frontOf: (i, j) => fronts.get(`${trackAt(plan.alongI, i)}|${trackAt(plan.alongJ, j)}`) ?? null,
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

/** How far behind the middle of a tower's plot the back of its flat top is, in half plots. */
const BACK_OF_TOP = 0.75;

/** The plots the towers put down by hand take, by the block they're in: none on another's. */
const towersOn = (plan: ICityPlan, box: TPatternOptions["box"]) => {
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
			const { plot } = best;
			const { at, halfHeight } = plan.view;
			// Its top is kept in the picture from where it stands, which its block may have moved.
			const back =
				at((plot.i0 + plot.i1) / 2, (plot.j0 + plot.j1) / 2)[1] - BACK_OF_TOP * halfHeight;
			const y = (back - box.minY) / (box.maxY - box.minY);
			taken.set(best.key, [...(taken.get(best.key) ?? []), { place: { ...place, y }, plot }]);
		}
	}

	return taken;
};
