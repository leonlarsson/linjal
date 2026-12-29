import { describe, expect, it } from "vitest";

import { newInkPace } from "./inkPace";

/** Plays so many frames on a card that takes so long for a sheet with one look at each pixel. */
const played = (
	pace: ReturnType<typeof newInkPace>,
	whole: (frame: number) => number,
	frames = 200,
) =>
	Array.from({ length: frames }, (_, frame) => {
		const level = pace.levelNow();
		pace.add(whole(frame) * level.fineness ** 2 * level.looks, level);

		return level;
	});

describe("how finely marbling is drawn while it plays", () => {
	it("is as fine as it gets on a quick card, and gives up pixels only on one that can't keep up", () => {
		expect(played(newInkPace(), () => 0.8).at(-1)).toEqual({ fineness: 1, looks: 4 });
		expect(played(newInkPace(), () => 12).at(-1)).toEqual({ fineness: 1, looks: 1 });
		expect(played(newInkPace(), () => 40).at(-1)).toEqual({ fineness: 0.5, looks: 1 });
	});

	it("gets sharp again once there's time", () => {
		const pace = newInkPace();
		expect(played(pace, () => 40).at(-1)?.fineness).toBe(0.5);
		expect(played(pace, () => 0.8).at(-1)).toEqual({ fineness: 1, looks: 4 });
	});

	it("isn't put off by one late frame, and settles instead of going back and forth", () => {
		const levels = played(newInkPace(), (frame) => (frame === 100 ? 30 : 1.3 + (frame % 5) * 0.1));
		const changes = levels.filter((level, i) => i > 60 && level !== levels[i - 1]);
		expect(changes).toEqual([]);
	});
});
