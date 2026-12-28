import type { IBlockImage } from "../block";
import { clamp } from "../field";
import type { TMaterial } from "../ramps";

import { areaUnder, type IArea, isInArea, roughened } from "./area";
import { hashAt, layeredNoise, newSheet } from "./sheet";

/** A road nobody has drawn: from side to side, rising and falling a little. */
export const roadArea = (width: number, height: number, seed: number): IArea => {
	const wave = (x: number) => layeredNoise(x / 70, 0, seed, 2) * height * 0.45;
	const area = areaUnder(width, height, wave);

	for (let x = 0; x < width; x++) {
		for (let y = Math.round(wave(x) + height * 0.55); y < height; y++) {
			area.at[y * width + x] = 0;
		}
	}

	return area;
};

interface IRoad {
	area: IArea;
	seed: number;
	scale: number;
	of: TMaterial;
	shade: number;
	/** What grows at its sides, and how much of that there is, 0 to 1. */
	grass: { of: TMaterial; shade: number };
	verge: number;
}

/** A dirt road: worn pale along its middle, darker by its edges, with pebbles and grass that leans in. */
export const road = ({ area, seed, scale, of, shade, grass, verge }: IRoad): IBlockImage => {
	const { left, top, width, height } = area;
	const [across, up] = [Math.round(width * scale), Math.round(height * scale)];
	const sheet = newSheet(across, up);
	const isRoad = roughened(area, seed + 50, 2.4);
	/** How far it is to an edge, up and down, where a road seen from the side is narrow. */
	const roomAt = (x: number, y: number, way: number) => {
		let room = 0;

		while (room < 12 && isInArea(area, x, y + way * (room + 1))) {
			room++;
		}

		return room;
	};

	for (let j = 0; j < up; j++) {
		for (let i = 0; i < across; i++) {
			const [x, y] = [i / scale, j / scale];

			if (!isRoad(x, y)) {
				continue;
			}

			const [X, Y] = [Math.round(x + left), Math.round(y + top)];
			const [above, below] = [roomAt(x, y, -1), roomAt(x, y, 1)];
			const share = above / Math.max(above + below, 1);
			// Two wheels have worn it deeper, and what lies along it is drawn out along it.
			const rut = Math.min(Math.abs(share - 0.3), Math.abs(share - 0.7)) < 0.1 ? -0.7 : 0;
			const worn = layeredNoise(X / 19, Y / 5, seed + 3, 3) - 0.5;
			const own =
				shade + rut + worn * 2.2 - (above < 2 ? 0.9 : 0) + (share > 0.4 && share < 0.6 ? 0.3 : 0);
			const pebble = hashAt(X, Y, seed + 7);
			sheet.put(i, j, of, own + (pebble > 0.985 ? 1.5 : pebble < 0.02 ? -1.3 : 0));
		}
	}

	// Tufts along both edges, those nearer to us over the road.
	for (let j = 0; j < up; j++) {
		for (let i = 0; i < across; i++) {
			const [x, y] = [i / scale, j / scale];
			const isIn = isInArea(area, x, y);

			if (!isIn || (isInArea(area, x, y - 1) && isInArea(area, x, y + 1))) {
				continue;
			}

			const [X, Y] = [Math.round(x + left), Math.round(y + top)];

			if (hashAt(X, Y, seed + 11) > clamp(verge, 0, 1)) {
				continue;
			}

			const isNear = !isInArea(area, x, y + 1);
			// Where it goes on under another piece of road, no grass grows across it.
			const isEnd =
				roomAt(x, y, isNear ? -1 : 1) > 11 &&
				!isInArea(area, x - 9, y) &&
				!isInArea(area, x + 9, y);

			if (isEnd) {
				continue;
			}

			const tall = Math.round((1 + hashAt(X, Y, seed + 12) * (isNear ? 3.4 : 1.6)) * scale);

			for (let k = 0; k < tall; k++) {
				const lean = Math.round((hashAt(X, Y, seed + 13) - 0.5) * k * 0.8);
				sheet.put(
					i + lean,
					j - k + (isNear ? 1 : 0),
					grass.of,
					grass.shade - 0.6 + (k / tall) * 1.6,
				);
			}
		}
	}

	return sheet.image;
};
