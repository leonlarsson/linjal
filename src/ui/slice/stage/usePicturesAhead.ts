import { useEffect, useMemo } from "react";

import { areaOf } from "#/doc/slice/pieceOutlines";
import type { IPlacedSlice } from "#/doc/slice/placedSlice";
import { FRAME_SIDE, PIECES_OFFERED, type TSlice } from "#/doc/slice/sliceSchema";
import { nextIn } from "#/editor/slice/slicePieces";
import type { ISliceWorld } from "#/editor/slice/sliceWorlds";
import { wantPictures } from "#/render/slice/sliceDraw";

/** An id for what comes on the other side of a cut that's only being drawn. */
const LATER_ID = "later";

interface IPicturesAhead {
	slice: TSlice;
	placed: IPlacedSlice;
	/** What the next cut opens is thrown by this, and what the one after that opens by the other. */
	seed: number;
	seedAfter: number;
	chosen: ISliceWorld | null;
	/** The piece the pointer is over. */
	pieceUnder: string | null;
	/** How many pixels a px of the picture is shown with. */
	shownScale: number;
	ask: () => void;
}

/**
 * Has the pieces' pictures made, and what a cut would open before there's a hand on the picture.
 * Gives what a cut through each piece would open.
 */
export const usePicturesAhead = ({
	slice,
	placed,
	seed,
	seedAfter,
	chosen,
	pieceUnder,
	shownScale,
	ask,
}: IPicturesAhead) => {
	const isFull = slice.pieces.length >= PIECES_OFFERED;
	const short = Math.min(slice.width, slice.height);
	const nexts = useMemo(
		() => new Map(slice.pieces.map(({ id }) => [id, nextIn(slice, id, seed, chosen)])),
		[slice, seed, chosen],
	);
	/** The largest first, as a phone may not have room for a picture of each. */
	const bySize = useMemo(
		() =>
			placed.pieces
				.map((one) => ({ ...one, area: areaOf(one.outline) }))
				.sort((one, other) => other.area - one.area),
		[placed],
	);
	const likeliest = nexts.has(pieceUnder ?? "") ? (pieceUnder as string) : bySize[0].piece.id;
	useEffect(() => {
		ask();
		wantPictures(
			"shown",
			bySize
				.filter(({ outline }) => outline.length > 2)
				.map(({ piece, laid }) => ({ piece, scale: laid.scale * shownScale })),
		);
		const next = isFull ? undefined : nexts.get(likeliest);

		if (!next) {
			wantPictures("next", []);
			wantPictures("later", []);

			return;
		}

		const others = bySize.flatMap(({ piece: { id } }) => {
			const other = id === likeliest ? undefined : nexts.get(id);

			return other ? [{ piece: other }] : [];
		});
		wantPictures("next", [{ piece: next, scale: (shownScale * short) / FRAME_SIDE }, ...others]);
		const after = { ...slice, pieces: [...slice.pieces, { ...next, id: LATER_ID }] };
		wantPictures(
			"later",
			[likeliest, LATER_ID].map((id) => ({ piece: nextIn(after, id, seedAfter) })),
		);
	}, [slice, bySize, nexts, likeliest, seedAfter, shownScale, short, isFull]);

	return nexts;
};
