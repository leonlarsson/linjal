import { describe, expect, it } from "vitest";

import { buildDisplayList } from "#/doc/display/buildDisplayList";
import { newDoc } from "#/doc/makers";
import { makePattern } from "#/doc/patterns/makePattern";
import { startingSettingsOf } from "#/doc/patterns/settings/simple";

import { FinishesSchema } from "./finishSchema";

const [WIDTH, HEIGHT] = [480, 270];

/** How a Light bars' light is mixed in once it's one ink on a paper. */
const blendsOn = (paperColor: string, color: string, colors?: string[]) => {
	const { shapes, groups } = makePattern({
		...startingSettingsOf("lightBars"),
		...(colors && { colors }),
		finishes: FinishesSchema.parse([{ id: "a", kind: "ink", paperColor, color }]),
		box: { minX: 0, minY: 0, maxX: WIDTH, maxY: HEIGHT },
	});
	const doc = { ...newDoc({ width: WIDTH, height: HEIGHT, shapes }), groups };
	const drawn = buildDisplayList(doc, 0).groups.map(({ blend }) => blend);

	return new Set(drawn.filter((blend) => blend !== "normal"));
};

describe("one ink", () => {
	it("prints light that's added to the dark, on pale paper and on dark", () => {
		expect(blendsOn("#ffffff", "#d02010")).toEqual(new Set(["multiply"]));
		const onDark = blendsOn("#101014", "#ffd9a0");
		expect(onDark.has("multiply")).toBe(false);
		expect(onDark.size).toBeGreaterThan(0);
	});
	it("leaves what darkens a pale picture as it was, in a dark ink", () => {
		const pale = ["#f5f1e6", "#ff6a2b", "#2b4bff"];
		expect(blendsOn("#ffffff", "#d02010", pale)).toEqual(new Set(["multiply"]));
	});
});
