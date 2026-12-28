import { clamp } from "#/lib/math";

import { type IForm, reachOf } from "./engravedForm";

/** Several forms as one, linked or lying together. */
export const joinedForm = (parts: IForm[]): IForm => {
	const all = (of: (part: IForm) => Float64Array) =>
		Float64Array.from(parts.flatMap((part) => [...of(part)]));
	const balls = all((part) => part.balls);

	return {
		balls,
		turn: parts[0].turn,
		reach: reachOf(balls),
		mouth: null,
		shades: all((part) => part.shades),
		edges: () => parts.flatMap((part) => part.edges()),
		cut: (...hatched) => {
			for (const part of parts) {
				part.cut(...hatched);
			}
		},
	};
};

const PARTS = 36;

/** Which balls are near each square of a form's box: those of one square from `starts` on. */
interface INear {
	starts: Int32Array;
	list: Int32Array;
	squareAt: (x: number, y: number) => number;
}

/** Which balls reach a place, or come within `spare` of their size or `about` px of it. */
export const nearIn = (
	balls: Float64Array,
	{ minX, minY, maxX, maxY }: IForm["reach"],
	spare: number,
	about = 0,
): INear => {
	const [wide, tall] = [(maxX - minX) / PARTS || 1, (maxY - minY) / PARTS || 1];
	const partOf = (at: number, size: number) => clamp(Math.floor(at / size), 0, PARTS - 1);
	const starts = new Int32Array(PARTS * PARTS + 1);
	const spans = new Int32Array(balls.length);

	for (let i = 0; i < balls.length; i += 4) {
		const [x, y, r] = [balls[i], balls[i + 1], balls[i + 3] * (1 + spare) + about];
		spans[i] = partOf(x - r - minX, wide);
		spans[i + 1] = partOf(x + r - minX, wide);
		spans[i + 2] = partOf(y - r - minY, tall);
		spans[i + 3] = partOf(y + r - minY, tall);

		for (let row = spans[i + 2]; row <= spans[i + 3]; row++) {
			for (let column = spans[i]; column <= spans[i + 1]; column++) {
				starts[row * PARTS + column + 1]++;
			}
		}
	}

	for (let square = 0; square < PARTS * PARTS; square++) {
		starts[square + 1] += starts[square];
	}

	const list = new Int32Array(starts[PARTS * PARTS]);
	const filled = starts.slice();

	for (let i = 0; i < balls.length; i += 4) {
		for (let row = spans[i + 2]; row <= spans[i + 3]; row++) {
			for (let column = spans[i]; column <= spans[i + 1]; column++) {
				list[filled[row * PARTS + column]++] = i;
			}
		}
	}

	return {
		starts,
		list,
		squareAt: (x, y) => partOf(y - minY, tall) * PARTS + partOf(x - minX, wide),
	};
};
