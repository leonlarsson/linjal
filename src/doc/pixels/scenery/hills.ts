import type { IBlockImage } from "../block";
import { clamp } from "../field";
import type { TMaterial } from "../ramps";

import { hashAt, layeredNoise, newSheet } from "./sheet";
import { drawBroadTree, drawFir } from "./trees";

/** Hills, with a wood on them or grass. */

interface IHill {
	width: number;
	height: number;
	seed: number;
	scale: number;
	/** Where its top is, as a share of the width, and how much of its height is a hump there. */
	top: number;
	hump: number;
}

/** How high the land is across a hill, in its own pixels. */
const skylineOf =
	({ width, height, seed, top, hump }: IHill, rough: number) =>
	(x: number) => {
		const t = (x / width - top) / 0.24;
		const rise = Math.exp(-t * t) * hump;
		const rolling = layeredNoise(x / (width * 0.3), 0, seed, 2);
		return height * clamp(rise + (1 - hump) * (0.45 + rolling * 0.5), 0.05, 1) * (1 - rough);
	};

interface IWood extends IHill {
	of: TMaterial;
	/** How tall the trees are at its back; those in front are half as tall again. */
	trees: number;
	/** How light it is, and how much of that is lost to the haze. */
	shade: number;
	haze: number;
	/** How many of the trees are broad ones, 0 to 1, and what those are of. */
	broad: number;
	broadOf: TMaterial;
}

export const woodedHill = (hill: IWood): IBlockImage => {
	const { width, height, seed, scale, of, trees, shade, haze, broad, broadOf } = hill;
	const [across, up] = [Math.round(width * scale), Math.round(height * scale)];
	const sheet = newSheet(across, up);
	const room = trees * 1.1;
	const skyline = skylineOf({ ...hill, height: height - room }, 0);
	const contrast = 1.5 * (1 - haze * 0.6);
	// The ground first, dark between the trunks.
	for (let x = 0; x < across; x++) {
		for (let y = up - Math.round(skyline(x / scale) * scale); y < up; y++) {
			sheet.put(x, y, of, shade - 1.4 + haze);
		}
	}
	const step = trees * 0.24;
	let row = 0;
	for (let down = 0; down < height + trees; down += step) {
		const near = clamp(down / height, 0, 1);
		const between = trees * (0.34 + near * 0.12);
		for (let x = -between; x < width + between; x += between) {
			row++;
			const [a, b, c] = [hashAt(row, seed, 1), hashAt(row, seed, 2), hashAt(row, seed, 3)];
			const foot = x + (a - 0.5) * between * 1.5;
			const y = height - skyline(clamp(foot, 0, width)) + down + (b - 0.5) * step * 2;
			// Whole parts of a wood are lighter: where the land turns to the sun.
			const patch = layeredNoise(foot / 70, down / 34, seed + 9, 3) - 0.5;
			const isBroad = c < broad * (1 + patch * 3);
			const tree = {
				x: foot * scale,
				y: y * scale,
				tall: trees * (0.78 + b * 0.5) * (1 + near * 0.5) * scale * (isBroad ? 0.74 : 1),
				salt: row * 31 + seed,
				of: isBroad ? broadOf : of,
				shade: shade + patch * 2.6 + (a - 0.5) * 0.7 + haze * 0.4 + (isBroad ? 0.5 : 0),
				contrast,
			};
			(isBroad ? drawBroadTree : drawFir)(sheet, tree);
		}
	}
	return sheet.image;
};

interface IStand {
	width: number;
	/** How tall the tallest are. */
	tall: number;
	count: number;
	seed: number;
	scale: number;
	of: TMaterial;
	shade: number;
}

/** A few firs in a group, the tall ones in the middle and behind. */
export const standOfFirs = (stand: IStand): IBlockImage => {
	const { width, tall, count, seed, scale, of, shade } = stand;
	const room = tall * 0.28;
	const [across, up] = [Math.round((width + room * 2) * scale), Math.round(tall * 1.04 * scale)];
	const sheet = newSheet(across, up);
	for (let i = 0; i < count; i++) {
		const near = count === 1 ? 1 : i / (count - 1);
		const x = (((i * 0.618 + hashAt(seed, 4)) % 1) * 0.9 + 0.05) * width;
		const middle = 1 - Math.abs(x / width - 0.5) * 2;
		const size = tall * (0.5 + middle * 0.34 + hashAt(i, seed, 6) * 0.16) * (1 - near * 0.24);
		drawFir(sheet, {
			x: (x + room) * scale,
			y: (tall * (0.94 + near * 0.06) + 1) * scale,
			tall: size * scale,
			salt: i * 17 + seed,
			of,
			shade: shade - (1 - near) * 0.7 + (hashAt(i, seed, 7) - 0.5) * 0.5,
			contrast: 1.7,
		});
	}
	return sheet.image;
};

