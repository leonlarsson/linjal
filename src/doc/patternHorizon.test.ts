import { describe, expect, it } from "vitest";

import { seededRandom, type TVec } from "#/lib/math";

import { faceOf, type IFace, newHorizon } from "./patternHorizon";

const BOX = { minX: 0, minY: 0, maxX: 200, maxY: 120 };

const heightOf = (edge: TVec[], x: number) => {
	const i = edge.findIndex((_, at) => at > 0 && edge[at][0] >= x);
	const [a, b] = [edge[i - 1], edge[i]];

	return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
};

const isAcross = ({ upper }: IFace, x: number) => x > upper[0][0] && x < (upper.at(-1)?.[0] ?? 0);

const isInside = (outline: TVec[], [x, y]: TVec) => {
	let inside = false;
	outline.forEach(([ax, ay], i) => {
		const [bx, by] = outline[(i + 1) % outline.length];

		if (ay > y !== by > y && x < ax + ((y - ay) * (bx - ax)) / (by - ay)) {
			inside = !inside;
		}
	});

	return inside;
};

/** Boxes, points and slants, some of whose sides lie on one another's as a city's do. */
const thrownFace = (random: () => number): IFace => {
	const snap = (value: number) => (random() < 0.6 ? Math.round(value / 10) * 10 : value);
	const x = snap(random() * 220 - 20);
	const y = snap(random() * 130);
	const width = snap(random() * 50) + 6;
	const height = snap(random() * 40) + 5;
	const slant = (random() < 0.5 ? 1 : -1) * width * (random() < 0.7 ? 0.5 : random());

	return faceOf(
		random() < 0.7
			? [
					[x, y],
					[x + width, y + slant],
					[x + width, y + slant + height],
					[x, y + height],
				]
			: [
					[x, y],
					[x + width / 2, y - height],
					[x + width, y],
					[x + width / 2, y + height / 2],
				],
	);
};

describe("the horizon", () => {
	it("tells the upper edge of a face from the lower, whichever way it goes round", () => {
		const corners: TVec[] = [
			[0, 10],
			[10, 5],
			[20, 10],
			[10, 15],
		];
		const face = faceOf(corners);
		expect(face.upper).toEqual([corners[0], corners[1], corners[2]]);
		expect(face.lower).toEqual([corners[0], corners[3], corners[2]]);
		expect(faceOf([...corners].reverse())).toEqual(face);
	});

	it("leaves of each face just what no nearer one hides", () => {
		for (let seed = 1; seed <= 40; seed++) {
			const random = seededRandom(seed);
			const horizon = newHorizon(BOX);
			const faces = Array.from({ length: 60 }, () => thrownFace(random));
			const seen = faces.map((face) => {
				const pieces = horizon.seenOf(face);
				horizon.cover(face);

				return pieces;
			});

			for (let i = 0; i < 400; i++) {
				const at: TVec = [random() * 200, random() * 120];
				const over = faces.map((face) =>
					isAcross(face, at[0]) ? heightOf(face.upper, at[0]) : 999,
				);
				const under = faces.map((face) =>
					isAcross(face, at[0]) ? heightOf(face.lower, at[0]) : -999,
				);
				const ends = faces.flatMap(({ upper }) => [upper[0][0], upper.at(-1)?.[0] ?? 0]);

				if (
					[...over, ...under].some((y) => Math.abs(y - at[1]) < 0.3) ||
					ends.some((x) => Math.abs(x - at[0]) < 0.1)
				) {
					continue;
				}

				const first = over.findIndex((y) => y < at[1]);
				const found = seen.flatMap((pieces, face) =>
					pieces.some((piece) => isInside(piece, at)) ? [face] : [],
				);
				expect(found).toEqual(first >= 0 && under[first] > at[1] ? [first] : []);
				expect(horizon.isSeen(...at)).toBe(first < 0);
			}
		}
	});
});
