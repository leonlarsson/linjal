import { docMoves } from "#/doc/animation/pose";
import { buildDisplayList } from "#/doc/display/buildDisplayList";
import type { TDoc } from "#/doc/schema";

import { renderToCanvas } from "../canvas/drawCanvas";

/** How many moments of a loop that starts empty are looked at, and how large, on the longest side in px. */
const MOMENTS = 12;
const LOOKED_AT = 96;

/** How different a place has to be from the bare background, of 255, for something to be there. */
const LEAST_SEEN = 16;

/** The longest the first look may take, in ms, for more to follow: the page waits for them. */
const LONGEST_LOOK = 120;

/** As full as the fullest moment, or near enough: something always goes in and out a little. */
const NEARLY_FULL = 0.85;

/** The most of a place's three colors that two pictures are apart there. */
const apartAt = (a: Uint8ClampedArray, b: Uint8ClampedArray, i: number) =>
	Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2]));

const placesOf = (picture: Uint8ClampedArray, isCounted: (i: number) => boolean) => {
	let count = 0;

	for (let i = 0; i < picture.length; i += 4) {
		count += isCounted(i) ? 1 : 0;
	}

	return count;
};

/**
 * Where to hold a document that's opened to be looked at until someone plays it: its start, unless
 * there's far less to see then than later, as with a drawing that comes in from nothing. Then it's
 * where it's whole and at rest: of its full moments, the one that changes least to the next.
 */
export const openingTimeOf = (doc: TDoc): number => {
	if (!docMoves(doc)) {
		return 0;
	}

	const { duration } = doc.animation;
	const scale = Math.min(LOOKED_AT / Math.max(doc.width, doc.height), 1);
	const pictureOf = (of: TDoc, time: number) => {
		const canvas = renderToCanvas(buildDisplayList(of, time), scale);

		return canvas.getContext("2d")?.getImageData(0, 0, canvas.width, canvas.height).data;
	};
	const bare = { ...doc, shapes: [], groups: [] };
	const lookedAt = (share: number) => {
		const time = share * duration;
		const [picture, ground] = [pictureOf(doc, time), pictureOf(bare, time)];

		return picture && ground
			? [
					{
						time,
						picture,
						seen: placesOf(picture, (i) => apartAt(picture, ground, i) > LEAST_SEEN),
					},
				]
			: [];
	};
	const enoughOf = (moments: { seen: number }[]) =>
		Math.max(...moments.map(({ seen }) => seen), 0) * NEARLY_FULL;
	// Most have as much to see at their start as at any time, which a few moments tell. One that
	// takes long to draw isn't looked at further: it opens at its start, but it opens at once.
	const began = performance.now();
	const [start] = lookedAt(0);

	if (!start || performance.now() - began > LONGEST_LOOK) {
		return 0;
	}

	if (start.seen >= enoughOf([1 / 4, 1 / 2, 3 / 4].flatMap(lookedAt))) {
		return 0;
	}

	const moments = Array.from({ length: MOMENTS }, (_, at) => at / MOMENTS).flatMap(lookedAt);
	const enough = enoughOf(moments);
	const full = moments.flatMap(({ time, picture, seen }, at) => {
		const next = moments[(at + 1) % moments.length].picture;

		return seen < enough
			? []
			: [{ time, change: placesOf(picture, (i) => apartAt(picture, next, i) > LEAST_SEEN) }];
	});

	return full.reduce((calmest, one) => (one.change < calmest.change ? one : calmest)).time;
};
