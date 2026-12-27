import { describe, expect, it } from "vitest";

import { buildDisplayList } from "./displayList";
import { newDoc } from "./makers";
import { lightBubblesIn } from "./patternLightFroth";
import { makePattern, startingSettingsOf, type TPatternOptions } from "./patterns";
import type { TShape } from "./schema";
import { displayListToSvg } from "./svg";

const BOX = { minX: 0, minY: 0, maxX: 600, maxY: 400 };
const VARIANTS = ["loose", "horizon", "planet", "nested", "froth", "string"];

const drawn = (
	own: Partial<TPatternOptions["lightBubbles"]> = {},
	rest: Partial<TPatternOptions> = {},
) => {
	const start = startingSettingsOf("lightBubbles");
	const { shapes } = makePattern({
		...start,
		box: BOX,
		count: 3,
		...rest,
		lightBubbles: { ...start.lightBubbles, ...own },
	});
	return shapes.filter(({ name }) => name.endsWith(": light"));
};

const looksOf = (shapes: TShape[]) =>
	shapes.map(({ points, stroke }) => [points.map(({ x, y }) => [x, y]), stroke.paint]);

describe("light in bubbles", () => {
	it.each(VARIANTS)("comes back after a whole turn of its flow, as %s", (variant) => {
		const still = looksOf(drawn({}, { variant }));
		expect(looksOf(drawn({}, { variant, flowShift: 1 }))).toEqual(still);
		expect(looksOf(drawn({}, { variant, flowShift: 0.4 }))).not.toEqual(still);
	});

	it("leaves the rest where they are when one more is asked for", () => {
		const start = startingSettingsOf("lightBubbles");
		const [few, more] = [4, 5].map((count) => lightBubblesIn({ ...start, box: BOX, count }));
		expect(more.slice(0, 4)).toEqual(few);
	});

	it("keeps its own bubbles whatever the seed's are", () => {
		const start = startingSettingsOf("lightBubbles");
		const bubbles = lightBubblesIn({ ...start, box: BOX, count: 3 });
		expect(looksOf(drawn({ dealsBubbles: false, bubbles }))).toEqual(looksOf(drawn()));
	});

	it("is written as SVG with its light all the way round, not as one color", () => {
		const doc = newDoc({ shapes: drawn({}, { count: 1 }).slice(0, 1) });
		const svg = displayListToSvg(buildDisplayList(doc, 0));
		expect(svg).toContain("<mask");
		expect(new Set(svg.match(/<path [^>]*fill="#[0-9a-f]+"/g)).size).toBeGreaterThan(5);
	});
});
