import { describe, expect, it } from "vitest";

import { FinishesSchema } from "../finishes/finishSchema";
import { newShape } from "../makers";
import { copyOfShape } from "../operations";
import type { TShape } from "../schema/shape";

import { callingBySize, newIdsIn, pairedPlaces, placesAsMade } from "./ids";
import { makePattern } from "./makePattern";
import { randomPattern } from "./random";
import { withPatternRemade } from "./remake";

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

	it("goes by what each is called when one has gone behind another", () => {
		const boxes = shapesOf("Paper1 #111111", "Lines1 #222222", "Paper2 #111111", "Lines2 #222222");
		const turned = shapesOf("Paper2 #111111", "Lines2 #222222", "Paper1 #111111", "Lines1 #222222");
		expect(pairedPlaces(boxes, turned, false)).toEqual([2, 3, 0, 1]);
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

	it("knows dots by their size where sizes come and go, and not where they've all grown", () => {
		const dotsOf = (...sizes: number[]) =>
			sizes.map((size) => {
				const shape = newShape({ name: "Dots", fill: null });

				return { ...shape, dots: { ...shape.dots, enabled: true, size } };
			});
		const before = dotsOf(2, 4, 6, 10, 12);
		expect(pairedPlaces(before, dotsOf(6, 8, 10, 12), false)).toEqual([2, null, 3, 4]);
		expect(pairedPlaces(before, dotsOf(3, 5, 7, 11, 13), false)).toEqual([0, 1, 2, 3, 4]);
		const [eight] = dotsOf(8);
		expect(callingBySize(before, [...dotsOf(6, 10), eight])(eight)).toBe("Dots 8.00");
		expect(callingBySize(before, dotsOf(3, 5))(eight)).toBe("Dots");
	});

	it("knows a pattern's shapes by their outlines, whatever they're called and wherever they are", () => {
		const outlined = (width: number) => {
			const points = [0, width, width * 2].map((x, i) => ({ id: `p${i}`, x, y: i * 3 }));

			return newShape({ name: "Leaf", points: points as TShape["points"] });
		};
		const made = [10, 20, 30, 40].map(outlined);
		const [a, b, c, d] = made.map((shape) => copyOfShape(shape));
		const mine = { ...b, name: "Mine", transform: { ...b.transform, x: 50, rotation: 30 } };
		expect(placesAsMade([a, mine, c, d], made)).toEqual([0, 1, 2, 3]);
		expect(placesAsMade([a, c, d], made)).toEqual([0, 2, 3]);
		expect(placesAsMade([c, a, mine, d], made)).toEqual([2, 0, 1, 3]);
		expect(placesAsMade([a, outlined(99), c, d, outlined(7)], made)).toEqual([0, 1, 2, 3, null]);
	});

	it("never takes the sheet its finishes are on for a backdrop that was deleted", () => {
		const settings = {
			...randomPattern(3, "waves"),
			box: { minX: 0, minY: 0, maxX: 640, maxY: 360 },
			finishes: FinishesSchema.parse([{ id: "g", kind: "grain" }]),
		};
		const { shapes, groups } = makePattern(settings);
		expect(shapes.at(-1)?.finish).toBeDefined();
		const [backdrop, ...rest] = shapes;
		expect(backdrop.name).toBe("Backdrop");
		const doc = { shapes: rest, groups };
		const again = withPatternRemade(doc, groups[0].id, { ...settings, size: settings.size * 1.2 });
		expect(new Set(again.shapes.map(({ id }) => id)).size).toBe(again.shapes.length);
		expect(again.shapes.at(-1)?.id).toBe(rest.at(-1)?.id);
	});

	it("keeps the threads the threads as their colors turn, though they're called by them", () => {
		const box = { minX: 0, minY: 0, maxX: 640, maxY: 360 };

		for (const seed of [6, 7, 8]) {
			const settings = { ...randomPattern(seed, "sashiko"), box };
			const made = makePattern(settings);
			const turned = { ...settings, colorOffset: 0.2 };
			const { shapes } = withPatternRemade(made, made.groups[0].id, turned);
			const ids = new Set(shapes.map(({ id }) => id));
			const kept = made.shapes.filter(({ id }) => ids.has(id));
			expect(kept.length).toBe(Math.min(shapes.length, made.shapes.length));
		}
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
