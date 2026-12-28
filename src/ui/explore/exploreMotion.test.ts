import { describe, expect, it } from "vitest";

import {
	draggedTo,
	fillOf,
	type IPose,
	type IWallPlaces,
	nearestTo,
	nextThatWay,
	posesAt,
	zoomedBetween,
} from "./exploreMotion";

const SHAPE = 16 / 9;
const PLACES: IWallPlaces = {
	room: { width: 1440, height: 830 },
	shape: SHAPE,
	middle: { x: 720, y: 415, width: 830 },
	six: [
		{ x: 154, y: 252, width: 250 },
		{ x: 154, y: 415, width: 250 },
		{ x: 154, y: 578, width: 250 },
		{ x: 1286, y: 252, width: 250 },
		{ x: 1286, y: 415, width: 250 },
		{ x: 1286, y: 578, width: 250 },
	],
};
const every = () => true;

const isAt = (pose: IPose, place: { x: number; y: number; width: number }, opacity = 1) => {
	expect(pose.x).toBeCloseTo(place.x, 6);
	expect(pose.y).toBeCloseTo(place.y, 6);
	expect(pose.width).toBeCloseTo(place.width, 6);
	expect(pose.opacity).toBeCloseTo(opacity, 6);
};

describe("moving between two of Explore's walls", () => {
	it("rests with every picture where it's laid out", () => {
		const { middle, six, next } = posesAt(PLACES, null, 0);
		isAt(middle, PLACES.middle);
		six.forEach((pose, place) => {
			isAt(pose, PLACES.six[place]);
		});
		expect(next).toEqual([]);
	});

	it("starts at the wall it leaves and ends at the next, whichever it goes to", () => {
		for (const place of PLACES.six.keys()) {
			const start = posesAt(PLACES, { kind: "six", place }, 0);
			isAt(start.middle, PLACES.middle);
			start.six.forEach((pose, other) => {
				isAt(pose, PLACES.six[other]);
			});
			expect(start.next.every(({ opacity }) => opacity === 0)).toBe(true);
			const end = posesAt(PLACES, { kind: "six", place }, 1);
			isAt(end.six[place], PLACES.middle);
			end.next.forEach((pose, other) => {
				isAt(pose, PLACES.six[other]);
			});
			expect(end.middle.opacity).toBe(0);
		}
	});

	it("shows the one gone to whole all the way, growing by as much again each step", () => {
		const widths = [0, 0.25, 0.5, 0.75, 1].map((t) => {
			const pose = posesAt(PLACES, { kind: "six", place: 4 }, t).six[4];
			expect(pose.opacity).toBe(1);

			return pose.width;
		});
		const steps = widths.slice(1).map((width, i) => width / widths[i]);

		for (const step of steps) {
			expect(step).toBeCloseTo(steps[0], 6);
		}
	});

	it("keeps one point still as it zooms, as a camera going closer does", () => {
		const [from, to] = [PLACES.six[0], PLACES.middle];
		// Where the two pictures' own places agree.
		const still = (from.x * to.width - to.x * from.width) / (to.width - from.width);

		for (const t of [0.1, 0.4, 0.8]) {
			const now = zoomedBetween(from, to, t);
			expect((still - now.x) / now.width).toBeCloseTo((still - from.x) / from.width, 6);
		}
	});

	it("comes closer on the way to one nearly as large, whose own six close in from outside", () => {
		const wide: IWallPlaces = {
			...PLACES,
			six: [
				{ x: -71, y: 206, width: 706 },
				{ x: -71, y: 624, width: 706 },
				{ x: 720, y: -73, width: 830 },
				{ x: 1511, y: 206, width: 706 },
				{ x: 1511, y: 624, width: 706 },
				{ x: 720, y: 903, width: 830 },
			],
		};

		for (const place of wide.six.keys()) {
			const aim = { kind: "six", place } as const;
			isAt(posesAt(wide, aim, 0).six[place], wide.six[place]);
			isAt(posesAt(wide, aim, 1).six[place], wide.middle);
			const halfway = posesAt(wide, aim, 0.5);
			expect(halfway.six[place].width).toBeGreaterThan(wide.middle.width * 1.05);
			// Never one over another: those left behind are gone as the new ones come.
			const { middle, next } = posesAt(wide, aim, 0.6);
			expect(middle.opacity).toBeLessThan(0.01);
			expect(Math.abs(next[2].y - posesAt(wide, aim, 0.6).six[place].y)).toBeGreaterThan(
				(next[2].width + posesAt(wide, aim, 0.6).six[place].width) / 2 / SHAPE,
			);
		}
	});

	it("fills the window with the one in the middle, and leaves nothing bare", () => {
		const { middle, six } = posesAt(PLACES, { kind: "fill" }, 1);
		isAt(middle, fillOf(PLACES));
		expect(middle.width).toBeGreaterThanOrEqual(PLACES.room.width);
		expect(middle.width / SHAPE).toBeGreaterThanOrEqual(PLACES.room.height);
		expect(six.every(({ opacity }) => opacity === 0)).toBe(true);
	});

	it("comes to a wall of another shape where its own pictures are laid", () => {
		const other = { ...PLACES, shape: 1, middle: { x: 720, y: 415, width: 600 } };
		const { swapped, next, middle } = posesAt(PLACES, { kind: "swap" }, 1, other);
		isAt(swapped as IPose, other.middle);
		isAt(next[2], other.six[2]);
		expect(middle.opacity).toBe(0);
	});
});

describe("which picture is meant", () => {
	it("is the one under the pointer, or the nearest to it", () => {
		expect(nearestTo(PLACES, 154, 252, every)).toEqual({ kind: "six", place: 0 });
		expect(nearestTo(PLACES, 1400, 800, every)).toEqual({ kind: "six", place: 5 });
		expect(nearestTo(PLACES, 720, 100, every)).toEqual({ kind: "fill" });
	});

	it("is never one that isn't there yet", () => {
		expect(nearestTo(PLACES, 154, 252, (place) => place !== 0)).toEqual({ kind: "six", place: 1 });
	});

	it("is the one a drag brings in from the other side, by as much as it's dragged", () => {
		expect(draggedTo(PLACES, 283, 0, every)).toMatchObject({ place: 1, share: 0.5 });
		expect(draggedTo(PLACES, -566, 0, every)?.place).toBe(4);
		expect(draggedTo(PLACES, 0, -200, every)).toBeNull();
	});

	it("goes by the arrow keys from one to the next that way", () => {
		const all = [PLACES.middle, ...PLACES.six];
		expect(nextThatWay(all, 0, "left", every)).toBe(2);
		expect(nextThatWay(all, 2, "up", every)).toBe(1);
		expect(nextThatWay(all, 2, "right", every)).toBe(0);
		expect(nextThatWay(all, 1, "up", every)).toBeNull();
	});
});
