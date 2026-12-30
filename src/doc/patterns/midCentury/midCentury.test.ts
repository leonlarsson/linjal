import { describe, expect, it } from "vitest";

import { signedArea } from "#/doc/geometry/bezier";
import { freshTopologyOf } from "#/doc/geometry/topology/findSurfaces";
import { indexShape, polygonsOfSurface } from "#/doc/geometry/topology/shapeIndex";

import { DEFAULT_PATTERN } from "../defaults";
import { makePattern } from "../makePattern";
import type { TPattern } from "../patternSchema";

import { MID_CENTURY_STYLES, MidCenturySchema, type TMidCentury } from "./midCenturySchema";

const SIZES = [
	[960, 540],
	[540, 960],
	[320, 180],
	[1200, 300],
];

const pictureOf = (
	settings: Partial<TPattern>,
	[width, height]: number[] = SIZES[0],
	own: Partial<TMidCentury> = {},
) => {
	const options: TPattern = {
		...DEFAULT_PATTERN,
		kind: "midCentury",
		angle: 0,
		count: 5,
		colors: ["#111111", "#333333", "#555555", "#777777", "#999999"],
		...settings,
		midCentury: MidCenturySchema.parse(own),
		box: { minX: 0, minY: 0, maxX: width, maxY: height },
	};
	const [shape] = makePattern(options).shapes;

	return shape;
};

/** How much of the picture has a color: less than 1 is a hole, more is one area over another. */
const paintedShareOf = (shape: ReturnType<typeof pictureOf>, [width, height]: number[]) => {
	const index = indexShape(shape);
	const painted = freshTopologyOf(shape).surfaces.filter(({ key }) => shape.surfaces[key]);
	const areas = painted.map((surface) => {
		const [whole, ...holes] = polygonsOfSurface(surface, index).map((one) =>
			Math.abs(signedArea(one)),
		);

		return holes.reduce((sum, one) => sum - one, whole);
	});

	return areas.reduce((sum, one) => sum + one, 0) / (width * height);
};

const colorsIn = (shape: ReturnType<typeof pictureOf>) =>
	new Set(Object.values(shape.surfaces).map((paint) => JSON.stringify(paint)));

describe.each(MID_CENTURY_STYLES)("Mid-century as %s", (variant) => {
	it("covers the picture once, with no hole and nothing over anything else", () => {
		for (const size of SIZES) {
			for (let seed = 1; seed <= 12; seed++) {
				const settings = { variant, seed, flowShift: seed % 2 ? 0 : 0.37 };
				const share = paintedShareOf(pictureOf(settings, size), size);
				expect(Math.abs(share - 1), `seed ${seed} at ${size}`).toBeLessThan(5e-4);
			}
		}
	});

	it("closes its loop, and moves on the way", () => {
		const at = (flowShift: number) => JSON.stringify(pictureOf({ variant, flowShift }).points);
		expect(at(1)).toBe(at(0));
		expect(at(0.3)).not.toBe(at(0));
	});
});

describe("Mid-century", () => {
	const crossing = [
		{ id: "a", shape: "disc", x: 0.42, size: 0.6, colorNumber: 2 },
		{ id: "b", shape: "disc", x: 0.58, size: 0.6, colorNumber: 3 },
	] as TMidCentury["pieces"];
	const own = { dealsPieces: false, dealsCuts: false, pieces: crossing };

	it("has a new color where two shapes cross, and none where the upper one hides the other", () => {
		expect(colorsIn(pictureOf({}, SIZES[0], own)).size).toBe(4);
		expect(colorsIn(pictureOf({}, SIZES[0], { ...own, mixShare: 0 })).size).toBe(3);
	});

	it("keeps a shape in sight on ground of its own color", () => {
		const pieces = [{ ...crossing[0], colorNumber: 1 }];
		expect(colorsIn(pictureOf({}, SIZES[0], { ...own, pieces })).size).toBe(2);
	});

	it("shows a shape in its own part of the picture alone", () => {
		const cuts = MidCenturySchema.shape.cuts.parse([{ id: "c", colorNumber: 1 }]);
		const [piece] = crossing;
		const inPart = (partNumber: number) => {
			const pieces = [{ ...piece, x: 0.5, partNumber }];
			const { points } = pictureOf({}, SIZES[0], { ...own, cuts, pieces });

			return points.filter(({ x }) => x > 1 && x < 959).map(({ x }) => x);
		};
		expect(Math.max(...inPart(1))).toBeLessThanOrEqual(480);
		expect(Math.min(...inPart(2))).toBeGreaterThanOrEqual(480);
	});
});