interface IMeadow extends IHill {
	of: TMaterial;
	shade: number;
	hasPath: boolean;
	/** Where the path leaves at the back and at the front, as shares of the width. */
	pathFrom: number;
	pathTo: number;
	/** How many flowers there are, 0 to 1. */
	flowers: number;
}

export const meadow = (hill: IMeadow): IBlockImage => {
	const { width, height, seed, scale, of, shade, hasPath, pathFrom, pathTo, flowers } = hill;
	const [across, up] = [Math.round(width * scale), Math.round(height * scale)];
	const sheet = newSheet(across, up);
	const skyline = skylineOf(hill, 0);
	/** Where the path is at a share of the way to the front, and how wide. */
	const pathAt = (t: number) => {
		const straight = pathFrom + (pathTo - pathFrom) * t ** 1.5;
		const bend = Math.sin(t * Math.PI * 2.1 + 0.3) * 0.075 * (1 - t * 0.35) * (t < 0.02 ? 0 : 1);
		return { middle: (straight + bend) * width, half: 2.2 + t ** 1.5 * 17 };
	};
	for (let i = 0; i < across; i++) {
		const x = i / scale;
		const top = height - skyline(x);
		for (let j = Math.max(Math.round(top * scale), 0); j < up; j++) {
			const y = j / scale;
			const t = clamp((y - top) / (height - top), 0, 1);
			// Seen along the ground, so what's far is flat: long soft waves of light over the grass.
			const far = 1 / (0.16 + t);
			const waves = layeredNoise((x - width / 2) * far * 0.02, far * 1.7, seed + 3, 3) - 0.5;
			const edge = clamp(1 - (y - top) / 3, 0, 1);
			let own = shade + waves * 3 + edge * 1.1 + (0.35 - t) * 0.9;
			const tuft = hashAt(i, Math.floor(j / (1 + Math.round(t * 2))), seed);
			own += tuft > 0.93 - t * 0.05 ? 0.8 : tuft < 0.06 ? -0.8 : 0;
			let made: TMaterial = of;
			if (hasPath) {
				const { middle, half } = pathAt(t);
				const wobble = (layeredNoise(x * 0.2, y * 0.35, seed + 6, 2) - 0.5) * half * 0.5;
				const off = Math.abs(x - middle + wobble) / half;
				if (off < 1) {
					made = "earth";
					const pebble = hashAt(i, j, seed + 4);
					const rut = Math.abs(off - 0.5) < 0.16 ? -0.7 : 0;
					own = 5.6 + waves * 1.2 + rut + (pebble > 0.95 ? 0.9 : pebble < 0.05 ? -1.1 : 0);
				} else if (off < 1.22) {
					own -= 0.9;
				}
			}
			sheet.put(i, j, made, own);
		}
	}
	const blossoms = Math.round((flowers * across * up) / 90);
	const colors: readonly TMaterial[] = ["bloom", "light", "metal", "cloth"];
	for (let k = 0; k < blossoms; k++) {
		const [a, b] = [hashAt(k, seed, 21), Math.sqrt(hashAt(k, seed, 22))];
		const [x, y] = [Math.floor(a * across), Math.floor(b * up)];
		const patch = layeredNoise(a * 9, b * 5, seed + 30, 2);
		if (patch < 0.5 || !sheet.isFilled(x, y - 3) || !sheet.isFilled(x, y)) {
			continue;
		}
		if (hasPath) {
			const top = height - skyline(x / scale);
			const { middle, half } = pathAt(clamp((y / scale - top) / (height - top), 0, 1));
			if (Math.abs(x / scale - middle) < half * 1.4) {
				continue;
			}
		}
		const color =
			colors[Math.floor(layeredNoise(a * 14, b * 7, seed + 31, 1) * 4.4) % 4] ?? "bloom";
		sheet.put(x, y, color, color === "cloth" ? 6 : 6.6, { isExact: true });
		if (b > 0.6) {
			sheet.put(x + 1, y, color, 5.2, { isExact: true });
			sheet.put(x, y + 1, of, 1.8, { isExact: true });
		}
	}
	return sheet.image;
};
