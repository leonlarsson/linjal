import { describe, expect, it } from "vitest";

import { EXTRA_THROWS, NEVER_THROWN, withExtraThrow } from "./extraThrows";
import { PATTERN_KINDS } from "./kinds/kinds";
import type { TPatternKind } from "./kinds/kindTypes";
import { randomPattern } from "./random";
import { ownSettingsOf, ownValueOf } from "./settings/ownSettings";

const KINDS = PATTERN_KINDS.map(({ id }) => id).filter((id) => ownSettingsOf(id).length > 0);
const LISTED = new Set([...Object.keys(EXTRA_THROWS), ...Object.keys(NEVER_THROWN)]);

/** Whether its list has a throw give it more than one value, however seldom. */
const isThrown = (one: ReturnType<typeof ownSettingsOf>[number]) =>
	one.type === "number"
		? !!one.thrown && one.thrown[0] !== one.thrown[1]
		: one.type === "choice"
			? new Set(one.thrown).size > 1
			: one.type === "switch" && one.thrown > 0;

it("one throw in four changes one", () => {
	const settings = randomPattern(7, "turing");
	const seeds = Array.from({ length: 2000 }, (_, i) => i * 104729 + 17);
	const changed = seeds.filter((seed) => withExtraThrow(settings, seed) !== settings);

	expect(changed.length / seeds.length).toBeCloseTo(0.25, 1);
});

describe.each(KINDS)("the settings of %s", (kind: TPatternKind) => {
	const throws = Array.from({ length: 400 }, (_, i) => randomPattern(i * 7919 + 3, kind));

	it("are each thrown, or in one of the two lists of those that aren't", () => {
		const still = ownSettingsOf(kind).filter(
			(one) =>
				!isThrown(one) &&
				new Set(throws.map((settings) => JSON.stringify(ownValueOf(settings, one.path)))).size < 2,
		);

		expect(still.map(({ path }) => path).filter((path) => !LISTED.has(path))).toEqual([]);
	});

	it("change one at a time, now and then, and stay within their range", () => {
		const changed = throws.slice(0, 60).map((one, seed) => {
			const next = withExtraThrow(one, seed);
			const own = ownSettingsOf(kind).filter(
				({ path }) =>
					JSON.stringify(ownValueOf(next, path)) !== JSON.stringify(ownValueOf(one, path)),
			);

			for (const setting of own) {
				expect(EXTRA_THROWS[setting.path], setting.path).toBeDefined();

				if (setting.type === "number") {
					const shown = (ownValueOf(next, setting.path) as number) * (setting.by ?? 1);

					expect(shown).toBeGreaterThanOrEqual(setting.min - 1e-6);
					expect(shown).toBeLessThanOrEqual(setting.max + 1e-6);
				}
			}

			return own.length;
		});

		expect(Math.max(...changed)).toBeLessThanOrEqual(1);
		expect(changed.filter((count) => count > 0).length).toBeLessThan(30);
	});
});

it("both lists name settings there are, and none is in both", () => {
	const paths = new Set(KINDS.flatMap((kind) => ownSettingsOf(kind).map(({ path }) => path)));

	expect([...LISTED].filter((path) => !paths.has(path))).toEqual([]);
	expect(Object.keys(EXTRA_THROWS).filter((path) => path in NEVER_THROWN)).toEqual([]);
});
