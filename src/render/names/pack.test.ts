import { describe, expect, it } from "vitest";

import type { IDisplayList, IDrawGroup } from "#/doc/displayList";
import type { TPath } from "#/doc/path";
import type { TMatrix } from "#/lib/math";

import { buffersOf, createPacker, createUnpacker } from "./pack";

const square = (at: number, size: number): TPath => [
	["M", at, at],
	["L", at + size, at],
	["C", at + size, at + 1, at + size, at + 2, at + size, at + size],
	["O", at, at, 4],
	["Z"],
];

const groupOf = (path: TPath, matrix: TMatrix, clips?: TPath[]): IDrawGroup => ({
	shapeId: "one",
	opacity: 1,
	blend: "normal",
	glow: null,
	items: [
		{
			path,
			matrix,
			fill: { paint: { kind: "solid", color: "#ff0000" }, hasSeam: false },
		},
	],
	...(clips && { clips }),
});

const listOf = (groups: IDrawGroup[]): IDisplayList => ({
	width: 100,
	height: 100,
	backdrop: [{ path: square(0, 100), matrix: [1, 0, 0, 1, 0, 0] }],
	groups,
});

/** A frame gone to the page and back, as a worker sends it. */
const sent = <T>(value: T): T => structuredClone(value);

describe("a word's frames, packed", () => {
	it("come out as they went in", () => {
		const mask = square(8, 32);
		const dots: TPath = [["D", "circle", 3, new Float64Array([1, 2, 3, 4])]];
		const frames = [0, 1, 2].map((turn) =>
			listOf([
				groupOf(square(4, 16), [1, 0, 0, 1, turn, 0], [mask]),
				groupOf(square(turn, 16), [1, 0, 0, 1, 0, 0], [mask]),
				groupOf(dots, [1, 0, 0, 1, 0, 0]),
			]),
		);
		const pack = createPacker();
		const unpacker = createUnpacker();
		const packed = frames.map((frame) => sent(pack(frame)));
		packed.forEach(unpacker.take);
		packed.forEach((list, index) => {
			expect(unpacker.listOf(list)).toEqual(frames[index]);
		});
	});

	it("say an outline once, however many frames and shapes have it", () => {
		const pack = createPacker();
		const mask = square(8, 32);
		const frame = (turn: number) =>
			listOf([
				groupOf(square(4, 16), [1, 0, 0, 1, turn, 0], [mask]),
				groupOf(square(6, 16), [1, 0, 0, 1, 0, turn], [mask]),
			]);
		expect(pack(frame(0)).outlines).toHaveLength(4);
		const second = pack(frame(1));
		expect(second.outlines).toHaveLength(0);
		expect(buffersOf(second)).toEqual([]);
	});

	it("give shapes in one mask the very same mask, which the canvas cuts them out by at once", () => {
		const mask = square(8, 32);
		const list = createPacker()(
			listOf([
				groupOf(square(4, 16), [1, 0, 0, 1, 0, 0], [mask]),
				groupOf(square(6, 16), [1, 0, 0, 1, 0, 0], [mask]),
			]),
		);
		const unpacker = createUnpacker();
		unpacker.take(list);
		const [one, other] = unpacker.listOf(list).groups;
		expect(one.clips?.[0]).toBe(other.clips?.[0]);
	});

	it("let go of an outline with the last frame that has it, but never of the latest one's", () => {
		const pack = createPacker();
		const unpacker = createUnpacker();
		const frames = [0, 1, 2].map((turn) =>
			pack(listOf([groupOf(square(turn, 16), [1, 0, 0, 1, 0, 0])])),
		);
		frames.forEach(unpacker.take);
		const all = unpacker.weight();
		unpacker.drop(frames[0]);
		const fewer = unpacker.weight();
		expect(fewer).toBeLessThan(all);
		unpacker.drop(frames[1]);
		unpacker.drop(frames[2]);
		// None is kept, but the next one packed may name what the last one sent had.
		expect(unpacker.weight()).toBeGreaterThan(0);
		const next = pack(listOf([groupOf(square(2, 16), [1, 0, 0, 1, 5, 5])]));
		expect(next.outlines).toHaveLength(0);
		unpacker.take(next);
		expect(unpacker.listOf(next).groups[0].items[0].path).toEqual(square(2, 16));
	});
});
