import type { TMatrix } from "#/lib/math";

import type { TPath } from "../../geometry/path";

import type { TCover } from "./cover";

export interface IMask {
	shares: Float32Array;
	minX: number;
	minY: number;
	maxX: number;
	maxY: number;
}

const MOST_MASKS = 24;

/** How much of a place a mask lets through. */
export const shareIn = ({ shares, minX, minY, maxX, maxY }: IMask, x: number, y: number) =>
	x < minX || y < minY || x >= maxX || y >= maxY
		? 0
		: shares[(y - minY) * (maxX - minX) + x - minX];

/** Makes masks from paths, and keeps the last ones made. */
export const makeMasks = (
	{ cover, met, coverFill, wipeCover }: TCover,
	width: number,
	height: number,
) => {
	const masks = new Map<TPath, IMask>();

	return (path: TPath, toGrid: TMatrix) => {
		const kept = masks.get(path);

		if (kept) {
			return kept;
		}

		coverFill(path, toGrid, false, false);
		const [minX, minY] = [met.minX, met.minY];
		const [maxX, maxY] = [Math.max(met.maxX, minX), Math.max(Math.min(met.maxY, height), minY)];
		const wide = maxX - minX;
		const shares = new Float32Array(wide * (maxY - minY));

		for (let y = minY; y < maxY; y++) {
			for (let x = minX; x < maxX; x++) {
				shares[(y - minY) * wide + x - minX] = Math.min(cover[y * width + x], 1);
			}
		}

		wipeCover();
		const mask = { shares, minX, minY, maxX, maxY };

		if (masks.size >= MOST_MASKS) {
			masks.delete(masks.keys().next().value as TPath);
		}

		masks.set(path, mask);

		return mask;
	};
};
