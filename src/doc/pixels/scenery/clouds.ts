import type { IBlockImage } from "../block";
import { clamp, ditherAt, seededRandom } from "../field";

import { type IArea, isInArea } from "./area";
import { hashAt, layeredNoise, newSheet } from "./sheet";

interface IPuff {
	x: number;
	y: number;
	size: number;
}

/** What fills a drawn area with round heads: each as large as there's room for where it is. */
const puffsIn = (area: IArea, seed: number): IPuff[] => {
	const puffs: IPuff[] = [];
	const step = 9;

	for (let b = Math.floor(area.top / step); b * step < area.top + area.height; b++) {
		for (let a = Math.floor(area.left / step); a * step < area.left + area.width; a++) {
			const x = (a + hashAt(a, b, seed)) * step - area.left;
			const y = (b + hashAt(a, b, seed + 1)) * step - area.top;

			if (!isInArea(area, x, y)) {
				continue;
			}

			let room = 1;

			while (
				room < 40 &&
				[0, 1, 2, 3, 4, 5, 6, 7].every((k) => {
					const angle = (k * Math.PI) / 4;

					return isInArea(area, x + Math.cos(angle) * room, y + Math.sin(angle) * room);
				})
			) {
				room++;
			}

			const size = (room + 3) * (0.5 + hashAt(a, b, seed + 2) * 0.5);
			puffs.push({ x, y, size: Math.max(size, 4) });
		}
	}

	// Small ones over the large, those below over those above.
	return puffs.sort((one, other) => one.y - one.size * 0.6 - (other.y - other.size * 0.6));
};

interface ICloudBank {
	/** Where it was drawn; without it it's a pile with a flat foot. */
	area: IArea | null;
	width: number;
	height: number;
	seed: number;
	scale: number;
	/** How light it is, in shades. */
	shade: number;
}

/** Clouds that pile up from a flat foot, lit from the right and violet below. */
export const cloudBank = ({ area, width, height, seed, scale, shade }: ICloudBank): IBlockImage => {
	// Heads swell a little past what was drawn, except at the foot, which is flat.
	const over = area ? 9 : 0;
	const [across, up] = [
		Math.round((width + over * 2) * scale),
		Math.round((height + over) * scale),
	];
	const sheet = newSheet(across, up);
	const random = seededRandom(seed);
	const pile = () =>
		Array.from({ length: Math.round(9 + width / 9) }, () => {
			const x = random();
			// Highest in the middle, and what's higher is larger.
			const room = Math.max(1 - Math.abs(x - 0.45) * 1.9, 0.06);
			const size = height * (0.12 + room * 0.27 * (0.5 + random() * 0.6));

			return {
				x: size + x * (width - size * 2),
				y: height - size * 0.75 - random() * Math.max(height * room - size * 1.7, 0),
				size,
			};
		}).sort((a, b) => a.y - b.y);
	const [fromX, fromY] = [(area?.left ?? 0) * scale, (area?.top ?? 0) * scale];

	for (const { x, y, size } of area ? puffsIn(area, seed) : pile()) {
		const r = size * scale;

		for (let j = Math.floor(-r * 1.1); j <= r * 1.1; j++) {
			for (let i = Math.floor(-r * 1.1); i <= r * 1.1; i++) {
				const [px, py] = [Math.round((x + over) * scale + i), Math.round((y + over) * scale + j)];
				const puff =
					layeredNoise((px + fromX) / (7 * scale), (py + fromY) / (7 * scale), seed + 5, 3) - 0.5;
				const far = Math.sqrt(i * i + j * j) / r + puff * 0.42;
				const base = up - (2 + hashAt(Math.floor(px / 9), seed) * 2) * scale;

				if (far > 1 || py > base) {
					continue;
				}

				const light = (i * 0.66 - j * 0.72) / r;
				const low = clamp(1 - (up - py) / (up * 0.5), 0, 1);
				sheet.put(
					px,
					py,
					"metal",
					clamp(shade + light * 1.7 - low * 1.7 + puff * 1.2 - (far > 0.9 ? -0.3 : 0), 2.6, 7),
				);
			}
		}
	}

	return sheet.image;
};

interface IMist {
	width: number;
	height: number;
	seed: number;
	scale: number;
	/** How much of what's behind it hides at its thickest, 0 to 1. */
	thick: number;
	shade: number;
}

/** Mist in a valley: dots that thin out upward and at its ends, so what's behind shows through. */
export const mist = ({ width, height, seed, scale, thick, shade }: IMist): IBlockImage => {
	const [across, up] = [Math.round(width * scale), Math.round(height * scale)];
	const sheet = newSheet(across, up);

	for (let y = 0; y < up; y++) {
		for (let x = 0; x < across; x++) {
			const ends = clamp(Math.min(x, across - 1 - x) / (across * 0.16), 0, 1);
			const middle = Math.sin((Math.PI * (y + 0.5)) / up);
			const wisps = layeredNoise(x / (70 * scale), y / (11 * scale), seed, 3);
			const much = ends * middle ** 1.4 * clamp((wisps - 0.24) * 2.1, 0, 1) * thick;

			if (much > ditherAt(x, y)) {
				sheet.put(x, y, "sky", shade + (wisps - 0.5) * 1.2, { isExact: true });
			}
		}
	}

	return sheet.image;
};
