import { asShares, onPicture, type TSliceSize } from "#/doc/slice/pieceOutlines";
import { leastOf } from "#/doc/slice/planningCut";
import { courseOf, MOST_BULGE } from "#/doc/slice/sliceCourse";
import {
	FRAME_SIDE,
	shapeOfBulge,
	type TCutShape,
	type TSlice,
	type TSliceCut,
} from "#/doc/slice/sliceSchema";
import { add, clamp, cross, distance, dot, lerpVec, scale, sub, type TVec } from "#/lib/math";

import { framedAll } from "./slicesComposed";

/** The shorter side of every picture made here, in px. */
export const LOOK_SIDE = FRAME_SIDE;

/**
 * A cut in a picture of another shape.
 * `by` is how much of either is kept.
 */
const cutInSize = (
	cut: TSliceCut,
	before: TSliceSize,
	size: TSliceSize,
	by = 1,
	aside: TVec = [0, 0],
	/** For an arc that can't bow as far, how much of that it's moved instead, so its top stays put. */
	along = 0,
): TSliceCut => {
	const [from, to] = [onPicture(cut.from, before), onPicture(cut.to, before)];
	const middle = onPicture(lerpVec(cut.from, cut.to, 0.5), size);

	if (cut.shape.kind === "straight") {
		return cut;
	}

	if (cut.shape.kind === "bent") {
		const top = courseOf([from, to], cut.shape.bulge).at(distance(from, to) / 2);
		const [start, end] = [onPicture(cut.from, size), onPicture(cut.to, size)];
		const way = sub(end, start);
		const high = cross(way, sub(onPicture(asShares(top, before), size), start)) / dot(way, way);
		const kept = clamp(high * by, -MOST_BULGE, MOST_BULGE);
		const shift = scale([-way[1], way[0]], (high - kept) * along);

		return {
			...cut,
			from: asShares(add(start, shift), size),
			to: asShares(add(end, shift), size),
			shape: shapeOfBulge(kept),
		};
	}

	const short = Math.min(size.width, size.height);
	const radius = ((distance(from, to) / 2) * short * by) / Math.min(before.width, before.height);
	const [x, y] = add(middle, scale(aside, short));
	const [atX, atY] = [
		clamp(x, radius, size.width - radius),
		clamp(y, radius, size.height - radius),
	];

	return {
		...cut,
		from: asShares([atX - radius, atY], size),
		to: asShares([atX + radius, atY], size),
	};
};

const MOVED_ARCS = [0, 1, 0.5];

/** How much of the arcs' bow and of the windows' size is kept in another shape, where all of it loses a piece. */
const BOWS = [1, 0.75, 0.5, 0.25, 0];

const WINDOWS = [1, 0.8, 0.6, 0.45];

/** Where else a window goes if that isn't enough, as shares of the picture's shorter side. */
const ASIDE: TVec[] = [0.08, 0.16, 0.26].flatMap((far) =>
	Array.from({ length: 8 }, (_, at): TVec => {
		const angle = (at * Math.PI) / 4;

		return [Math.cos(angle) * far, Math.sin(angle) * far];
	}),
);

const ENOUGH_IN_SIZE = 0.5;

/** Less than this of one and it's as good as gone. */
const GONE = 0.05;

const cutsInSize = (slice: TSlice, size: TSliceSize): TSliceCut[] => {
	const enough = Math.min(ENOUGH_IN_SIZE, leastOf(slice));
	const has = (kind: TCutShape["kind"]) => slice.cuts.some(({ shape }) => shape.kind === kind);
	const windows = has("round") ? WINDOWS : [1];
	const ways = (has("bent") ? BOWS : [1]).flatMap((bow) =>
		(has("bent") ? MOVED_ARCS : [0]).flatMap((along) =>
			windows.map((wide) => ({ bow, along, wide, aside: [0, 0] as TVec })),
		),
	);
	const others = has("round")
		? [0.8, 0.45].flatMap((wide) => ASIDE.map((aside) => ({ bow: 1, along: 1, wide, aside })))
		: [];
	let best = { least: -1, cuts: slice.cuts };

	for (const [at, { bow, along, wide, aside }] of [...ways, ...others].entries()) {
		if (at >= ways.length && best.least > GONE) {
			break;
		}

		const cuts = slice.cuts.map((cut) =>
			cutInSize(cut, slice, size, cut.shape.kind === "round" ? wide : bow, aside, along),
		);
		const least = leastOf({ ...slice, ...size, cuts });

		if (least > best.least) {
			best = { least, cuts };
		}

		if (least >= enough) {
			break;
		}
	}

	return best.cuts;
};

/** Each pattern as it lies by itself for the outline it has now, but for those moved by hand. */
export const inSize = (slice: TSlice, { width, height }: TSliceSize): TSlice => {
	const own = framedAll(slice);
	const sized = {
		...slice,
		width,
		height,
		cuts: cutsInSize(slice, { width, height }),
	};
	const framed = framedAll(sized);

	return {
		...sized,
		pieces: slice.pieces.map((piece, at) =>
			JSON.stringify(piece.frame) === JSON.stringify(own.pieces[at].frame)
				? framed.pieces[at]
				: piece,
		),
	};
};

/** How much longer than wide a picture is made at the most, or wider than long. */
const MOST_LONG = 3;

/** The size of a picture that fills a room of this shape. */
export const sizeFor = (width: number, height: number): TSliceSize => {
	const ratio = clamp(width / Math.max(height, 1), 1 / MOST_LONG, MOST_LONG);

	return ratio >= 1
		? { width: Math.round(LOOK_SIDE * ratio), height: LOOK_SIDE }
		: { width: LOOK_SIDE, height: Math.round(LOOK_SIDE / ratio) };
};
