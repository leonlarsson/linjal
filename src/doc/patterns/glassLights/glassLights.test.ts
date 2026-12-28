import { describe, expect, it } from "vitest";

import { buildDisplayList } from "#/doc/display/buildDisplayList";
import { newDoc } from "#/doc/makers";
import { GLASS_SHAPES } from "#/doc/patterns/glassLights/glassLightSchema";
import { makePattern } from "#/doc/patterns/makePattern";
import { startingSettingsOf } from "#/doc/patterns/settings/simple";
import { type TShape } from "#/doc/schema/shape";
import { displayListToSvg } from "#/doc/svg/svg";
import { TAU } from "#/lib/math";

import type { TPattern } from "../patternSchema";

import { glassLightsIn } from "./glassLayout";
import { glassShapeOf, outlineOf } from "./glassShapes";

const BOX = { minX: 0, minY: 0, maxX: 600, maxY: 400 };
const VARIANTS = ["loose", "horizon", "planet", "nested", "froth", "string"];

const drawn = (own: Partial<TPattern["glassLights"]> = {}, rest: Partial<TPattern> = {}) => {
	const start = startingSettingsOf("glassLights");
	const { shapes } = makePattern({
		...start,
		box: BOX,
		count: 3,
		...rest,
		glassLights: { ...start.glassLights, ...own },
	});

	return shapes.filter(({ name }) => name.endsWith(": light"));
};

const looksOf = (shapes: TShape[]) =>
	shapes.map(({ points, stroke, fill }) => [
		points.map(({ x, y }) => [x, y]),
		fill ?? stroke.paint,
	]);

describe("glass lights", () => {
	it.each(VARIANTS)("comes back after a whole turn of its flow, as %s", (variant) => {
		const still = looksOf(drawn({}, { variant }));
		expect(looksOf(drawn({}, { variant, flowShift: 1 }))).toEqual(still);
		expect(looksOf(drawn({}, { variant, flowShift: 0.4 }))).not.toEqual(still);
	});

	it("leaves the rest where they are when one more is asked for", () => {
		const start = startingSettingsOf("glassLights");
		const [few, more] = [4, 5].map((count) => glassLightsIn({ ...start, box: BOX, count }));
		expect(more.slice(0, 4)).toEqual(few);
	});

	it("keeps its own pieces whatever the seed's are", () => {
		const start = startingSettingsOf("glassLights");
		const pieces = glassLightsIn({ ...start, box: BOX, count: 3 });
		expect(looksOf(drawn({ dealsPieces: false, pieces }))).toEqual(looksOf(drawn()));
	});

	it.each(GLASS_SHAPES.filter((shape) => shape !== "bubble"))(
		"has a %s as large as a bubble, whose rim turns with it",
		(shape) => {
			const outAt = outlineOf(shape);
			const outs = Array.from({ length: 360 }, (_, i) => outAt((i / 360) * TAU));
			expect(outs.reduce((sum, out) => sum + out * out, 0) / 360).toBeCloseTo(1, 1);
			expect(Math.min(...outs)).toBeGreaterThan(0.2);
			const [still, turned] = [0, 20].map((turn) => looksOf(drawn({ shape, turn })));
			expect(turned).not.toEqual(still);
		},
	);

	it("gives each of its pieces a shape of its own, or the pattern's", () => {
		const own = { shape: "mixed" as const, seed: 6 };
		const ids = ["b1", "b2", "b3", "b4", "b5", "b6", "b7", "b8"];
		const mixed = ids.map((id) => glassShapeOf({ id, shape: "auto" }, own));
		expect(new Set(mixed).size).toBeGreaterThan(3);
		expect(glassShapeOf({ id: "b1", shape: "heart" }, own)).toBe("heart");
		expect(glassShapeOf({ id: "b1", shape: "auto" }, { ...own, shape: "star" })).toBe("star");
	});

	it("is written as SVG with its light all the way round, not as one color", () => {
		const doc = newDoc({ shapes: drawn({}, { count: 1 }).slice(0, 1) });
		const svg = displayListToSvg(buildDisplayList(doc, 0));
		expect(svg).toContain("<mask");
		expect(new Set(svg.match(/<path [^>]*fill="#[0-9a-f]+"/g)).size).toBeGreaterThan(5);
	});
});
