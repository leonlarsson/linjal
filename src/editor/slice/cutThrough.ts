import { newId } from "#/doc/ids";
import { areaOf } from "#/doc/slice/pieceOutlines";
import { placedTight } from "#/doc/slice/placedSlice";
import { type ICutPlan, withCut } from "#/doc/slice/planningCut";
import { type TSlice, type TSlicePiece } from "#/doc/slice/sliceSchema";

import { withGround } from "./sliceColors";
import { framedIn, nextIn } from "./slicePieces";

/** The picture with a cut through it, and what the seed, or whoever chose it, opens on its other side. */
export const cutThrough = (
	slice: TSlice,
	plan: ICutPlan,
	seed: number,
	{
		idOf = newId,
		next = nextIn(slice, plan.of[0], seed),
	}: {
		idOf?: (at: number) => string;
		next?: Omit<TSlicePiece, "id">;
	} = {},
): TSlice => {
	// Through several pieces it's the same behind each, so the cut opens one place and not several.
	const others = plan.of.map((_, at) => ({ ...next, id: idOf(at) }));
	const cut = withCut(slice, idOf(-1), plan, others);
	const made = new Set(others.map(({ id }) => id));
	const opened = placedTight(cut).pieces.filter(({ piece }) => made.has(piece.id));
	const largest = opened.reduce((one, other) =>
		areaOf(other.outline) > areaOf(one.outline) ? other : one,
	);
	const frame = next.frame ?? framedIn(largest.piece, largest.outline, slice);

	return withGround({
		...cut,
		pieces: cut.pieces.map((piece) => (made.has(piece.id) ? { ...piece, frame } : piece)),
	});
};
