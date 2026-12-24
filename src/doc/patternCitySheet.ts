import { splitAlpha } from "#/lib/color";
import type { TVec } from "#/lib/math";

import { newId } from "./ids";
import { newShape } from "./makers";
import type { TCityColors, TFacing } from "./patternCityColors";
import { NO_STROKE, numberedIds } from "./patternParts";
import type { TEdge, TPoint, TShape } from "./schema";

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
	quayLight: part("quayLight", (colors) => colors.quay.light),
	quayShade: part("quayShade", (colors) => colors.quay.shade),
	treeLight: part("treeLight", (colors) => colors.tree.light),
	treeShade: part("treeShade", (colors) => colors.tree.shade),
	sailLight: part("sailLight", (colors) => colors.sail.light),
	sailShade: part("sailShade", (colors) => colors.sail.shade),
	hull: part("hull", (colors) => colors.hull),
	glass: part("glass", (colors) => colors.glass),
	shadow: part("shadow", (colors) => colors.shadow),
	cloudShadow: part("cloudShadow", (colors) => colors.cloud.shadow),
	lamp: part("lamp", (colors) => colors.lampAt(0.13)),
	lampNear: part("lampNear", (colors) => colors.lampAt(0.2)),
	beam: part("beam", (colors) => colors.lampAt(0.55)),
	halfLit: part("halfLit", (colors) => colors.litAt(0.5)),
	lit: part("lit", (colors) => colors.litAt(1)),
	cloud: part("cloud", (colors) => colors.cloud.light),
	cloudShade: part("cloudShade", (colors) => colors.cloud.shade),
} as const;

/** A face of a building, by its shade and which way it looks; with `inset`, so much darker or lighter. */
export const facePart = (share: number, facing: TFacing, inset = 0) =>
	part(`${share}${facing}${inset}`, (colors) =>
		inset === 0 ? colors.faceOf(share, facing) : colors.inset(share, facing, inset),
	);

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
				const shape = newShape({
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
	window: 999,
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
