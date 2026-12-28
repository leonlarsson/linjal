import { describe, expect, it } from "vitest";

import { newDrawnPixels } from "./draw";
import { brushOfPiece, NO_STAMP, OwnBrushSchema } from "./ownBrush";
import { newPaint } from "./paint";
import { newCanvas, OWN_BRUSH_ID, strokeWith, toolOf } from "./tools";

const IDS = ["leaf", "mine"];

/** Two pixels side by side, leaf then a color of one's own, in the middle of a larger piece. */
const made = () => {
	const paint = newPaint(6, 5);
	paint.of[2 * 6 + 2] = 0;
	paint.of[2 * 6 + 3] = 1;
	const colors = [
		{ id: "mine", name: "", shades: ["#ff0000"] },
		{ id: "other", name: "", shades: ["#00ff00"] },
	];

	return brushOfPiece({ paint, taken: new Uint8Array(30), colorIds: IDS, colors }, "Two");
};

describe("a brush of one's own", () => {
	it("is what was painted, without the empty room round it, and comes back from text", () => {
		const brush = made();
		expect([brush?.width, brush?.height]).toEqual([2, 1]);
		expect(brush?.colors.map(({ id }) => id)).toEqual(["mine"]);
		expect(OwnBrushSchema.parse(JSON.parse(JSON.stringify(brush)))).toEqual(brush);
	});

	it("is put down its own length apart along a stroke, or in the color in hand", () => {
		const tool = toolOf(OWN_BRUSH_ID);
		const drawn = (takesInk: boolean) => {
			const paint = newPaint(8, 1);
			const canvas = newCanvas(paint, newDrawnPixels(8, 1), IDS, {
				of: "mine",
				shade: 4,
				texture: null,
				size: 1,
				tipShape: "round",
				hardness: 1,
				isLit: false,
				mirror: "none",
				wraps: false,
				isFilled: true,
				letters: { text: "", face: "tall", size: 1 },
				stamp: { ...NO_STAMP, brush: made(), takesInk, spacing: 1.5 },
				sets: {},
				seed: 1,
			});

			if (!tool) {
				throw new Error("No tool");
			}

			const goTo = strokeWith(tool, canvas);
			goTo(1, 0);
			goTo(7, 0);

			return Array.from(paint.of);
		};
		expect(drawn(false)).toEqual([0, 1, -1, 0, 1, -1, 0, 1]);
		expect(drawn(true)).toEqual([1, 1, -1, 1, 1, -1, 1, 1]);
	});
});
