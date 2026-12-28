import { newId } from "#/doc/ids";
import { newShapeOf } from "#/doc/makers";
import { type TEdge, type TPoint, type TShape } from "#/doc/schema/shape";
import { splitAlpha } from "#/lib/color";
import type { TVec } from "#/lib/math";

import { NO_STROKE, numberedIds } from "../shared/parts";

import type { TCityColors, TFacing } from "./cityColors";

/**
 * What an Isometric city's outlines are gathered on: by the level they lie on and by what they
 * are, not by the color that has just now. A roof stays the same outline while the light on it
 * goes from noon to night, so a city that's built is kept, and only its colors are asked again.
 */

/** What an outline is, and the color that has in a city's colors at the moment. */
export interface ICityPart {
	key: string;
	colorIn: (colors: TCityColors) => string;
}

const part = (key: string, colorIn: ICityPart["colorIn"]): ICityPart => ({ key, colorIn });

/** All there is to color in a city but its buildings' faces. */
export const PART = {
	pavement: part("pavement", (colors) => colors.pavement),
	lawn: part("lawn", (colors) => colors.lawn),
	path: part("path", (colors) => colors.path),
	marking: part("marking", (colors) => colors.marking),
	water: part("water", (colors) => colors.water),
	ripple: part("ripple", (colors) => colors.ripple),
	shallows: part("shallows", (colors) => colors.shallows),
	/** What a low sun lays on the water, on the side it's at. */
	morning: part("morning", (colors) => colors.sunOnWater.morning),
	evening: part("evening", (colors) => colors.sunOnWater.evening),
	quayLight: part("quayLight", (colors) => colors.quay.light),
	quayShade: part("quayShade", (colors) => colors.quay.shade),
	/** Gardens on roofs, and trees without a color of their own. */
	treeLight: part("treeLight", (colors) => colors.tree.light),
	treeShade: part("treeShade", (colors) => colors.tree.shade),
	hull: part("hull", (colors) => colors.hull),
	glass: part("glass", (colors) => colors.glass),
	shadow: part("shadow", (colors) => colors.shadow),
	cloudShadow: part("cloudShadow", (colors) => colors.cloudShadow),
	beam: part("beam", (colors) => colors.beam),
} as const;

/**
 * A face of a building, by its shade and which way it looks; with `inset`, so much darker or
 * lighter; and by the color set it's in: 0 is the pattern's own colors.
 */
export const facePart = (share: number, facing: TFacing, inset = 0, set = 0) =>
	part(`${share}${facing}${inset}|${set}`, (colors) =>
		inset === 0 ? colors.faceOf(share, facing, set) : colors.inset(share, facing, inset, set),
	);

/** A face of a building as the water before it shows it. */
export const mirrorPart = (share: number, facing: TFacing, set: number) =>
	part(`mirror${share}${facing}|${set}`, (colors) => colors.mirrorOf(share, facing, set));

/** The light or the shaded side of a sort of tree. */
export const treePart = (trees: { color: string | null }[], sort: number, isLight: boolean) => {
	const side = isLight ? "light" : "shade";

	return trees[sort].color === null
		? PART[isLight ? "treeLight" : "treeShade"]
		: part(`tree${sort}${side}`, (colors) => colors.treesOf(sort)[side]);
};

/** A face of what goes by with a color of its own: a car, a bus, or a boat's sail. */
export const vehiclePart = (sort: number, facing: TFacing) =>
	part(`vehicle${sort}${facing}`, (colors) => colors.vehicleOf(sort, facing));

/** One of the city's lights, by its place among them: a lit window, half its light or all of it. */
export const windowPart = (at: number, share: number) =>
	part(`window${at}|${share}`, (colors) => colors.windowAt(at, share));

export const lampPart = (at: number, isNear: boolean) =>
	part(`lamp${at}${isNear}`, (colors) => colors.lampAt(at, isNear ? 0.5 : 0.27));

export const beaconPart = (at: number, share: number) =>
	part(`beacon${at}|${share}`, (colors) => colors.beaconAt(at, share));

