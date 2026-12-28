import { frameOfLaid, type ILaidPattern, laidPattern } from "#/doc/slice/laidPattern";
import type { IPlacedPiece } from "#/doc/slice/pieceOutlines";
import { FRAME_SIDE, type TSlice } from "#/doc/slice/sliceSchema";
import { withPiece } from "#/editor/slice/slicePieces";
import { clamp, type TVec } from "#/lib/math";

/** How much larger a pattern may be sized by hand than it's made. */
const LARGEST_SCALE = 8;

export const largestScaleIn = ({ width, height }: TSlice) =>
	(LARGEST_SCALE * Math.min(width, height)) / FRAME_SIDE;

/** The picture with a piece's pattern lying elsewhere, as near to that as still fills the piece. */
export const withLaid = (slice: TSlice, { piece, seated }: IPlacedPiece, laid: ILaidPattern) => {
	const kept = laidPattern({ ...piece, frame: frameOfLaid(laid, piece, slice) }, seated, slice);

	return withPiece(slice, { ...piece, frame: frameOfLaid(kept, piece, slice) });
};

/** The same with it moved, by so many of the picture's px. */
export const withSlid = (slice: TSlice, one: IPlacedPiece, [across, down]: TVec) =>
	withLaid(slice, one, { ...one.laid, x: one.laid.x + across, y: one.laid.y + down });

/** And with it so many times larger, with a place in it staying where it is. */
export const withSized = (
	slice: TSlice,
	one: IPlacedPiece,
	by: number,
	[middleX, middleY]: TVec,
) => {
	const { x, y, scale: now } = one.laid;
	const nowhere = { x: 0.5, y: 0.5, scale: 0.02 };
	const cover = laidPattern({ ...one.piece, frame: nowhere }, one.seated, slice).scale;
	const largest = Math.max(largestScaleIn(slice), cover);
	const times = clamp(now * by, cover, largest) / now;

	return withLaid(slice, one, {
		x: middleX - (middleX - x) * times,
		y: middleY - (middleY - y) * times,
		scale: now * times,
	});
};
