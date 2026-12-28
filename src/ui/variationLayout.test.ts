import { describe, expect, it } from "vitest";

import {
	CAPTION_HEIGHT,
	type IPlaceOnStage,
	RUN_LABEL_HEIGHT,
	variationLayout,
} from "./variationLayout";

const ROOMS = {
	desktop: { width: 1088, height: 823 },
	wide: { width: 2200, height: 1000 },
	narrow: { width: 600, height: 700 },
	phone: { width: 390, height: 470 },
	small: { width: 320, height: 330 },
};
const PICTURES = {
	desktop: { width: 1920, height: 1080 },
	ultrawide: { width: 3440, height: 1440 },
	phone: { width: 1080, height: 1920 },
	square: { width: 1080, height: 1080 },
	banner: { width: 1500, height: 500 },
};

const cases = Object.entries(ROOMS).flatMap(([room, roomSize]) =>
	Object.entries(PICTURES).map(
		([picture, size]) => [`${picture} in ${room}`, roomSize, size] as const,
	),
);

const bottomOf = (place: IPlaceOnStage) => place.top + place.height + CAPTION_HEIGHT;
const overlap = (one: IPlaceOnStage, other: IPlaceOnStage) =>
	one.left < other.left + other.width &&
	other.left < one.left + one.width &&
	one.top < bottomOf(other) &&
	other.top < bottomOf(one);

describe.each(cases)("the six round a %s", (_name, room, picture) => {
	const { inHand, six, earlier, later } = variationLayout(room, picture);

	it("all fit in the room, words and all, none over another, the one in hand the largest", () => {
		for (const place of [inHand, ...six]) {
			expect(place.left).toBeGreaterThanOrEqual(0);
			expect(place.left + place.width).toBeLessThanOrEqual(room.width);
			expect(place.top).toBeGreaterThanOrEqual(0);
			expect(bottomOf(place)).toBeLessThanOrEqual(room.height + 1);
		}

		// The runs have no words under them.
		const runs = [...earlier, ...later].map((place) => ({
			...place,
			height: place.height - CAPTION_HEIGHT,
		}));

		for (const place of runs) {
			expect(place.left).toBeGreaterThanOrEqual(0);
			expect(place.left + place.width).toBeLessThanOrEqual(room.width);
			expect(place.top).toBeGreaterThanOrEqual(RUN_LABEL_HEIGHT);
			expect(bottomOf(place)).toBeLessThanOrEqual(room.height);
		}

		const all = [inHand, ...six, ...runs];

		for (const [index, one] of all.entries()) {
			for (const other of all.slice(index + 1)) {
				expect(overlap(one, other)).toBe(false);
			}
		}

		// The one in hand is clearly the largest, and each has the picture's shape, to a whole px.
		expect(six).toHaveLength(6);

		for (const place of six) {
			expect(inHand.width / place.width).toBeGreaterThan(1.45);
			const wanted = (place.height * picture.width) / picture.height;
			expect(Math.abs(place.width - wanted)).toBeLessThan(1 + picture.width / picture.height);
		}
	});
});

describe("the six round a picture", () => {
	it("are over and under it on a desktop, and beside it when it's upright", () => {
		const wide = variationLayout(ROOMS.desktop, PICTURES.desktop);
		expect(wide.six[0].top).toBeLessThan(wide.inHand.top);
		expect(wide.six[5].top).toBeGreaterThan(wide.inHand.top);
		const upright = variationLayout(ROOMS.desktop, PICTURES.phone);
		expect(upright.six[0].left).toBeLessThan(upright.inHand.left);
		expect(upright.six[5].left).toBeGreaterThan(upright.inHand.left);
	});

	it("keep room for what was in hand before in every window but a narrow one, wide and low ones too", () => {
		for (const picture of Object.values(PICTURES)) {
			for (const width of [748, 928, 1088, 1184, 1328, 1568, 2208]) {
				for (const height of [573, 643, 723, 823, 923, 1023, 1223]) {
					const { inHand, six, earlier, later } = variationLayout({ width, height }, picture);
					const at = `${picture.width} × ${picture.height} in ${width} × ${height}`;
					expect(earlier.length, at).toBeGreaterThan(0);
					expect(later, at).toHaveLength(earlier.length);
					expect(inHand.width / six[0].width, at).toBeGreaterThan(1.45);
					const pictures = [inHand, ...six];

					for (const run of [...earlier, ...later]) {
						const bare = { ...run, height: run.height - CAPTION_HEIGHT };
						expect(
							pictures.some((one) => overlap(bare, one)),
							at,
						).toBe(false);
						expect(run.left, at).toBeGreaterThanOrEqual(0);
						expect(run.left + run.width, at).toBeLessThanOrEqual(width);
					}
				}
			}
		}
	});

	it("leave room beside them on a desktop for what was in hand before, and none on a phone", () => {
		for (const picture of [PICTURES.desktop, PICTURES.ultrawide, PICTURES.phone]) {
			const { six, earlier, later } = variationLayout(ROOMS.desktop, picture);
			expect(earlier).toHaveLength(4);
			expect(later).toHaveLength(4);
			// Clearly not among those to choose from.
			expect(earlier[0].width).toBeLessThan(six[0].width / 2);
			expect(variationLayout(ROOMS.phone, picture).earlier).toHaveLength(0);
		}
	});

	it("are large enough for a finger on a phone", () => {
		for (const picture of [PICTURES.desktop, PICTURES.phone, PICTURES.square]) {
			const [first] = variationLayout(ROOMS.phone, picture).six;
			expect(Math.min(first.width, first.height + CAPTION_HEIGHT)).toBeGreaterThan(56);
		}
	});
});