/** A lot of clouds, by its place among them: their tops or the shade under them. */
export const cloudPart = (at: number, side: "light" | "shade") =>
	part(`cloud${at}${side}`, (colors) => colors.cloudOf(at)[side]);

interface ILot {
	level: number;
	part: ICityPart;
	hasLines: boolean;
	loops: TVec[][];
}

/** To a thousandth of a px, so where the picture lies on its page makes no difference to it. */
const tidy = (value: number) => Math.round(value * 1000) / 1000 + 0;

/** A lot of outlines as a shape without its color. */
export interface ICityLayer {
	level: number;
	part: ICityPart;
	hasLines: boolean;
	shape: TShape;
}

export const newCitySheet = () => {
	const lots = new Map<string, ILot>();

	return {
		put: (level: number, part: ICityPart, loops: TVec[][], hasLines = false) => {
			const key = `${level}|${part.key}`;
			let lot = lots.get(key);

			if (!lot) {
				lot = { level, part, hasLines, loops: [] };
				lots.set(key, lot);
			}

			for (const loop of loops) {
				lot.loops.push(loop);
			}
		},
		/** Each lot as a shape: `prefix` sets the ids of its points apart from another sheet's. */
		layers: (prefix: string, origin: TVec): ICityLayer[] => {
			const idOf = numberedIds(prefix);

			return [...lots.values()].map(({ level, part, hasLines, loops }) => {
				const points: TPoint[] = [];
				const edges: TEdge[] = [];

				for (const loop of loops) {
					const first = points.length;

					for (const [x, y] of loop) {
						points.push({ id: idOf(), x: tidy(x), y: tidy(y), isDot: false, cornerRadius: null });
					}

					for (let i = 0; i < loop.length; i++) {
						edges.push({
							id: idOf(),
							a: points[first + i].id,
							b: points[first + ((i + 1) % loop.length)].id,
							handleA: null,
							handleB: null,
							color: null,
							width: null,
							isHidden: false,
						});
					}
				}

				const shape = newShapeOf({
					name: nameOf(level),
					origin,
					fill: { kind: "solid", color: "#000000" },
					stroke: NO_STROKE,
				} as Partial<TShape>);

				// Its outlines go in as they are: reading thousands of points through the schema
				// would be most of what a frame takes.
				return { level, part, hasLines, shape: { ...shape, points, edges } };
			});
		},
	};
};

export type TCitySheet = ReturnType<typeof newCitySheet>;

/** The levels things lie on: the ground's, what moves over it, and from 1 up each story of buildings on buildings. */
export const LEVEL = {
	pavement: 0.1,
	lawn: 0.2,
	path: 0.3,
	water: 0.4,
	marking: 0.5,
	shadow: 0.6,
	lamp: 0.7,
	traffic: 0.8,
	building: 1,
	window: 998,
	beacon: 999,
	sky: 1000,
} as const;

/** What a shape is called in the layer list. */
const nameOf = (level: number) =>
	level < LEVEL.lawn
		? "Pavement"
		: level < LEVEL.water
			? "Park"
			: level < LEVEL.shadow
				? "Water"
				: level < LEVEL.lamp
					? "Shadows"
					: level < LEVEL.traffic
						? "Street lights"
						: level < LEVEL.building
							? "Traffic"
							: level < LEVEL.sky
								? "Buildings"
								: "Clouds";

/** A layer in the color it has now, as a shape of its own in a group. */
export const paintedLayer = (
	{ part, hasLines, shape }: ICityLayer,
	colors: TCityColors,
	groupId: string,
	lines: TShape["stroke"] | null,
): TShape => {
	const color = part.colorIn(colors);
	// What isn't there at this moment (lamps by day) keeps its shape, so frames have the same
	// ones, but not its outlines: a document would carry thousands of points nobody sees.
	const isHidden = shape.points.length === 0 || splitAlpha(color).alpha === 0;

	return {
		...shape,
		...(isHidden && { points: [], edges: [] }),
		id: newId(),
		groupId,
		isHidden,
		fill: { ...shape.fill, kind: "solid", color } as TShape["fill"],
		...(hasLines && lines && { stroke: lines }),
	};
};
