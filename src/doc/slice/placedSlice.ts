import type { IPlacedPiece } from "#/doc/slice/pieceOutlines";
import { add, distance, scale, type TVec } from "#/lib/math";

import { laidPattern } from "./laidPattern";
import { isInOutline, onPicture } from "./pieceOutlines";
import { circleOf, courseOf, crossingsOf, sideOf, stretchOf } from "./sliceCourse";
import { bulgeOf, shapeOfBulge, type TCutShape, type TSlice, type TSliceCut } from "./sliceSchema";

/** How far a piece goes on under the ones drawn over it, in px, so the ground never shows between two. */
const UNDER_NEXT = 2;

export interface IPlacedCut {
	cut: TSliceCut;
	/** Its two ends, in px. */
	ends: [TVec, TVec];
	shape: TCutShape;
	path: TVec[];
}

export interface IPlacedSlice {
	pieces: IPlacedPiece[];
	cuts: IPlacedCut[];
	broken: number;
}

interface IMadeSoFar {
	of: Pick<TSlice, "width" | "height" | "gap" | "cuts">;
	seated: Map<string, TVec[]>;
	outlines: Map<string, TVec[]>;
	rings: Map<string, TVec[]>;
	order: string[];
	cuts: IPlacedCut[];
	broken: number;
}

/** What there was after each cut, by that cut: one more is then all there is to do for the next picture. */
type TMadeBefore = WeakMap<TSliceCut, IMadeSoFar>;

/** How far a picture was made before, by as many of its cuts as are the same ones. */
const madeBefore = ({ width, height, gap, cuts, pieces }: TSlice, before?: TMadeBefore) => {
	for (let count = before ? cuts.length : 0; count > 0; count--) {
		const known = before?.get(cuts[count - 1]);

		if (
			known?.of.width === width &&
			known.of.height === height &&
			known.of.gap === gap &&
			known.order[0] === pieces[0].id &&
			known.of.cuts.length === count &&
			known.of.cuts.every((cut, at) => cut === cuts[at])
		) {
			return known;
		}
	}

	return null;
};

/**
 * Where everything in a picture is.
 * `gapOf` says how wide a cut's gap is, in px, for one that's moving.
 * The picture's own unless given.
 */
