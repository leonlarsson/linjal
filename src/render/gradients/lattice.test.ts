import { describe, expect, it } from "vitest";

import { createLattice } from "./lattice";

/** A half float's bits as the number they say. */
const numberOf = (bits: number) => {
	const size = (bits >> 10) & 31;
	const share = (bits & 1023) / 1024;
	const value = size === 0 ? share * 2 ** -14 : (1 + share) * 2 ** (size - 15);

	return bits & 0x8000 ? -value : value;
};

describe("the lattice noise is made from", () => {
	it("holds directions, each beside the next one's", () => {
		const { directions, update } = createLattice(8, true);
		update(5, 1.3, 0.4);

		for (let i = 0; i < 64; i++) {
			const [x, y] = directions.subarray(i * 4);
			const next = i % 8 === 7 ? i - 7 : i + 1;
			expect(Math.hypot(x, y)).toBeCloseTo(1, 5);
			expect([...directions.subarray(i * 4 + 2, i * 4 + 4)]).toEqual([
				...directions.subarray(next * 4, next * 4 + 2),
			]);
		}
	});

	it("is the same in half floats, as near as those can say", () => {
		const [whole, half] = [createLattice(16, true), createLattice(16)];
		whole.update(5, 1.3, 0.4);
		half.update(5, 1.3, 0.4);

		for (const [i, value] of whole.directions.entries()) {
			expect(Math.abs(numberOf(half.directions[i]) - value)).toBeLessThan(0.0005);
		}
	});

	it("is back where it began at the loop's end", () => {
		const { directions, update } = createLattice(8, true);
		update(5, 0, 1);
		const before = [...directions];
		update(5, Math.PI * 2, 1);

		for (const [i, value] of directions.entries()) {
			expect(value).toBeCloseTo(before[i], 4);
		}
	});
});
