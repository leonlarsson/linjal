import { describe, expect, it } from "vitest";

import { patternKindOf } from "#/doc/patterns/kinds/kinds";

import { listExamples } from "../../../scripts/listExamples";

import type { IListable } from "./exampleList";
import { PATTERN_EXAMPLES } from "./patternExamples";
import {
	EXAMPLES_SHOWN,
	type IListedExample,
	listedFrom,
	nextExamples,
	pickExamples,
} from "./shownExamples";

const LISTED = listedFrom(listExamples());

/** Numbers that look random and are the same each time. */
const dealtFrom = (seed: number) => {
	let at = seed;

	return () => {
		at = (at * 16807) % 2147483647;

		return at / 2147483647;
	};
};

describe("the examples on the patterns' start page", () => {
	it("are picked from every one there is, found by the same words and in the same order as in the gallery", () => {
		const listed = ({ id, name, kind, family, moves, words }: IListable) => ({
			...{ id, name, kind, family, moves, words },
		});
		expect(LISTED.map(listed)).toEqual(PATTERN_EXAMPLES.map(listed));
	});

	it("are unlike each other, and two at most move", () => {
		const seen = new Set<string>();
		// One run of numbers for all of them: runs from seeds close together begin alike.
		const random = dealtFrom(20261224);

		for (let visit = 0; visit < 2000; visit++) {
			const picked = pickExamples(LISTED, random);
			expect(picked).toHaveLength(EXAMPLES_SHOWN);
			expect(new Set(picked.map(({ kind }) => kind)).size).toBe(EXAMPLES_SHOWN);
			expect(new Set(picked.map(({ kind }) => patternKindOf(kind).family)).size).toBe(
				EXAMPLES_SHOWN,
			);
			expect(picked.filter(({ moves }) => moves).length).toBeLessThanOrEqual(2);

			for (const { id } of picked) {
				seen.add(id);
			}
		}

		// Every one has its turn.
		expect(seen.size).toBe(LISTED.length);
	});

	it("all have been shown before any comes back, and then not within five presses", () => {
		const random = dealtFrom(4);
		const at = new Map<string, number>();
		let before: IListedExample[] = [];

		for (let press = 0; press < 120; press++) {
			const { picked, shownNow } = nextExamples(LISTED, before, random);
			before = shownNow;
			expect(new Set(picked).size).toBe(EXAMPLES_SHOWN);

			for (const { id } of picked) {
				expect(press - (at.get(id) ?? Number.NEGATIVE_INFINITY)).toBeGreaterThan(5);
				at.set(id, press);
			}

			if (press === Math.ceil(LISTED.length / EXAMPLES_SHOWN) - 1) {
				expect(at.size).toBe(LISTED.length);
			}
		}
	});

	it("are as many as there can be where they're all alike", () => {
		const alike = LISTED.filter(({ kind }) => kind === LISTED[0].kind);
		expect(pickExamples(alike, dealtFrom(1))).toHaveLength(1);
		expect(pickExamples([])).toEqual([]);
	});
});
