import { type TEdge, type TPoint, type TShape } from "#/doc/schema/shape";
import { lerp, type TVec } from "#/lib/math";

import { type TPattern } from "../patternSchema";
import { numberedIds } from "../shared/parts";

import { edgeOf, pointOf } from "./net";
import {
	distance,
	type IPlaces,
	type IRimmed,
	rounded,
	type TPiece,
	type TSettings,
} from "./ridgelineParts";
import { frontLeanOf, slabOf } from "./slab";

/** A rim's points and edges, without what the land in front of it hides. */
export const rimOf = (
	options: TPattern,
	rim: TSettings["rims"][number],
	{ xs, step }: IPlaces,
	{ sides, back, skyline }: IRimmed,
): Pick<TShape, "points" | "edges"> => {
	const { box } = options;
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const out = rim.offset * Math.min(width, height);
	const { corners, middle, half, bow } = slabOf(options, out);
	const [backLeft, backRight, frontRight, frontLeft] = corners;
	const idOf = numberedIds("e");
	const points: TPoint[] = [];
	const edges: TEdge[] = [];
	/** The point at a place, one for all that end there. */
	const at = ([x, y]: TVec) => {
		const known = points.find((one) => Math.hypot(one.x - x, one.y - y) < 0.02);
		const point = known ?? pointOf(idOf(), x, y);

		if (!known) {
			points.push(point);
		}

		return point.id;
	};
	const join = (a: TVec, b: TVec, rest: Partial<TEdge> = {}) => {
		if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.02) {
			edges.push(edgeOf(idOf(), at(a), at(b), rest));
		}
	};
	/** An edge of the slab from side to side, bowed as the lines are, over a stretch of its way. */
	const across = ([a, b]: [TVec, TVec], [from, to]: [number, number]) => {
		const [start, end] = [lerp(a[0], b[0], from), lerp(a[0], b[0], to)];
		const flat = a[1] - bow * ((a[0] - middle) / half) ** 2;
		const yOf = (x: number) => flat + bow * ((x - middle) / half) ** 2;
		const leanOf = (x: number) => (2 * bow * (x - middle)) / half ** 2;
		const third = (end - start) / 3;
		join([start, yOf(start)], [end, yOf(end)], {
			...(bow > 0 && {
				handleA: [rounded(third), rounded(leanOf(start) * third)],
				handleB: [rounded(-third), rounded(-leanOf(end) * third)],
			}),
		});
	};

	if (out > 0) {
		// The back, where no land stands before it.
		const isHiddenAt = (share: number) => {
			const x = lerp(backLeft[0], backRight[0], share);
			const y =
				backLeft[1] - bow * (((backLeft[0] - middle) / half) ** 2 - ((x - middle) / half) ** 2);
			const place = Math.round((x - xs[0]) / step);

			return skyline !== null && place >= 0 && place < xs.length && skyline[place] < y - 0.8;
		};
		const CHECKS = 512;
		let from: number | null = null;

		for (let i = 0; i <= CHECKS; i++) {
			const isHidden = isHiddenAt(i / CHECKS);

			if (!isHidden && from === null) {
				from = i / CHECKS;
			}

			if (from !== null && (isHidden || i === CHECKS)) {
				across([backLeft, backRight], [from, isHidden ? (i - 1) / CHECKS : 1]);
				from = null;
			}
		}

		join(backRight, frontRight);
		join(frontLeft, backLeft);
	} else {
		const placeOf = new Map(back.points.map(({ id, x, y }): [string, TVec] => [id, [x, y]]));

		for (const { a, b, handleA, handleB } of back.edges) {
			join(placeOf.get(a) ?? backLeft, placeOf.get(b) ?? backRight, { handleA, handleB });
		}

		// A scrap of it in sight between two hills would only be a dot.
		for (const chain of chainsOf(straightened(sides))) {
			const long = chain.reduce((sum, run) => sum + distance(...run), 0);

			if (long > options.lineWidth * rim.width * 4) {
				chain.forEach((run) => {
					join(...run);
				});
			}
		}
	}

	across([frontLeft, frontRight], [0, 1]);

	if (rim.drop > 0) {
		// Seen from above, the front's own edges run together a little on their way down.
		const down = rim.drop * height;
		const inward = frontLeanOf(options, down);
		const feet: [TVec, TVec] = [
			[frontLeft[0] + inward, frontLeft[1] + down],
			[frontRight[0] - inward, frontRight[1] + down],
		];
		join(frontLeft, feet[0]);
		join(frontRight, feet[1]);
		across(feet, [0, 1]);
	}

	return { points, edges };
};

/** Pieces in the order they come, those that go on from each other together. */
const chainsOf = (pieces: TPiece[]): TPiece[][] => {
	const chains: TPiece[][] = [];

	for (const piece of pieces) {
		const chain = chains.find((one) => distance(one[one.length - 1][1], piece[0]) < 0.02);

		if (chain) {
			chain.push(piece);
		} else {
			chains.push([piece]);
		}
	}

	return chains;
};

/** Pieces that go on from each other in a straight line made one. */
const straightened = (pieces: TPiece[]): TPiece[] => {
	const made: TPiece[] = [];

	for (const [a, b] of pieces) {
		const i = made.findIndex(([, end]) => distance(end, a) < 0.02);
		const before = made[i];

		if (before) {
			const [start, end] = before;
			const [wayX, wayY] = [b[0] - start[0], b[1] - start[1]];
			const off = Math.abs((end[0] - start[0]) * wayY - (end[1] - start[1]) * wayX);

			if (off / (Math.hypot(wayX, wayY) || 1) < 0.15) {
				made[i] = [start, b];
				continue;
			}
		}

		made.push([a, b]);
	}

	return made;
};

/** All of the land as one shape in the ground's color, to hide what's in the sky behind it. */
export const silhouetteOf = (
	skyline: Float64Array,
	{ xs }: IPlaces,
	floor: number,
	shapeOf: (rest: Partial<TShape>) => TShape,
	color: string,
): TShape => {
	const idOf = numberedIds("s");
	const points = [
		...xs.map((x, i) => pointOf(idOf(), x, Math.min(skyline[i], floor))),
		pointOf(idOf(), xs[xs.length - 1], floor + 1),
		pointOf(idOf(), xs[0], floor + 1),
	];
	const edges = points.map((point, i) =>
		edgeOf(idOf(), point.id, points[(i + 1) % points.length].id),
	);

	return shapeOf({ name: "Ground", points, edges, fill: { kind: "solid", color } });
};
