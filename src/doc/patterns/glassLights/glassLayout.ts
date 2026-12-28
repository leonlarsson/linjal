import type { z } from "zod";

import {
	GLASS_SHAPES,
	GlassLightSchema,
	type GlassLightsSchema,
	MOST_GLASS_PIECES,
} from "#/doc/patterns/glassLights/glassLightSchema";
import { clamp, seededRandom, TAU, type TVec } from "#/lib/math";

import type { TPatternOptions } from "../shared/parts";

/** Which pieces of glass Glass lights has: those the seed lays out for each style, and a random look. */

export type TGlassLight = z.output<typeof GlassLightSchema>;

export const newGlassLight = (id: string, size = 0.4): TGlassLight =>
	GlassLightSchema.parse({ id, size });

type TPlaced = Pick<TGlassLight, "x" | "y" | "size"> & Partial<TGlassLight>;

const rounded = (n: number) => Math.round(n * 1000) / 1000 + 0;

/** The pieces of a pattern: its own, or those the seed deals for its style. */
export const glassLightsIn = ({
	glassLights,
	variant,
	count,
	seed,
	box,
}: Omit<TPatternOptions, "box"> & Partial<Pick<TPatternOptions, "box">>): TGlassLight[] => {
	if (!glassLights.dealsPieces) {
		return glassLights.pieces;
	}

	const [wide, tall] = box ? [box.maxX - box.minX, box.maxY - box.minY] : [16, 9];
	const shorter = Math.min(wide, tall);
	/** A place in shorter sides from the picture's middle, as shares of the picture. */
	const placed = ([x, y]: TVec, size: number, rest: Partial<TGlassLight> = {}): TPlaced => ({
		x: rounded(0.5 + (x * shorter) / wide),
		y: rounded(0.5 + (y * shorter) / tall),
		size: rounded(size),
		...rest,
	});
	const [halfWide, halfTall] = [wide / shorter / 2, tall / shorter / 2];
	const most = Math.min(count, MOST_GLASS_PIECES);
	// Each has numbers of its own, so that one more moves none of the others.
	const thrown = Array.from({ length: MOST_GLASS_PIECES }, (_, i) => {
		const random = seededRandom(seed * 7919 + i * 131 + 5);

		return Array.from({ length: 24 }, random);
	});
	const side = thrown[0][0] < 0.5 ? -1 : 1;
	/** Pieces strewn where they touch none before them, each smaller than the last. */
	const strewn = (first: TPlaced[], sizeOf: (i: number, roll: number) => number) => {
		const all = [...first];

		for (let i = first.length; i < most; i++) {
			const rolls = thrown[i];
			const size = sizeOf(i, rolls[0]);
			let best: TVec = [0, 0];
			let room = Number.NEGATIVE_INFINITY;

			for (let k = 0; k < 10; k++) {
				const at: TVec = [
					(rolls[2 * k + 1] * 2 - 1) * halfWide * 0.94,
					(rolls[2 * k + 2] * 2 - 1) * halfTall * 0.94,
				];
				const free = Math.min(
					0.12,
					...all.map((one) => {
						const x = ((one.x - 0.5) * wide) / shorter;
						const y = ((one.y - 0.5) * tall) / shorter;

						return Math.hypot(at[0] - x, at[1] - y) - (one.size + size) / 2;
					}),
				);

				if (free > room) {
					[best, room] = [at, free];
				}
			}

			all.push(placed(best, size));
		}

		return all;
	};
	const small = (i: number, roll: number) => 0.05 + 0.24 * roll ** 1.6 * 0.94 ** i;
	const laid = (): TPlaced[] => {
		switch (variant) {
			// One far larger than the picture, of which only the side shows, and small ones by it.
			case "horizon": {
				const size = 2.1 + thrown[0][1] * 0.7;
				const lean = (thrown[0][2] - 0.5) * 0.7;

				return strewn(
					[
						placed([side * (halfWide + size * 0.24), lean], size, {
							rim: 1.5,
							angle: side > 0 ? 180 : 0,
							strength: 0.9,
						}),
					],
					small,
				);
			}
			// One that glows through and through, and its moons.
			case "planet":
				return strewn(
					[
						placed([side * halfWide * 0.28, (thrown[0][1] - 0.5) * 0.16], 0.74, {
							film: 0.62,
							rim: 0.8,
						}),
					],
					(i, roll) => 0.05 + 0.16 * roll ** 2 * 0.94 ** i,
				);
			// Each inside the last, their rims together at one side.
			case "nested": {
				let [size, x, y] = [0.92, 0, 0];

				return Array.from({ length: most }, (_, i) => {
					const one = placed([x, y], size, { angle: rounded(i * 24), rim: 0.8 });
					const next = size * (0.66 + thrown[i][1] * 0.18);
					const way = thrown[0][2] * TAU + i * 0.35;
					const step = ((size - next) / 2) * 0.86;
					[x, y, size] = [x + Math.cos(way) * step, y + Math.sin(way) * step, next];

					return one;
				});
			}
			// Pressed together, each against the ones before it.
			case "froth": {
				const all: { at: TVec; size: number }[] = [];

				for (let i = 0; i < most; i++) {
					const rolls = thrown[i];
					const size = i === 0 ? 0.42 : 0.12 + 0.26 * rolls[0] ** 1.3;

					if (i === 0) {
						all.push({ at: [(rolls[1] - 0.5) * 0.3, (rolls[2] - 0.5) * 0.2], size });
						continue;
					}

					let best: TVec = [0, 0];
					let closest = Number.POSITIVE_INFINITY;

					// Against each before it, all the way round: the one nearest the middle that fits.
					for (const by of all) {
						for (let k = 0; k < 24; k++) {
							const way = ((k + rolls[3]) / 24) * TAU;
							const away = (by.size + size) * 0.485;
							const at: TVec = [by.at[0] + Math.cos(way) * away, by.at[1] + Math.sin(way) * away];
							const fits = all.every(
								(one) =>
									Math.hypot(at[0] - one.at[0], at[1] - one.at[1]) > (one.size + size) * 0.48,
							);
							const far = Math.hypot(at[0] / Math.max(halfWide, 0.5), at[1] / halfTall);

							if (fits && far < closest) {
								[best, closest] = [at, far];
							}
						}
					}

					all.push({ at: best, size });
				}

				return all.map(({ at, size }) => placed(at, size));
			}
			// One after another along a bow, growing on the way.
			case "string": {
				const spread = halfWide * 0.86;
				const rise = (0.12 + thrown[0][1] * 0.2) * side;

				return Array.from({ length: most }, (_, i) => {
					const t = most === 1 ? 0.5 : i / (most - 1);
					const grown = (0.18 + 0.82 * t) * Math.min(0.62, (2.6 * spread) / most);
					const x = spread * (2 * t ** 0.8 - 1) * 0.92;

					return placed([x, rise * Math.cos(t * Math.PI * 1.15) * 1.3], grown, {
						angle: rounded(i * 14),
					});
				});
			}
			default:
				return strewn(
					[
						placed(
							[side * halfWide * 0.3, (thrown[0][1] - 0.5) * 0.24],
							0.62 + thrown[0][2] * 0.18,
						),
					],
					(i, roll) => (i === 1 ? 0.24 + roll * 0.14 : small(i, roll)),
				);
		}
	};

	return laid().map((one, i) =>
		GlassLightSchema.parse({
			colorShift: i === 0 ? 0 : rounded(thrown[i][21]),
			angle: i === 0 ? 0 : Math.round((thrown[i][22] - 0.5) * 80),
			// Leaning a little each, but for those that lie in one another.
			turn: i === 0 || variant === "nested" ? 0 : Math.round((thrown[i][22] - 0.5) * 80),
			pace: thrown[i][23] < 0.25 && i > 0 ? -1 : 1,
			...one,
			id: `b${i + 1}`,
		}),
	);
};

