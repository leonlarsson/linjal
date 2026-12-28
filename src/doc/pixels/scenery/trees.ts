import { clamp } from "../field";
import type { TMaterial } from "../ramps";

import { hashAt, type ISheet } from "./sheet";

/** Trees of a wood, each a few strokes: small ones far off, and a hundred of them in a moment. */

interface ITree {
	x: number;
	/** The row its foot stands on. */
	y: number;
	tall: number;
	/** Anything: which one it is. */
	salt: number;
	of: TMaterial;
	/** How light it is by itself. */
	shade: number;
	/** How much lighter its sunny side is than the other. */
	contrast: number;
}

/** From how tall a fir has boughs of its own. */
const NEAR = 32;

/** A fir close by: boughs that hang from its trunk, each with needles below and light along its back. */
const drawNearFir = (sheet: ISheet, { x, y, tall, salt, of, shade, contrast }: ITree) => {
	const wide = tall * (0.23 + hashAt(salt, 1) * 0.05);

	for (let row = 0; row < tall * 0.97; row++) {
		const half = Math.max((1 - row / tall) * tall * 0.018, 0.4);

		for (let i = Math.round(-half); i <= half; i++) {
			sheet.put(Math.round(x + i), Math.round(y - row), "wood", i > 0 ? 2.6 : 1.2);
		}
	}

	const step = Math.max(tall / 34, 1.7);
	let bough = 0;

	for (let up = tall * 0.07; up < tall * 0.98; up += step) {
		const t = up / tall;

		// From the back to the front: the sides first, then those that come towards us.
		for (const way of [-1, 1, -0.72, 0.76, -0.4, 0.42, 0]) {
			bough++;
			const own = hashAt(salt, bough, 3);
			const reach = wide * (1 - t) ** 0.86 * (0.72 + own * 0.42);
			const long = Math.max(reach * Math.abs(way), 1);
			const drop = reach * (0.2 + (1 - Math.abs(way)) * 0.42);
			const side = way < 0 ? -1 : 1;
			const from = y - up + (own - 0.5) * step;
			const light = way * contrast * 0.8 + (own - 0.5) * 0.9;

			for (let i = 0; i <= long; i++) {
				const s = i / long;
				const back = from + drop * (s ** 1.35 - (s > 0.8 ? (s - 0.8) * 0.5 : 0));
				const px = Math.round(x + side * i);
				const hang = (1 - s * 0.72) * reach * 0.16 + 1.2 + hashAt(px, bough, 4) * 2;

				for (let j = 0; j < hang; j++) {
					const needle = hashAt(px + salt, bough * 7 + j, 5) - 0.5;
					const isBack = j < 1;
					sheet.put(
						px,
						Math.round(back + j),
						of,
						shade +
							light +
							(isBack ? contrast * 0.85 : -(j / hang) * contrast) +
							needle * 0.7 +
							s * 0.4,
					);
				}
			}
		}
	}

	sheet.put(Math.round(x), Math.round(y - tall), of, shade + contrast * 0.5);
};

/** A fir further off: tiers that hang over each other, light where the sun comes from the right. */
export const drawFir = (sheet: ISheet, tree: ITree) => {
	if (tree.tall >= NEAR) {
		drawNearFir(sheet, tree);

		return;
	}

	const { x, y, tall, salt, of, shade, contrast } = tree;
	const wide = tall * (0.2 + hashAt(salt, 1) * 0.07);
	const tier = Math.max(tall / (tall < 14 ? 3.2 : 6.5), 3);
	const crown = Math.round(tall * 0.94);

	for (let row = 0; row < tall; row++) {
		const at = Math.round(y - tall + row);

		if (row >= crown) {
			// In the haze a trunk is as pale as the rest.
			sheet.put(Math.round(x), at, shade > 3.4 ? of : "wood", Math.max(shade - 2, 1.2));
			continue;
		}

		const t = row / crown;
		// Within a tier it widens to its hem, and the next starts further in.
		const hem = (row % tier) / tier;
		const half = Math.max(wide * (t * 0.86 + 0.02) * (0.62 + hem * 0.5), row < 2 ? 0 : 0.7);
		const [left, right] = [Math.round(x - half), Math.round(x + half)];

		for (let i = left; i <= right; i++) {
			const side = half > 0.8 ? (i - x) / half : 0;
			const needle = hashAt(i + salt, at, 5) - 0.5;

			if (Math.abs(side) > 0.82 && needle > 0.22) {
				continue;
			}

			const own = shade + side * contrast + (0.45 - hem) * contrast * 0.75 + needle * 0.8;
			sheet.put(i, at, of, own);
		}
	}
};

/** A broad tree: a few round tufts, light on their upper right. */
export const drawBroadTree = (sheet: ISheet, { x, y, tall, salt, of, shade, contrast }: ITree) => {
	const trunk = Math.max(Math.round(tall * 0.24), 1);

	for (let row = 0; row < trunk; row++) {
		sheet.put(Math.round(x), Math.round(y - row), "wood", 1.4, { isExact: true });
	}

	const wide = tall * 0.44;
	const tufts = tall < 12 ? 3 : 9;

	for (let k = 0; k < tufts; k++) {
		const angle = k * 2.4 + hashAt(salt, k) * 1.2;
		const out = Math.sqrt((k + 0.3) / tufts) * 0.62;
		const middleX = x + Math.cos(angle) * wide * out;
		const middleY = y - tall * 0.6 + Math.sin(angle) * tall * 0.32 * out;
		const size = tall * (0.17 + hashAt(salt, k, 2) * 0.08);

		for (let j = Math.floor(-size); j <= size; j++) {
			for (let i = Math.floor(-size); i <= size; i++) {
				const far = (i * i + j * j) / (size * size);
				const leaf = hashAt(Math.round(middleX + i), Math.round(middleY + j), 8) - 0.5;

				if (far + leaf * 0.36 > 1) {
					continue;
				}

				const over = (middleY + j - (y - tall * 0.6)) / tall;
				const light = clamp((i * 0.75 - j * 0.85) / size, -1, 1);
				sheet.put(
					Math.round(middleX + i),
					Math.round(middleY + j),
					of,
					shade + light * contrast - over * contrast * 1.4 + leaf * 0.7,
				);
			}
		}
	}
};
