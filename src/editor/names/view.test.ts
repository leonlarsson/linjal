import { describe, expect, it } from "vitest";

import { clearestNear, placeInRoom, shapeForWindow } from "./view";

const plan = {
	width: 1290,
	height: 2796,
	wordBox: { minX: 100, minY: 1000, maxX: 1190, maxY: 1800 },
};

const wordIn = (
	place: ReturnType<typeof placeInRoom>,
	{ minX, minY, maxX, maxY } = plan.wordBox,
) => ({
	left: place.x + minX * place.scale,
	top: place.y + minY * place.scale,
	right: place.x + maxX * place.scale,
	bottom: place.y + maxY * place.scale,
});

describe("where a picture goes in the room for it", () => {
	it("is the shape the window has by itself", () => {
		expect(shapeForWindow({ width: 390, height: 844 })).toBe("phone");
		expect(shapeForWindow({ width: 1440, height: 900 })).toBe("desktop");
		expect(shapeForWindow({ width: 1000, height: 900 })).toBe("square");
	});

	it("covers a room it's larger than, the word in the middle", () => {
		const place = placeInRoom(plan, { width: 390, height: 640 }, false);
		expect(place.scale).toBeCloseTo(390 / 1290);
		const word = wordIn(place);
		expect((word.top + word.bottom) / 2).toBeCloseTo(320);
		expect(place.y).toBeLessThanOrEqual(0);
		expect(place.y + plan.height * place.scale).toBeGreaterThanOrEqual(640);
	});

	it("never cuts the word off, however low the room is (a keyboard under it)", () => {
		for (const height of [90, 160, 240, 400]) {
			const room = { width: 390, height };
			const word = wordIn(placeInRoom(plan, room, false));
			expect(word.left, `${height}`).toBeGreaterThanOrEqual(0);
			expect(word.right, `${height}`).toBeLessThanOrEqual(room.width);
			expect(word.top, `${height}`).toBeGreaterThanOrEqual(0);
			expect(word.bottom, `${height}`).toBeLessThanOrEqual(room.height);
		}
	});

	it("shows all of it, with room round it, when it's asked for whole", () => {
		const room = { width: 1440, height: 700 };
		const place = placeInRoom(plan, room, true);
		expect(place.y).toBeGreaterThan(0);
		expect(place.y * 2 + plan.height * place.scale).toBeCloseTo(room.height);
		expect(place.x * 2 + plan.width * place.scale).toBeCloseTo(room.width);
	});

	it("covers the room with a picture of words all over", () => {
		const place = placeInRoom({ ...plan, wordBox: null }, { width: 390, height: 200 }, false);
		expect(place.scale).toBeCloseTo(390 / 1290);
	});
});

describe("the moment a still is of", () => {
	it("is the nearest one the word reads best at, round the end of the loop too", () => {
		const moves = { duration: 8, clearest: [0, 8 / 3, 16 / 3] };
		expect(clearestNear(moves, 1.1)).toBe(0);
		expect(clearestNear(moves, 1.5)).toBeCloseTo(8 / 3);
		expect(clearestNear(moves, 7.4)).toBe(0);
	});

	it("is the one that's up where the word reads as well at any", () => {
		expect(clearestNear({ duration: 8, clearest: [] }, 1.1)).toBe(1.1);
	});
});
