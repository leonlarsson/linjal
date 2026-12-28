import { shapeOfBulge, type TCutShape } from "#/doc/slice/slice";
import { LEAST_BULGE, MOST_BULGE } from "#/doc/slice/sliceCourse";
import { cross, distance, dot, lerpVec, normalize, sub, type TVec } from "#/lib/math";

/** What a hand drew, as a cut: its two places and what it runs along between them. */
export interface IStroke {
	line: [TVec, TVec];
	shape: TCutShape;
}

/** How many places along a stroke say what it is; fewer than it has, so a hand that shakes is even. */
const STEPS = 24;
/** One that bows less than this is meant straight. */
const LEAST_MEANT = Math.max(0.05, LEAST_BULGE);
/** How far round one goes that closes, in radians, */
const ROUND = (215 * Math.PI) / 180;
/** and how unlike a circle it may be, as a share of its radius. */
const MOST_UNROUND = 0.32;

/** Places as far from each other as the next, along a stroke. */
const evenly = (spots: TVec[]): TVec[] => {
	const fars = [0];

	for (let index = 1; index < spots.length; index++) {
		fars.push(fars[index - 1] + distance(spots[index], spots[index - 1]));
	}

	const whole = fars[fars.length - 1];
	let index = 1;

	return Array.from({ length: STEPS + 1 }, (_, step) => {
		const far = (whole * step) / STEPS;

		while (index < spots.length - 1 && fars[index] < far) {
			index++;
		}

		const span = fars[index] - fars[index - 1];
		const share = span > 0 ? (far - fars[index - 1]) / span : 0;

		return lerpVec(spots[index - 1], spots[index], Math.min(Math.max(share, 0), 1));
	});
};

/** The circle nearest to all of some places (Kåsa's fit). */
const circleThrough = (spots: TVec[]): { middle: TVec; radius: number; off: number } | null => {
	const count = spots.length;
	const [mx, my] = [0, 1].map((way) => spots.reduce((sum, at) => sum + at[way], 0) / count);
	const from = spots.map(([x, y]): TVec => [x - mx, y - my]);
	const sum = (of: (at: TVec) => number) => from.reduce((all, at) => all + of(at), 0);
	const [xx, xy, yy] = [sum(([x]) => x * x), sum(([x, y]) => x * y), sum(([, y]) => y * y)];
	const xz = sum(([x, y]) => x * (x * x + y * y)) / 2;
	const yz = sum(([x, y]) => y * (x * x + y * y)) / 2;
	const size = xx * yy - xy * xy;

	if (size < 1e-6) {
		return null;
	}

	const middle: TVec = [mx + (xz * yy - yz * xy) / size, my + (yz * xx - xz * xy) / size];
	const fars = spots.map((at) => distance(at, middle));
	const radius = fars.reduce((all, far) => all + far, 0) / count;
	const off = Math.sqrt(fars.reduce((all, far) => all + (far - radius) ** 2, 0) / count);

	return { middle, radius, off: off / radius };
};

/** How far round a stroke turns in all, in radians: one that goes to and fro comes to nothing. */
const turnOf = (spots: TVec[]) => {
	const ways = spots.slice(1).map((at, index) => sub(at, spots[index]));

	return ways
		.slice(1)
		.reduce(
			(sum, way, index) => sum + Math.atan2(cross(ways[index], way), dot(ways[index], way)),
			0,
		);
};

/**
 * What a stroke is meant as: straight unless it's clearly bent, one clean arc if it is, and a circle
 * once it's gone most of the way round.
 */
export const strokeOf = (spots: TVec[]): IStroke => {
	const line: [TVec, TVec] = [spots[0], spots[spots.length - 1]];
	const straight: IStroke = { line, shape: { kind: "straight" } };

	if (spots.length < 3) {
		return straight;
	}

	const even = evenly(spots);

	if (Math.abs(turnOf(even)) > ROUND) {
		const circle = circleThrough(even);

		if (circle && circle.off < MOST_UNROUND) {
			const {
				middle: [x, y],
				radius,
			} = circle;

			return {
				line: [
					[x - radius, y],
					[x + radius, y],
				],
				shape: { kind: "round" },
			};
		}
	}

	const long = distance(...line);

	if (long < 1) {
		return straight;
	}

	const way = normalize(sub(line[1], line[0]));
	// The bow that's nearest to all of it, as if it were a parabola: near enough at this size.
	const [fit, weight] = even.reduce(
		([sum, weights], at) => {
			const by = sub(at, line[0]);
			const share = Math.min(Math.max(dot(way, by) / long, 0), 1);
			const bow = 4 * share * (1 - share);

			return [sum + (cross(way, by) / long) * bow, weights + bow * bow];
		},
		[0, 0],
	);
	const bulge = weight > 0 ? fit / weight : 0;

	return Math.abs(bulge) < LEAST_MEANT
		? straight
		: { line, shape: shapeOfBulge(Math.min(Math.max(bulge, -MOST_BULGE), MOST_BULGE)) };
};
