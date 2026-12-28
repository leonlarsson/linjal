import { expect, it } from "vitest";

import { wheelTurns } from "./exploreWheel";

/** How many walls a scroll goes through, where each takes so much of it. */
const wallsOf = (turns: { at: number; strength: number }[], whole: number) => {
	const wheel = wheelTurns();
	let gone = 0;
	let walls = 0;

	for (const { at, strength } of turns) {
		if (wheel.isAsked(strength, at)) {
			gone += strength;
		}

		if (gone >= whole) {
			gone = 0;
			walls += 1;
			wheel.pause(at + 320);
		}
	}

	return walls;
};

/** A swipe of a trackpad: up to its strongest, then gliding on, weaker and weaker. */
const swipe = (from: number, strongest: number) =>
	Array.from({ length: 90 }, (_, frame) => ({
		at: from + frame * 16,
		strength: strongest * Math.min((frame + 1) / 7, 1) * Math.exp(-Math.max(frame - 12, 0) / 18),
	}));

it("goes to one wall a swipe, however strong and long, and to another by the next", () => {
	expect(wallsOf(swipe(0, 60), 300)).toBe(1);
	expect(wallsOf([...swipe(0, 60), ...swipe(2000, 60)], 300)).toBe(2);
	// Swiped again while the first still glides.
	const first = swipe(0, 60).slice(0, 50);
	expect(wallsOf([...first, ...swipe(50 * 16, 60)], 300)).toBe(2);
});

it("goes on for as long as a mouse's wheel is kept turning", () => {
	const notches = Array.from({ length: 40 }, (_, notch) => ({ at: notch * 80, strength: 100 }));
	expect(wallsOf(notches, 300)).toBeGreaterThan(3);
});
