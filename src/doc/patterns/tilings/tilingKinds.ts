import { MESH_USES } from "../kinds/kindParts";
import type { IPatternKind } from "../kinds/kindTypes";
import type { TPattern } from "../patternSchema";
import { largestAlike, sizeFor } from "../shared/parts";

import { finestPenrose } from "./tilings";

/**
 * How far apart the points of shards are at the least. Joining is slow for a great many points, so
 * they're fewer than in the even meshes.
 */
export const finestShard = (box: TPattern["box"]) => sizeFor(box, 2, 2) * 1.6;

export const trianglesKind: IPatternKind = {
	id: "triangles",
	name: "Triangles",
	family: "mesh",
	uses: MESH_USES,
	cellsPerSquare: 2.3,
	randomSizes: [24, 90],
	picture: { size: 18 },
};

export const shardsKind: IPatternKind = {
	id: "shards",
	name: "Shards",
	family: "mesh",
	uses: MESH_USES,
	cellsPerSquare: 5.1,
	randomSizes: [24, 90],
	picture: { size: 18 },
};

export const splintersKind: IPatternKind = {
	id: "splinters",
	name: "Splinters",
	family: "mesh",
	uses: MESH_USES,
	// Its shards are half as large, in whole columns and rows.
	finestSize: ({ box }) => Math.floor(largestAlike(box, finestShard(box)) * 2),
	randomSizes: [60, 160],
	picture: { size: 44 },
};

export const cellsKind: IPatternKind = {
	id: "cells",
	name: "Cells",
	family: "mesh",
	uses: MESH_USES,
	sizeHint: "How large a cell is, around this.",
	cellsPerSquare: 1.1,
	randomSizes: [30, 110],
	picture: { size: 20 },
};

export const squaresKind: IPatternKind = {
	id: "squares",
	name: "Squares",
	family: "mesh",
	uses: MESH_USES,
	cellsPerSquare: 1,
	randomSizes: [24, 90],
	picture: { size: 18 },
};

export const hexagonsKind: IPatternKind = {
	id: "hexagons",
	name: "Hexagons",
	family: "mesh",
	uses: ["size", "coloring"],
	cellsPerSquare: 1.2,
	randomSizes: [24, 90],
	picture: { size: 18 },
};

export const cubesKind: IPatternKind = {
	id: "cubes",
	name: "Cubes",
	family: "mesh",
	uses: ["size", "coloring", "shading"],
	sizeHint: "How wide a cube is.",
	cellsPerSquare: 2.6,
	randomSizes: [30, 110],
	picture: { size: 24 },
};

export const bricksKind: IPatternKind = {
	id: "bricks",
	name: "Bricks",
	family: "mesh",
	uses: ["size", "coloring"],
	sizeHint: "How tall a brick is; it's twice as long.",
	variants: [
		{ value: "running", label: "Running" },
		{ value: "stacked", label: "Stacked" },
		{ value: "basket", label: "Basket" },
	],
	cellsPerSquare: 0.5,
	randomSizes: [16, 60],
	picture: { size: 10 },
};

export const herringboneKind: IPatternKind = {
	id: "herringbone",
	name: "Herringbone",
	family: "mesh",
	uses: ["size", "angle", "coloring"],
	sizeHint: "How wide a brick is; it's twice as long.",
	cellsPerSquare: 0.5,
	randomSizes: [14, 50],
	picture: { size: 9 },
};

export const chevronsKind: IPatternKind = {
	id: "chevrons",
	name: "Chevrons",
	family: "mesh",
	uses: ["size", "count", "height", "coloring"],
	sizeHint: "How wide a band is.",
	countName: "Chevrons",
	countHint: "How many points the bands make across the picture.",
	countRange: [1, 40],
	heightName: "Depth",
	heightHint: "How far the points reach, as a share of a chevron's width.",
	variants: [
		{ value: "up", label: "Up" },
		{ value: "down", label: "Down" },
		// Chevrons as they were first: the zigzag turns as often as the band's size says, so
		// `count` doesn't apply.
		{
			value: "classic",
			label: "Classic",
			isForOldLinks: true,
			leavesOut: { count: "Classic chevrons turn as often as their size says." },
		},
	],
	cellsPerSquare: 1,
	randomSizes: [20, 80],
	randomCounts: [4, 16],
	picture: { size: 12, count: 4 },
	moods: { wild: { height: 1 } },
};

export const quiltKind: IPatternKind = {
	id: "quilt",
	name: "Quilt",
	family: "mesh",
	uses: MESH_USES,
	sizeHint: "How large a square is.",
	strayHint: "How many squares turn any way instead of in pinwheels.",
	cellsPerSquare: 2,
	randomSizes: [30, 100],
	picture: { size: 20 },
};

export const penroseKind: IPatternKind = {
	id: "penrose",
	name: "Penrose",
	family: "mesh",
	uses: ["size", "angle", "center", "coloring"],
	sizeHint: "How long a rhomb's side is.",
	finestSize: finestPenrose,
	randomSizes: [24, 80],
	picture: { size: 14 },
	// Turned or moved, it's as orderly as it was.
	moods: { wild: { angle: 0, center: 0 } },
};

export const stripesKind: IPatternKind = {
	id: "stripes",
	name: "Stripes",
	family: "mesh",
	uses: ["size", "stray", "angle", "coloring"],
	sizeHint: "How wide a stripe is.",
	randomSizes: [24, 90],
	picture: { size: 18 },
};

export const raysKind: IPatternKind = {
	id: "rays",
	name: "Rays",
	family: "mesh",
	uses: ["count", "stray", "twist", "center", "coloring"],
	countName: "Rays",
	countRange: [3, 72],
	randomSizes: [24, 90],
	randomCounts: [8, 36],
	picture: { size: 18, count: 12 },
};
