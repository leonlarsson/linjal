import { describe, expect, it } from "vitest";

import { pairTable } from "./maps";

describe("pairTable", () => {
	it("keeps a number for each pair, in the order it's written, as it grows", () => {
		const table = pairTable();
		const kept = new Map<string, number>();
		for (let i = 0; i < 5000; i++) {
			const [a, b] = [((i * 7919) % 300) - 150, ((i * 104729) % 211) - 100];
			table.set(a, b, i);
			kept.set(`${a} ${b}`, i);
		}
		for (let a = -152; a < 152; a++) {
			for (let b = -102; b < 113; b++) {
				expect(table.get(a, b)).toBe(kept.get(`${a} ${b}`) ?? -1);
			}
		}
	});
});
