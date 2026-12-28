import { useMemo } from "react";

import type { TBox } from "#/doc/patterns/kinds/kindTypes";
import { boxInsideMargin } from "#/doc/patterns/sizes";
import {
	type gridTilesOf,
	type IPatternPicture,
	pictureAcross,
} from "#/editor/patterns/patternLink";

import { cropRoomAround } from "../handles/CropOverlay";

interface ISize {
	width: number;
	height: number;
}

/** The view while a pattern is cropped: the picture, or the tile, whole with room round it. */
export const viewToCrop = (room: ISize, whole: ISize, picked: TBox | undefined) => {
	const box = picked ?? { minX: 0, minY: 0, maxX: whole.width, maxY: whole.height };
	const around = cropRoomAround(room);
	const at = Math.max(
		Math.min(
			(room.width - around * 2) / (box.maxX - box.minX),
			(room.height - around * 2) / (box.maxY - box.minY),
		),
		0.001,
	);

	return {
		zoom: at,
		x: ((whole.width - box.minX - box.maxX) / 2) * at,
		y: ((whole.height - box.minY - box.maxY) / 2) * at,
	};
};

/** What's cropped, as a picture of its own (a tile as large as it is there), and its room inside the margin. */
export const useWhatIsCropped = (
	picture: IPatternPicture,
	tile: ReturnType<typeof gridTilesOf>[number] | undefined,
	size: ISize,
) => {
	const cropRoom = useMemo(() => {
		const { width, height } = size;
		const margin = (tile ?? picture.settings).margin;
		const { box } = boxInsideMargin({ minX: 0, minY: 0, maxX: width, maxY: height }, margin);

		return { box, size: { width: box.maxX - box.minX, height: box.maxY - box.minY } };
	}, [size.width, size.height, picture, tile?.box.minX, tile?.box.minY]);
	const patternToCrop = useMemo(() => {
		if (!tile) {
			return pictureAcross(picture.settings, size);
		}

		const { box: _place, ...settings } = tile;

		return pictureAcross({ ...settings, finishes: [] }, size);
	}, [picture, tile?.box.minX, tile?.box.minY]);

	return { cropRoom, patternToCrop };
};
