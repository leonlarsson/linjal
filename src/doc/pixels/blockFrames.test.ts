import { describe, expect, it } from "vitest";

import {
	blockInFrame,
	changesOf,
	heldStill,
	withBlockChanged,
	withGapFilled,
	withOtherFrames,
} from "./blockFrames";
import { PlacedBlockSchema } from "./schema";

const frames = ["a", "b", "c", "d", "e"].map((id) => ({ id, seconds: 0.1 }));
const tree = PlacedBlockSchema.parse({ id: "t", block: "oak", x: 10, y: 20, sets: { turn: 350 } });

/** The tree changed in a frame. */
const changed = (
	placed: typeof tree,
	frameId: string,
	change: Partial<typeof tree>,
	isAll = false,
) =>
	withBlockChanged(
		placed,
		{ ...blockInFrame(placed, frames, frameId), ...change },
		{ frames, frameId, isAll },
	);

const acrossOf = (placed: typeof tree, order = frames) =>
	order.map(({ id }) => blockInFrame(placed, order, id).x);

describe("a block from frame to frame", () => {
	it("holds a change until the next, and the first frame's own stays", () => {
		const moved = changed(changed(tree, "d", { x: 40 }), "b", { x: 20 });
		expect(acrossOf(moved)).toEqual([10, 20, 20, 40, 40]);
		expect(changesOf(moved, frames)).toEqual([0, 1, 3]);
		expect(acrossOf(changed(moved, "a", { x: 0 }))).toEqual([0, 20, 20, 40, 40]);
		expect(PlacedBlockSchema.parse(moved)).toEqual(moved);
	});

	it("moves as far in every frame when all are changed, and leaves the rest of each", () => {
		const moved = changed(changed(tree, "c", { x: 30, size: 2 }), "e", { x: 35, seed: 9 }, true);
		expect(acrossOf(moved)).toEqual([15, 15, 35, 35, 35]);
		expect(frames.map(({ id }) => blockInFrame(moved, frames, id).size)).toEqual([1, 1, 2, 2, 2]);
		expect(blockInFrame(moved, frames, "a").seed).toBe(9);
	});

	it("is the same in every frame again, as it is in the one that shows", () => {
		const still = heldStill(changed(tree, "c", { x: 30 }), frames, "d");
		expect(still).toEqual({ ...tree, x: 30 });
	});

	it("fills the frames between two changes, the short way round", () => {
		const turn = {
			id: "turn",
			step: 5,
			turns: true,
			valueIn: ({ sets }: typeof tree) => Number(sets.turn),
		};
		const filled = withGapFilled(changed(tree, "e", { x: 30, sets: { turn: 30 } }), frames, "e", [
			turn,
		]);
		expect(acrossOf(filled)).toEqual([10, 15, 20, 25, 30]);
		expect(frames.map(({ id }) => blockInFrame(filled, frames, id).sets.turn)).toEqual([
			350, 0, 10, 20, 30,
		]);
	});

	it("shows each frame as it did when they're put in another order or one goes", () => {
		const moved = changed(changed(tree, "b", { x: 20 }), "d", { x: 40 });
		const [a, b, c, d, e] = frames;
		const turned = [d, a, c, b];
		expect(acrossOf(withOtherFrames(moved, frames, turned), turned)).toEqual([40, 10, 20, 20]);
		const fewer = [a, c, d, e];
		expect(acrossOf(withOtherFrames(moved, frames, fewer), fewer)).toEqual([10, 20, 40, 40]);
	});
});
