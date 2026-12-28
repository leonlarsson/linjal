import { type TPattern } from "#/doc/patterns/patternSchema";
import { type TVec } from "#/lib/math";

import { widthOf } from "../wrap";

export interface ITiling {
	unit: (size: number, options: TPattern) => TVec;
	/**
	 * In those columns and rows, two ways on after which it's the same again.
	 * `colorCount` is how many colors go by a cell's place, which then come round too.
	 * 0 when none do.
	 */
	again: (colorCount: number, options: TPattern) => [TVec, TVec];
	density: number;
	isWhole?: boolean;
	/** How far its corners stray, as a share of the shorter side of a cell. */
	strayReach?: number;
	/** How far it's turned, in degrees; nothing for one that always stands upright. */
	turn?: (options: TPattern) => number;
	/**
	 * How many go across is a setting of its own, not a matter of its size.
	 * The pairs of columns nearest to it, whatever the rows are.
	 */
	goesByCount?: (options: TPattern) => boolean;
}

export const EVERY_CELL: [TVec, TVec] = [
	[1, 0],
	[0, 1],
];

export const EVERY_OTHER: [TVec, TVec] = [
	[2, 0],
	[1, 1],
];

const HALF_HEXAGON = Math.sqrt(3) / 2;

export const TILINGS: Partial<Record<TKind, ITiling>> = {
	triangles: {
		unit: (size) => [size / 2, size * HALF_HEXAGON],
		again: () => EVERY_OTHER,
		density: 2.3,
		strayReach: 0.42,
	},
	squares: {
		unit: (size) => [size, size],
		// A cell's color is its column and so many times its row on: 1 for two colors, else 2.
		again: (colorCount) =>
			colorCount < 2
				? EVERY_CELL
				: [
						[colorCount, 0],
						[colorCount === 2 ? -1 : -2, 1],
					],
		density: 1,
		strayReach: 0.4,
	},
	hexagons: {
		unit: (size) => [size / 2, size * HALF_HEXAGON],
		again: (colorCount) =>
			colorCount < 3
				? EVERY_OTHER
				: [
						[6, 0],
						[3, 1],
					],
		density: 1.2,
	},
	cubes: {
		unit: (size) => [size / 2, size * HALF_HEXAGON],
		again: () => EVERY_OTHER,
		density: 2.6,
	},
	bricks: {
		unit: (size, { variant }) => (variant === "basket" ? [size * 2, size * 2] : [size, size]),
		again: (_, { variant }) =>
			variant === "stacked"
				? [
						[2, 0],
						[0, 1],
					]
				: EVERY_OTHER,
		density: 0.5,
	},
	herringbone: {
		unit: (size) => [size, size],
		again: (colorCount) =>
			colorCount >= 4
				? [
						[2, -2],
						[2, 2],
					]
				: [
						[2, -2],
						[1, 1],
					],
		density: 0.5,
		turn: ({ angle }) => angle - 45,
	},
	chevrons: {
		unit: (size, options) => {
			const { box, count, variant, colors } = options;
			const across =
				variant === "classic" ? size * 1.25 : widthOf(box) / (Math.max(Math.round(count), 1) * 2);

			// A turn through the colors, whose bands can differ in width.
			return [across, size * colors.length];
		},
		again: () => [
			[2, 0],
			[0, 1],
		],
		density: 1,
		goesByCount: ({ variant }) => variant !== "classic",
	},
	quilt: {
		unit: (size) => [size, size],
		again: (colorCount) =>
			colorCount < 3
				? [
						[2, 0],
						[0, 2],
					]
				: [
						[2 * (colorCount - 1), 0],
						[-2, 2],
					],
		density: 2,
		isWhole: true,
	},
};

export type TKind = TPattern["kind"];