type TLook = z.output<typeof GlassLightsSchema>;

/** A random look: as often bubbles as anything else, and at most one thing bent out of shape. */
export const glassLightsLook = <T extends Omit<TPatternOptions, "box">>(
	thrown: T,
	sets: { colors: string[] }[],
	random: () => number,
): T => {
	const [style, isOwn, dealt, many, warp, much, lit, split, leans, which] = Array.from(
		{ length: 10 },
		random,
	);
	const variants = ["loose", "loose", "horizon", "horizon", "planet", "nested", "froth", "string"];
	const variant = variants[Math.floor(style * variants.length)];
	const warps: Partial<TLook>[] = [
		{ squash: (much - 0.5) * 0.9 },
		{ angularity: 1, cornerCount: 3 },
		{ angularity: 0.45 + much * 0.55, cornerCount: 3 + Math.floor(split * 4) },
		{ wobbleDepth: 0.03 + much * 0.12, wobbleCount: 3 + Math.floor(split * 7) },
		{ swirl: 90 + much * 270 },
		{ trailCount: 3 + Math.floor(much * 4), trailStep: 0.12 + split * 0.3 },
	];
	const shapes = [...GLASS_SHAPES.slice(1), "mixed" as const];
	const shape =
		which < 0.45 ? "bubble" : shapes[Math.floor(((which - 0.45) / 0.55) * shapes.length)];
	// A shape is enough by itself: bent as well, it can't be told what it is.
	const bends = shape === "bubble" ? 0.36 : 0;
	const [least, more] = {
		froth: [7, 9],
		nested: [3, 4],
		string: [5, 6],
		horizon: [3, 3],
		planet: [3, 4],
	}[variant] ?? [3, 5];

	return {
		...thrown,
		variant,
		count: least + Math.floor(many * (more + 1)),
		angle: Math.round(leans * 72) * 5,
		colors: isOwn < 0.97 ? sets[Math.floor(dealt * sets.length)].colors : thrown.colors,
		glassLights: {
			...thrown.glassLights,
			litShare: rounded(clamp(0.25 + lit * 0.45, 0, 1)),
			split: rounded(0.2 + split * 0.4),
			shape,
			...(warp < bends ? warps[Math.floor((warp / bends) * warps.length)] : {}),
		},
	};
};