export const placedSlice = (
	slice: TSlice,
	gapOf: (cut: TSliceCut) => number = () => slice.gap * Math.min(slice.width, slice.height),
	/** How far an arc's sides may be off it, in px, where it's only tried. */
	off?: number,
	before?: TMadeBefore,
): IPlacedSlice => {
	const { width, height } = slice;
	const whole: TVec[] = [
		[0, 0],
		[width, 0],
		[width, height],
		[0, height],
	];
	const known = madeBefore(slice, before);
	const first: [string, TVec[]][] = [[slice.pieces[0].id, whole]];
	const seated = new Map(known?.seated ?? first);
	const outlines = new Map(known?.outlines ?? first);
	const rings = new Map(known?.rings);
	const order = [...(known?.order ?? [slice.pieces[0].id])];
	const cuts: IPlacedCut[] = [...(known?.cuts ?? [])];
	let broken = known?.broken ?? 0;
	const from = known?.of.cuts.length ?? 0;
	const keepSoFar = (count: number) => {
		const of = { width, height, gap: slice.gap, cuts: slice.cuts.slice(0, count) };
		before?.set(slice.cuts[count - 1], {
			of,
			seated: new Map(seated),
			outlines: new Map(outlines),
			rings: new Map(rings),
			order: [...order],
			cuts: [...cuts],
			broken,
		});
	};
	const inPicture = (outline: TVec[]) =>
		whole.reduce(
			(kept, from, at) => sideOf(kept, courseOf([from, whole[(at + 1) % whole.length]]), 1),
			outline,
		);

	for (const [at, cut] of slice.cuts.slice(from).entries()) {
		const line: [TVec, TVec] = [onPicture(cut.from, slice), onPicture(cut.to, slice)];
		const inset = gapOf(cut) / 2;

		if (cut.shape.kind === "round") {
			const middle = scale(add(...line), 0.5);
			const windowOf = (more: number) =>
				inPicture(circleOf(middle, Math.max(distance(...line) / 2 + more, 1), off));

			for (const { into } of cut.parts) {
				outlines.set(into, windowOf(-inset));
				seated.set(into, windowOf(0));
				rings.set(into, windowOf(inset));
				order.push(into);
			}

			const path = windowOf(0);
			cuts.push({ cut, ends: line, shape: cut.shape, path: [...path, ...path.slice(0, 1)] });
			keepSoFar(from + at + 1);
			continue;
		}

		const course = courseOf(line, bulgeOf(cut.shape), { off });
		const crossed: number[] = [];

		for (const { of, into } of cut.parts) {
			const outline = outlines.get(of) ?? [];
			const crossings = crossingsOf(outline, course);
			crossed.push(...crossings);
			broken += Math.max(crossings.length / 2 - 1, 0);
			outlines.set(of, sideOf(outline, course, -1, inset));
			outlines.set(into, sideOf(outline, course, 1, inset));
			const whereSeated = seated.get(of) ?? [];
			seated.set(of, sideOf(whereSeated, course, -1, -UNDER_NEXT));
			seated.set(into, sideOf(whereSeated, course, 1));
			const ring = rings.get(of);

			if (ring) {
				rings.set(of, sideOf(ring, course, -1));
				rings.set(into, sideOf(ring, course, 1));
			}

			order.splice(order.indexOf(of) + 1, 0, into);
		}

		if (crossed.length > 1) {
			const [first, last] = [Math.min(...crossed), Math.max(...crossed)];
			const { ends, bulge } = stretchOf(course, first, last);
			cuts.push({
				cut,
				ends,
				shape: shapeOfBulge(bulge),
				path: [ends[0], ...course.between(first, last), ends[1]],
			});
		}

		keepSoFar(from + at + 1);
	}

	return {
		pieces: order.flatMap((id) => {
			const piece = slice.pieces.find((one) => one.id === id);
			const under = seated.get(id) ?? [];

			return piece
				? [
						{
							piece,
							seated: under,
							outline: outlines.get(id) ?? [],
							ring: rings.get(id) ?? null,
							laid: laidPattern(piece, under, slice),
						},
					]
				: [];
		}),
		cuts,
		broken,
	};
};

const placedOf = new WeakMap<TSlice, IPlacedSlice>();

const tightOf = new WeakMap<TSlice, IPlacedSlice>();

const restingMade: TMadeBefore = new WeakMap();

const tightMade: TMadeBefore = new WeakMap();

/** Where everything is with no gap, which is what a cut goes by; worked out once for a picture too. */
export const placedTight = (slice: TSlice): IPlacedSlice => {
	const placed = tightOf.get(slice) ?? placedSlice(slice, () => 0, undefined, tightMade);
	tightOf.set(slice, placed);

	return placed;
};

/** The same as it rests, worked out once for a picture however often it's asked. */
export const placedOnce = (slice: TSlice): IPlacedSlice => {
	const placed = placedOf.get(slice) ?? placedSlice(slice, undefined, undefined, restingMade);
	placedOf.set(slice, placed);

	return placed;
};

/**
 * Which pieces of a picture aren't where or what they were in another.
 * Null for all of them, where a window has moved and what was under it shows.
 */
export const changedPieces = (from: IPlacedSlice, to: IPlacedSlice): Set<string> | null => {
	const before = new Map(from.pieces.map((one) => [one.piece.id, one]));
	const changed = to.pieces.filter((one) => {
		const was = before.get(one.piece.id);

		return (
			!was ||
			was.piece !== one.piece ||
			was.outline.length !== one.outline.length ||
			was.outline.some(([x, y], at) => x !== one.outline[at][0] || y !== one.outline[at][1])
		);
	});
	const hasMovedWindow = changed.some(({ ring, piece }) => {
		const was = before.get(piece.id);

		return was && ring && was.outline.length !== 0 && was.piece === piece;
	});

	return hasMovedWindow ? null : new Set(changed.map(({ piece }) => piece.id));
};

/** The piece that's seen at a place in px. */
export const pieceAt = ({ pieces }: IPlacedSlice, at: TVec) =>
	[...pieces].reverse().find(({ outline }) => isInOutline(outline, at))?.piece ?? null;
