import { clamp, type TVec } from "#/lib/math";

import { boxOf, shareOf, type TSliceSize } from "./pieceOutlines";
import { FRAME_SIDE, type TSliceFrame, type TSlicePiece } from "./sliceSchema";

/** Where a piece's pattern has its corner on the picture, in px, and how many of them one of its own is. */
export interface ILaidPattern {
	x: number;
	y: number;
	scale: number;
}

/** How a piece's pattern lies behind it. */
export const laidPattern = (
	{ frame, patternSize }: Pick<TSlicePiece, "frame" | "patternSize">,
	outline: TVec[],
	{ width, height }: TSliceSize,
): ILaidPattern => {
	const { left, top, right, foot } =
		frame && outline.length > 2 ? boxOf(outline) : { left: 0, top: 0, right: width, foot: height };
	const [middleX, middleY] = frame ? [frame.x * width, frame.y * height] : [width / 2, height / 2];
	const scale = Math.max(
		frame ? (frame.scale * Math.min(width, height)) / FRAME_SIDE : 0,
		(right - left) / patternSize.width,
		(foot - top) / patternSize.height,
	);
	const [wide, high] = [patternSize.width * scale, patternSize.height * scale];

	return {
		x: clamp(middleX - wide / 2, right - wide, left),
		y: clamp(middleY - high / 2, foot - high, top),
		scale,
	};
};

/** The frame a pattern has that lies like this. */
export const frameOfLaid = (
	{ x, y, scale }: ILaidPattern,
	{ patternSize }: Pick<TSlicePiece, "patternSize">,
	{ width, height }: TSliceSize,
): TSliceFrame => ({
	x: shareOf(x + (patternSize.width * scale) / 2, width),
	y: shareOf(y + (patternSize.height * scale) / 2, height),
	scale: shareOf(scale * FRAME_SIDE, Math.min(width, height)),
});
