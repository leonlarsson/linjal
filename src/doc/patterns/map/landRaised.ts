import { type TMap, type TMapLand, type TMapPiece } from "#/doc/patterns/map/mapSchema";
import type { IContourGrid } from "#/doc/patterns/shared/contours";
import type { TVec } from "#/lib/math";
import { clamp, seededRandom, smooth } from "#/lib/math";

import { turnOf } from "../coral/coralGrowth";
import { noiseField } from "../shared/noise";

/**
 * The land under a map.
 * It's pushed up where noise says, and rain cuts it down.
 * Every place sends its water to its lowest neighbor, and is worn by as much as comes past.
 */

export interface IMapWants {
	width: number;
	height: number;
	seed: number;
	land: Exclude<TMapLand, "auto">;
	rain: number;
	roughness: number;
	swirl: number;
	terraces: number;
	mirror: TMap["mirror"];
	past: number;
	pieces: TMapPiece[];
}

/** How far past the map's sides the land goes on, so what happens at its end is never seen. */
export const PAST = 0.14;

export const MOST_COARSE = 6000;

export const MOST_FINE = 46_000;

/** From 0 to 1 as a value goes from one end to the other. */
export const ramp = (value: number, from: number, to: number) =>
	smooth(clamp((value - from) / (to - from), 0, 1));

/** How far the land is pushed up at a place: below 0 it's sea. */
export const upliftOf = ({ width, height, seed, land, roughness, pieces }: IMapWants) => {
	const large = noiseField(seed + 11, 420, roughness * 0.6);
	const small = noiseField(seed + 12, 130, roughness);
	const side = noiseField(seed + 13, 700, 0.1);
	const unit = Math.min(width, height);
	const random = seededRandom(seed * 53 + 9);
	const throws = Array.from({ length: 6 }, random);
	const shaped = (x: number, y: number): number => {
		const hills = (large(x, y) - 0.5) * 2;
		const bumps = (small(x, y) - 0.5) * 2;

		switch (land) {
			case "mountains": {
				const ridge = 1 - Math.min(Math.abs(hills) * 2.4, 1);

				return 0.16 + ridge * ridge * 1.25 + bumps * 0.3;
			}
			case "island": {
				const [u, v] = [x / (width * 0.5), y / (height * 0.5)];
				const far = Math.sqrt(u * u + v * v);

				return 0.92 - far * far * 1.35 + hills * 0.75 + bumps * 0.28;
			}
			case "islands":
				return hills * 1.7 + bumps * 0.45 - 0.12;
			case "coast": {
				const [cos, sin] = turnOf(throws[0]);

				return 0.3 + ((x * cos + y * sin) / unit) * 1.7 + hills * 0.75 + bumps * 0.22;
			}
			case "canyon": {
				const across = Math.abs(side(x, y) - 0.5) * 9;

				return 0.95 - 0.86 * (1 - ramp(across, 0.12, 0.62)) + bumps * 0.14 + hills * 0.12;
			}
			case "volcano": {
				const [dx, dy] = [x - (throws[1] - 0.5) * unit * 0.3, y - (throws[2] - 0.5) * unit * 0.2];
				const far = Math.sqrt(dx * dx + dy * dy) / (unit * 0.52);

				return 0.1 + 1.5 / (1 + far * far * 5) + bumps * 0.16 + hills * 0.1;
			}
			case "plains":
				return 0.24 + hills * 0.16 + bumps * 0.12;
			case "craters":
				return 0.5 + hills * 0.12 + bumps * 0.05;
			default:
				return 0.36 + hills * 0.95 + bumps * 0.34;
		}
	};
	// Never all sea, and never all land where it's of shores: raised or lowered until it's some of both.
	const asked = Array.from({ length: 24 * 16 }, (_, i) =>
		shaped((((i % 24) + 0.5) / 24 - 0.5) * width, ((Math.floor(i / 24) + 0.5) / 16 - 0.5) * height),
	).sort((a, b) => a - b);
	const quantile = (share: number) => asked[Math.floor(share * asked.length)];
	const hasShores = land === "islands" || land === "island" || land === "coast";
	const lifted =
		land === "craters"
			? 0
			: Math.max(0.06 - quantile(0.6), 0) + (hasShores ? Math.min(-0.06 - quantile(0.3), 0) : 0);
	const base = (x: number, y: number) => shaped(x, y) + lifted;
	const hills = pieces.filter(({ kind }) => kind === "hill" || kind === "volcano");

	if (hills.length === 0) {
		return base;
	}

	return (x: number, y: number) => {
		let up = base(x, y);

		for (const piece of hills) {
			const [dx, dy] = [x - (piece.x - 0.5) * width, y - (piece.y - 0.5) * height];
			const reach = (piece.size * unit) / 2;
			const far = (dx * dx + dy * dy) / (reach * reach);

			if (far < 4) {
				const share = 1 - far / 4;
				up += piece.height * 1.5 * share * share * share;
			}
		}

		return up;
	};
};

export const cratersOf = ({ width, height, seed, land, pieces }: IMapWants) => {
	const unit = Math.min(width, height);
	const pits = pieces
		.filter(({ kind }) => kind === "crater")
		.map(({ x, y, size, height: deep }) => ({
			x: (x - 0.5) * width,
			y: (y - 0.5) * height,
			radius: (size * unit) / 2,
			deep: Math.max(Math.abs(deep), 0.05) * 0.55,
		}));

	for (const { x, y, size } of pieces.filter(({ kind }) => kind === "volcano")) {
		pits.push({
			x: (x - 0.5) * width,
			y: (y - 0.5) * height,
			radius: size * unit * 0.1,
			deep: 0.3,
		});
	}

	const random = seededRandom(seed * 71 + 3);
	const [wide, tall] = [width * (1 + PAST), height * (1 + PAST)];

	if (land === "craters") {
		const many = clamp(Math.round((wide * tall) / 7600), 30, 420);

		for (let i = 0; i < many; i++) {
			const [x, y, large] = [random(), random(), random()];
			const radius =
				i < 4
					? 190 - i * 38 + large * 40
					: i < 22
						? 44 + large * 58
						: 6 + large * large * large * 34;
			pits.push({
				x: (x - 0.5) * wide,
				y: (y - 0.5) * tall,
				radius,
				deep: Math.min(0.06 + radius * 0.0021, 0.34),
			});
		}
	} else if (land === "volcano") {
		const throws = Array.from({ length: 6 }, seededRandom(seed * 53 + 9));
		pits.push({
			x: (throws[1] - 0.5) * unit * 0.3,
			y: (throws[2] - 0.5) * unit * 0.2,
			radius: unit * 0.075,
			deep: 0.34,
		});
	}

	return pits;
};

export interface IMapLand {
	/** Heights for contour lines, from below 0 under the sea to 1 on the highest top. */
	grid: IContourGrid;
	heightAt: (x: number, y: number) => number;
	rivers: { spots: TVec[]; flows: number[] }[];
	net: {
		columns: number;
		rows: number;
		step: number;
		heights: Float64Array;
		flows: Float64Array;
		placeOf: (i: number) => TVec;
	};
	tops: { at: TVec; height: number }[];
}
