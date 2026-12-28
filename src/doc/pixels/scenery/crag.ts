import type { IBlockImage } from "../block";
import { clamp } from "../field";
import type { TMaterial } from "../ramps";

import { areaUnder, type IArea, roughened } from "./area";
import { hashAt, layeredNoise, newSheet } from "./sheet";
import { drawBroadTree, drawFir } from "./trees";

/** A cliff that carries something: broken faces, ledges with grass on them, and trees that found a hold. */

interface ICragShape {
	width: number;
	height: number;
	seed: number;
	/** How wide its top is, as a share of its foot. */
	top: number;
	/** How much lower its top is at the right than at the left. */
	slant: number;
}

/** The outline of one nobody has drawn. */
export const cragArea = ({ width, height, seed, top, slant }: ICragShape) => {
	const middle = width / 2;

	return areaUnder(width, height, (x) => {
		const out = Math.abs(x - middle) - (width * top) / 2;
		const rim = 6 + slant * clamp((x - middle) / (width * top) + 0.5, 0, 1);

		return (
			rim +
			layeredNoise(x / 17, 0, seed, 3) * 7 +
			(out > 0 ? (out / (width * (1 - top) * 0.5)) ** 0.8 * height * 0.8 : 0)
		);
	});
};

interface ICrag {
	area: IArea;
	seed: number;
	scale: number;
	of: TMaterial;
	shade: number;
	grass: TMaterial;
	/** How many trees grow on it, 0 to 1. */
	trees: number;
}

/** A face of the rock is about so wide and tall. */
const FACE = [9, 15] as const;

/** Which face of the rock a place is on, and how near its edge: 0 on it. */
const faceAt = (x: number, y: number, seed: number) => {
	const [i, j] = [Math.floor(x / FACE[0]), Math.floor(y / FACE[1])];
	let [first, second, id] = [99, 99, 0];

	for (let b = j - 1; b <= j + 1; b++) {
		for (let a = i - 1; a <= i + 1; a++) {
			const dx = a + hashAt(a, b, seed) - x / FACE[0];
			const dy = b + hashAt(a, b, seed + 1) - y / FACE[1];
			// Corners rather than curves: rock breaks straight.
			const far = Math.abs(dx) + Math.abs(dy) + Math.max(Math.abs(dx), Math.abs(dy)) * 0.6;

			if (far < first) {
				second = first;
				first = far;
				id = hashAt(a, b, seed + 2);
			} else if (far < second) {
				second = far;
			}
		}
	}

	return { id, edge: second - first };
};

export const crag = (made: ICrag): IBlockImage => {
	const { area, seed, scale, of, shade, grass, trees } = made;
	const { width, height } = area;
	const [across, up] = [Math.round(width * scale), Math.round(height * scale)];
	const sheet = newSheet(across, up);
	const isRock = roughened(area, seed + 50, 5);
	/** Buttresses: how far the rock stands out there. */
	const bulge = (x: number, y: number) =>
		layeredNoise((x + y * 0.22) / 38, y / 120, seed + 20, 3) * 38;
	const ledges: { x: number; y: number; isTop: boolean; id: number }[] = [];

	for (let i = 0; i < across; i++) {
		const x = i / scale + area.left;
		const I = Math.round(x);
		let sinceLedge = 99;
		let start: number | null = null;

		for (let j = 0; j < up; j++) {
			if (!isRock(i / scale, j / scale)) {
				start = null;
				continue;
			}

			const y = j / scale + area.top;
			start ??= y;
			const down = y - start;
			// Ledges lie in tiers that climb and end, as layers in the rock do.
			const level = (y + x * 0.1 + layeredNoise(x / 30, y / 60, seed + 30, 3) * 62) / 31;
			const inTier = level - Math.floor(level);
			const holds = layeredNoise(x / 15, Math.floor(level) * 3.7, seed + 31, 2);
			const isLedge = down < 3.4 || inTier < 0.24 * clamp((holds - 0.46) * 4, 0, 1);

			if (isLedge) {
				const tuft = hashAt(I, Math.round(y), seed + 5) - 0.5;

				if (sinceLedge > 4 && hashAt(I, Math.floor(level), seed + 6) < 0.16) {
					ledges.push({
						x: i / scale,
						y: j / scale + 2,
						isTop: down < 4,
						id: Math.floor(hashAt(I, Math.floor(level), seed + 8) * 99991),
					});
				}

				sinceLedge = 0;
				sheet.put(i, j, grass, 4.9 - (inTier < 0.2 && down > 3.4 ? inTier * 6 : down * 0.3) + tuft);
				continue;
			}

			sinceLedge += 1 / scale;

			// Grass hangs over a ledge's edge here and there.
			if (sinceLedge < 1 + hashAt(I, Math.floor(level), seed + 7) * 3.4) {
				sheet.put(i, j, grass, 2.7 - sinceLedge * 0.3);
				continue;
			}

			const turned = clamp(bulge(x - 2, y) - bulge(x + 2, y), -2.4, 2.4);
			const { id, edge } = faceAt(x + turned, y, seed + 9);
			const isCrack = edge < 0.1;
			const isRim = edge < 0.24 && !isCrack;
			const own =
				shade +
				turned * 0.75 +
				(id - 0.5) * 1.9 -
				(isCrack ? 1.5 : 0) +
				(isRim ? 0.5 : 0) -
				// Darker right below what overhangs it, and at the foot, in the trees' shade.
				clamp(1.4 - (sinceLedge - 2) * 0.22, 0, 1.4) -
				clamp((j / up - 0.55) * 2.2, 0, 1.2);
			sheet.put(i, j, of, Math.max(own, 0.6));
		}
	}

	for (const { x, y, isTop, id: k } of ledges.sort((a, b) => a.y - b.y)) {
		if (hashAt(k, seed, 41) > trees * (0.35 + (y / height) * 0.9) * (isTop ? 0.35 : 1)) {
			continue;
		}

		const size = (8 + hashAt(k, seed, 42) * 9 + (y / height) * 8) * (isTop ? 0.6 : 1);
		const isBroad = hashAt(k, seed, 43) < (isTop ? 0.8 : 0.3);
		(isBroad ? drawBroadTree : drawFir)(sheet, {
			x: x * scale,
			y: y * scale,
			tall: size * scale * (isBroad ? 0.8 : 1),
			salt: k * 13 + seed,
			of: isBroad ? grass : "pine",
			shade: isBroad ? 3.8 : 3.3,
			contrast: 1.5,
		});
	}

	return sheet.image;
};
