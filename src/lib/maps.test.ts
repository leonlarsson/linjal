import { describe, expect, it } from "vitest";

import { keptByKey, pairTable } from "./maps";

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

describe("keptByKey", () => {
	it("makes each once, and lets go of the one that's gone unasked longest", () => {
		const kept = keptByKey<string>(2);
		const made: string[] = [];
		const ask = (key: string) =>
			kept(key, () => {
				made.push(key);

				return key.toUpperCase();
			});
		expect(["a", "b", "a", "c", "a", "b"].map(ask)).toEqual(["A", "B", "A", "C", "A", "B"]);
		expect(made).toEqual(["a", "b", "c", "b"]);
	});

	it("keeps nothing as something too", () => {
		const kept = keptByKey<null>(1);
		let made = 0;
		const make = () => {
			made++;

			return null;
		};
		expect([kept("a", make), kept("a", make)]).toEqual([null, null]);
		expect(made).toBe(1);
	});
});
