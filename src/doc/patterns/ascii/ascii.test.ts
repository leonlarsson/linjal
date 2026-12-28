import { describe, expect, it } from "vitest";

import { buildDisplayList } from "#/doc/display/buildDisplayList";
import { newDoc } from "#/doc/makers";
import { ASCII_SCENES } from "#/doc/patterns/ascii/asciiSchema";
import { makePattern } from "#/doc/patterns/makePattern";
import { startingSettingsOf } from "#/doc/patterns/settings/simple";
import type { TShape } from "#/doc/schema/shape";
import { displayListToSvg } from "#/doc/svg/svg";
import { characterMark, characterPath } from "#/doc/text/characters";

import type { TPattern } from "../patternSchema";
import { placedListsOf } from "../settings/itemLists";

import { ASCII_SCENE_NAMES } from "./ascii";

const BOX = { minX: 0, minY: 0, maxX: 480, maxY: 320 };

const drawn = (own: Partial<TPattern["ascii"]> = {}, rest: Partial<TPattern> = {}) => {
	const start = startingSettingsOf("ascii");

	return makePattern({
		...start,
		box: BOX,
		size: 14,
		...rest,
		ascii: { ...start.ascii, ...own },
	}).shapes;
};

const typed = (shapes: TShape[]) => shapes.filter(({ dots }) => dots.shape === "character");
const placesOf = (shapes: TShape[]) =>
	shapes.map(({ name, points }) => [name, points.map(({ x, y }) => [x, y])]);

describe("ascii", () => {
	it("has each scene's handle where it's drawn, though the center moves the whole picture", () => {
		const start = startingSettingsOf("ascii");
		const [middle] = placedListsOf(start)[0].items;
		const shifted = { ...start, center: [0.3, 0.6] as [number, number] };
		const [list] = placedListsOf(shifted);
		const [{ id, x, y }] = list.items;
		expect(x - middle.x).toBeCloseTo(-0.2);
		expect(y - middle.y).toBeCloseTo(0.1);
		const [dragged] = placedListsOf({ ...shifted, ...list.withMoved(id, 0.8, 0.2) })[0].items;
		expect(dragged.x).toBeCloseTo(0.8);
		expect(dragged.y).toBeCloseTo(0.2);
	});

	it.each(ASCII_SCENES)(
		"comes back after a whole turn, in the same shapes all along: %s",
		(variant) => {
			const still = drawn({}, { variant });
			expect(placesOf(drawn({}, { variant, flowShift: 1 }))).toEqual(placesOf(still));
			const later = drawn({}, { variant, flowShift: 0.4 });
			expect(placesOf(later)).not.toEqual(placesOf(still));
			expect(later.map(({ name }) => name)).toEqual(still.map(({ name }) => name));
			expect(typed(still).flatMap(({ points }) => points).length).toBeGreaterThan(80);
		},
	);

	it("names every scene there is", () => {
		expect(ASCII_SCENE_NAMES.map(({ value }) => value).sort()).toEqual([...ASCII_SCENES].sort());
	});

	it("has one character to a place, all of them outlines it knows", () => {
		const missing = characterPath(characterMark("missing"));

		for (const characters of ["classic", "code", "blocks", "cards", "arrows", "stars"] as const) {
			const shapes = typed(drawn({ characters, edgeStrength: 0.5 }));
			const places = shapes.flatMap(({ points }) => points.map(({ id }) => id));
			expect(new Set(places).size).toBe(places.length);

			for (const { dots } of shapes) {
				expect(characterPath(characterMark(dots.character ?? "", dots.isBold))).not.toBe(missing);
				expect(characterPath(characterMark(dots.character ?? ""))).not.toEqual(missing);
			}
		}
	});

	it("types the light on a dark ground and the shadows on paper", () => {
		const inkOf = (colors: string[]) =>
			typed(drawn({ dust: 0, unrest: 0 }, { variant: "donut", colors }))
				.filter(({ dots }) => ["@", "%", "#"].includes(dots.character ?? ""))
				.flatMap(({ points }) => points.map(({ id }) => id));
		const [dark, paper] = [inkOf(["#000000", "#ffffff"]), inkOf(["#ffffff", "#000000"])];
		expect(dark.length).toBeGreaterThan(0);
		expect(paper.length).toBeGreaterThan(0);
		expect(paper.filter((id) => dark.includes(id))).toEqual([]);
	});

	it("hides what's behind a solid thing, and shows it through the rest", () => {
		const scene = { x: 0.5, y: 0.5, size: 1, strength: 1, angle: 0, pace: 1 };
		const of = (scenes: ("rain" | "donut")[]) =>
			placesOf(
				drawn({
					dealsScenes: false,
					scenes: scenes.map((one, i) => ({ ...scene, id: `s${i}`, scene: one })),
				}),
			);
		expect(of(["rain", "donut"])).not.toEqual(of(["donut", "rain"]));
	});

	it("is written as SVG with its characters as outlines", () => {
		const svg = displayListToSvg(buildDisplayList(newDoc({ shapes: drawn() }), 0));
		expect(svg).not.toContain("<text");
		expect(svg).not.toContain("NaN");
		expect(svg.match(/[Cc]/g)?.length ?? 0).toBeGreaterThan(1000);
	});
});
