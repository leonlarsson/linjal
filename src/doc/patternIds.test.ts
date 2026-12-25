import { describe, expect, it } from "vitest";

import { newShape } from "./makers";
import { newIdsIn, pairedPlaces } from "./patternIds";

/** Shapes by a letter each for their name and color, as in "L red". */
const shapesOf = (...kinds: string[]) =>
	kinds.map((kind) => {
		const [name, color] = kind.split(" ");
		return newShape({ name, fill: { kind: "solid", color } } as Parameters<typeof newShape>[0]);
	});

describe("which shape is which when a pattern is made again", () => {
	const old = shapesOf("Leaf #111111", "Leaf #222222", "Flower #333333", "Flower #111111");

	it("keeps each one's place when others come between them, or go", () => {
		const more = shapesOf(
			...["Leaf #111111", "Leaf #444444", "Leaf #222222", "Stem #222222"],
			...["Flower #333333", "Flower #555555", "Flower #111111"],
		);
		expect(pairedPlaces(old, more, false)).toEqual([0, null, 1, null, 2, null, 3]);
		expect(pairedPlaces(more, old, false)).toEqual([0, 2, 4, 6]);
	});

	it("goes by their order alone when as many are drawn in other colors", () => {
		const turned = shapesOf("Leaf #222222", "Leaf #333333", "Flower #111111", "Flower #222222");
		expect(pairedPlaces(old, turned, false)).toEqual([0, 1, 2, 3]);
	});

	it("takes no other for one that has moved among others of its name in other colors", () => {
		const turned = shapesOf("Leaf #222222", "Leaf #333333", "Leaf #111111", "Flower #111111");
		expect(pairedPlaces(old, turned, true)).toEqual([0, 1, null, 2]);
	});

	it("goes by names where there are too many to weigh one against another", () => {
		const [many, more] = [2000, 2001].map((count) =>
			shapesOf(...Array.from({ length: count }, () => "Dot #111111"), "Edge #222222"),
		);
		expect(pairedPlaces(many, more, false).slice(1998)).toEqual([1998, 1999, null, 2000]);
	});

	it("gives new ones the same ids every time, and none that's taken", () => {
		const idsOf = () => {
			const idOf = newIdsIn("g", ["a", "g-line-3"]);
			return [idOf("Line", "a"), idOf("Line", null), idOf("Line", null), idOf("Dot 1", null)];
		};
		expect(idsOf()).toEqual(["a", "g-line-2", "g-line-3-2", "g-dot-1-1"]);
		expect(idsOf()).toEqual(idsOf());
	});
});
