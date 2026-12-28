import { expect, it } from "vitest";

import { placedTight } from "#/doc/slice/placedSlice";
import { type ICutPlan, planCut } from "#/doc/slice/planningCut";
import { type TSlice } from "#/doc/slice/sliceSchema";
import { cutThrough } from "#/editor/slice/cutThrough";
import { composedSlice } from "#/editor/slice/slicesComposed";
import type { TVec } from "#/lib/math";

import { type ICutShown, isSettled, openingOf, shownNext } from "./sliceOpening";

const SIZE = { width: 1600, height: 1000 };
const whole = composedSlice(0, SIZE);

const openingAlong = (from: TVec, to: TVec, slice: TSlice = whole) => {
	const plan = planCut(slice, from, to) as ICutPlan;

	return openingOf(placedTight(slice), cutThrough(slice, plan, 3), [from, to]);
};

const FRAMES = Array.from({ length: 20 }, (_, at) => at * 16);

it("shows all of each piece a cut makes, little by little, and lets go of it the same way", () => {
	const opening = openingAlong([0, 500], [1600, 480]);
	const parts = opening?.after.cuts.at(-1)?.parts ?? [];
	expect(parts.length).toBeGreaterThan(1);
	let shown: ICutShown | null = null;

	for (const now of FRAMES) {
		shown = shownNext(shown, opening, { now, isCalm: false });

		if (now === 0) {
			expect(shown && isSettled(shown)).toBe(false);
		}
	}

	expect(shown && isSettled(shown)).toBe(true);
	expect([...(shown?.washes.values() ?? [])].map(({ one }) => one.piece.id)).toEqual(
		parts.map(({ into }) => into),
	);
	const gone = shownNext(shown, null, { now: 330, isCalm: false });
	expect(gone?.washes.size).toBe(parts.length);
	expect(gone?.share).toBeLessThan(1);
	expect(shownNext(shown, null, { now: 330, isCalm: true })).toBeNull();
	const calm = shownNext(null, opening, { now: 0, isCalm: true });
	expect(calm && isSettled(calm)).toBe(true);
});

it("keeps the side that's new while a line trembles over the middle", () => {
	const line = (y: number): [TVec, TVec] => [
		[0, y],
		[1600, y],
	];
	const sideAt = (y: number, side: 1 | -1 | null) => {
		const plan = planCut({ ...whole, pieces: whole.pieces.slice(0, 1), cuts: [] }, ...line(y), {
			side,
		}) as ICutPlan;

		return plan.line[1][0] > plan.line[0][0] ? 1 : -1;
	};
	expect(sideAt(480, null)).not.toBe(sideAt(520, null));

	for (const side of [1, -1] as const) {
		expect([sideAt(480, side), sideAt(520, side)]).toEqual([side, side]);
		expect([sideAt(200, side), sideAt(800, side)]).toEqual([sideAt(200, null), sideAt(800, null)]);
	}
});
