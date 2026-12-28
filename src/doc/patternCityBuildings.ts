import { clamp, lerp } from "#/lib/math";

import type { IPlot, TCityPlace } from "./patternCityPlan";

/**
 * What stands in an Isometric city: buildings, as boxes, roofs, drums and domes standing on one
 * another, and trees. Measured in plots each way and in heights, knowing nothing of px or colors;
 * `patternCity.ts` draws them. What stands beside what is given from the front to the back.
 */

export type TRoof =
	/** Flat, with a rim round it. */
	| "flat"
	/** A ridge along `i` or along `j`, sloping down to either side. */
	| "ridgeI"
	| "ridgeJ"
	/** Up to one point from all four sides. */
	| "point"
	/** A row of ridges, as on a factory. */
	| "saw";

/** What a building's walls have for windows. */
export type TWindows = "none" | "grid" | "bands" | "strips" | "few";

export interface IVolume extends IPlot {
	kind: "box" | "drum" | "dome" | "cone";
	z0: number;
	z1: number;
	roof: TRoof;
	/** How much higher than its walls its roof goes. */
	pitch: number;
	/** Its shade, from the lowest buildings' at 0 to the tallest's at 1, and its roof's. */
	shade: number;
	roofShade: number;
	/** Whether it's in the parks' own color, for a garden on a roof. */
	isGreen: boolean;
	windows: TWindows;
	/** The color sets its walls and its roof are in: 0 is the pattern's own colors. */
	wallSet: number;
	roofSet: number;
	/** Plain all over, but for windows with a light on. */
	isPlain: boolean;
	/** The place whose tower it is, for one someone put down. */
	placeId: string | null;
	/** Numbers its windows' throws. */
	salt: number;
	/** What stands on it, or is drawn over it, from the front to the back. */
	on: IVolume[];
}

export interface ITree {
	kind: "tree";
	i: number;
	j: number;
	radius: number;
	height: number;
	/** Which of the city's sorts of tree it is, by its place among them. */
	sort: number;
}

export type TStanding = IVolume | ITree;

type TRandom = () => number;

export const volume = (plot: IPlot, z0: number, z1: number, more: Partial<IVolume>): IVolume => ({
	...plot,
	kind: "box",
	z0,
	z1,
	roof: "flat",
	pitch: 0,
	shade: 0.5,
	roofShade: more.shade ?? 0.5,
	isGreen: false,
	windows: "none",
	wallSet: 0,
	roofSet: 0,
	isPlain: false,
	placeId: null,
	salt: 0,
	on: [],
	...more,
});

const lengthOf = ({ i0, i1 }: IPlot) => i1 - i0;
const depthOf = ({ j0, j1 }: IPlot) => j1 - j0;

/** A building and all that stands on it, with what they have in common. */
export const dressed = (
	one: IVolume,
	dress: Partial<Pick<IVolume, "wallSet" | "roofSet" | "isPlain">>,
): IVolume => ({ ...one, ...dress, on: one.on.map((other) => dressed(other, dress)) });

/** A plot with the same room taken off all its sides, or off each: from 0, the back, and the front. */
export const insetBy = (plot: IPlot, by: number): IPlot => ({
	i0: plot.i0 + by,
	j0: plot.j0 + by,
	i1: plot.i1 - by,
	j1: plot.j1 - by,
});

/** A part of a plot, by shares of its length and depth. */
const partOf = (plot: IPlot, i0: number, j0: number, i1: number, j1: number): IPlot => ({
	i0: lerp(plot.i0, plot.i1, i0),
	j0: lerp(plot.j0, plot.j1, j0),
	i1: lerp(plot.i0, plot.i1, i1),
	j1: lerp(plot.j0, plot.j1, j1),
});

/** What's thrown for a building, or given it by its block. */
export interface IBrief {
	height: number;
	shade: number;
	roofShade?: number;
	windows: TWindows;
	random: TRandom;
	/** How much stands about on its roof, from 0 to 1. */
	detail: number;
	salt: number;
}

/** The small things on a flat roof: a stair head, a tank on legs, machines, a mast, a garden. */
const roofThings = (roof: IPlot, z: number, brief: IBrief): IVolume[] => {
	const { random, detail, shade, salt } = brief;
	const [length, depth] = [lengthOf(roof), depthOf(roof)];
	const [what, where, turn, isIn] = [random(), random(), random(), random()];

	if (Math.min(length, depth) < 0.45 || isIn > 0.25 + detail * 0.75) {
		return [];
	}

	const room = insetBy(roof, 0.12);
	const spot = (width: number, deep: number, share: number, side: number): IPlot => {
		const i0 = lerp(room.i0, Math.max(room.i1 - width, room.i0), share);
		const j0 = lerp(room.j0, Math.max(room.j1 - deep, room.j0), side);

		return { i0, j0, i1: Math.min(i0 + width, room.i1), j1: Math.min(j0 + deep, room.j1) };
	};

	if (what < 0.2) {
		// A garden, in the parks' color.
		return [volume(insetBy(roof, 0.14), z, z + 0.05, { isGreen: true, shade, salt })];
	}

	if (what < 0.4) {
		const tank = spot(0.34, 0.34, where, turn);

		return [volume(tank, z, z + 0.34, { kind: "drum", shade: clamp(shade + 0.18, 0, 1), salt })];
	}

	if (what < 0.72) {
		return [volume(spot(0.42, 0.34, where, turn), z, z + 0.2, { shade, salt })];
	}

	// Two machines side by side, the one in front first.
	const near = spot(0.3, 0.3, 0.9, turn);
	const far = spot(0.3, 0.3, 0.1, turn);

	return length > 0.95
		? [volume(near, z, z + 0.13, { shade, salt }), volume(far, z, z + 0.13, { shade, salt })]
		: [volume(near, z, z + 0.13, { shade, salt })];
};

/** One plain house, its height all it has. */
const block = (plot: IPlot, brief: IBrief): IVolume =>
	volume(plot, 0, brief.height, {
		shade: brief.shade,
		windows: brief.windows,
		salt: brief.salt,
		on: roofThings(plot, brief.height, brief),
	});

/** Tiers on tiers, each a step in from the one under it. */
const tiered = (plot: IPlot, brief: IBrief): IVolume => {
	const { height, shade, random, windows, salt } = brief;
	const side = Math.min(lengthOf(plot), depthOf(plot));
	const count = height > 5 ? 4 : height > 3 ? 3 : 2;
	const step = Math.min(0.13 + random() * 0.07, (side * 0.32) / (count - 1));
	const [first, topped] = [0.42 + random() * 0.2, random()];
	const tier = (at: number, inside: IPlot, from: number): IVolume => {
		// Each tier takes so much of what's left, the last all of it.
		const to = at === count - 1 ? height : from + (height - from) * (at === 0 ? first : 0.55);
		const above = insetBy(inside, step);

		return volume(inside, from, to, {
			shade: clamp(shade + at * 0.03, 0, 1),
			windows,
			salt: salt + at * 7,
			on:
				at < count - 1
					? [tier(at + 1, above, to)]
					: topped < 0.4
						? [mast(above, to, height * 0.18, shade)]
						: roofThings(inside, to, brief),
		});
	};

	return tier(0, plot, 0);
};

/** A thin mast in the middle of a roof. */
const mast = (roof: IPlot, z: number, height: number, shade: number): IVolume => {
	const [i, j] = [(roof.i0 + roof.i1) / 2, (roof.j0 + roof.j1) / 2];
	const foot = 0.1;
	const thin = 0.028;

	return volume({ i0: i - foot, j0: j - foot, i1: i + foot, j1: j + foot }, z, z + 0.12, {
		shade,
		on: [
			volume({ i0: i - thin, j0: j - thin, i1: i + thin, j1: j + thin }, z + 0.12, z + height, {
				shade: 1,
			}),
		],
	});
};

/** A tower on a corner of a low base that fills the plot. */
const onBase = (plot: IPlot, brief: IBrief): IVolume => {
	const { height, shade, random, windows, salt } = brief;
	const [side, wide, garden] = [random(), 0.58 + random() * 0.14, random()];
	const low = Math.min(0.5 + random() * 0.5, height * 0.4);
	const inner = insetBy(plot, 0.08);
	const [i, j] = [side < 0.5 ? 0 : 1 - wide, side < 0.25 || side > 0.75 ? 0 : 1 - wide];
	const place = partOf(inner, i, j, i + wide, j + wide);
	const tower = volume(place, low, height, {
		shade,
		windows,
		salt,
		on: roofThings(place, height, brief),
	});

	return volume(plot, 0, low, {
		shade: shade * 0.85,
		isGreen: false,
		windows: "bands",
		salt: salt + 3,
		on: [
			...(garden < 0.6 && i === 0 && lengthOf(plot) > 1.2
				? [
						volume(partOf(inner, wide + 0.06, 0.06, 1, 0.94), low, low + 0.05, {
							isGreen: true,
							shade,
						}),
					]
				: []),
			tower,
		],
	});
};

/** Steps down to one side, a garden on each. */
const stepped = (plot: IPlot, brief: IBrief): IVolume => {
	const { height, shade, random, windows, salt } = brief;
	const isAlongI = lengthOf(plot) >= depthOf(plot);
	const count = clamp(Math.round((isAlongI ? lengthOf(plot) : depthOf(plot)) / 0.5), 2, 5);
	const isGarden = random() < 0.55;
	/** What lies between two shares of the way it steps, a little in from its edges. */
	const between = (from: number, to: number, by: number) =>
		insetBy(isAlongI ? partOf(plot, from, 0, to, 1) : partOf(plot, 0, from, 1, to), by);
	const stepAt = (at: number, z: number): IVolume => {
		// The low end faces the front, so every step shows.
		const share = 1 - at / count;
		const top = z + height / count;
		const garden = volume(between(share - 1 / count, share, 0.08), top, top + 0.04, {
			isGreen: true,
			shade,
		});

		return volume(between(0, share, 0), z, top, {
			shade: clamp(shade + at * 0.02, 0, 1),
			windows,
			salt: salt + at * 5,
			on: at < count - 1 ? [...(isGarden ? [garden] : []), stepAt(at + 1, top)] : [],
		});
	};

	return stepAt(0, 0);
};

/** A round tower, narrower at the top. */
const round = (plot: IPlot, brief: IBrief): IVolume => {
	const { height, shade, windows, salt } = brief;
	const inner = insetBy(plot, 0.2);

	return volume(plot, 0, height, {
		kind: "drum",
		shade,
		windows,
		salt,
		on: [volume(inner, height, height + 0.25, { kind: "drum", shade, salt })],
	});
};

/** A house with a ridge, and with a chimney on it or two, the more detail there is. */
export const house = (plot: IPlot, brief: IBrief, along: "ridgeI" | "ridgeJ"): IVolume => {
	const { height, shade, roofShade = shade, windows, salt, detail, random } = brief;
	const isAlongI = along === "ridgeI";
	const [long, deep] = isAlongI ? [lengthOf(plot), depthOf(plot)] : [depthOf(plot), lengthOf(plot)];
	const pitch = deep * 0.42;
	const [first, second, isAtEnd] = [random(), random(), random()];
	const thick = 0.075;
	const ridge = isAlongI ? (plot.j0 + plot.j1) / 2 : (plot.i0 + plot.i1) / 2;
	/** One across the ridge, so far along it from the back; it starts where the slope before it is. */
	const chimneyAt = (share: number): IVolume => {
		const at = lerp(isAlongI ? plot.i0 : plot.j0, isAlongI ? plot.i1 : plot.j1, share);
		const across = { from: ridge - thick, to: ridge + thick };
		const place: IPlot = isAlongI
			? { i0: at - thick, i1: at + thick, j0: across.from, j1: across.to }
			: { i0: across.from, i1: across.to, j0: at - thick, j1: at + thick };

		return volume(place, height + pitch * (1 - (thick * 2) / deep), height + pitch + 0.13, {
			shade,
			salt,
		});
	};
	const chimneys =
		long < 0.4 || deep < 0.4
			? []
			: [
					...(second < detail * 0.35 ? [chimneyAt(0.82)] : []),
					...(first < detail * 0.75 ? [chimneyAt(isAtEnd < 0.5 ? 0.18 : 0.5)] : []),
				];

	return volume(plot, 0, height, {
		shade,
		roofShade,
		roof: along,
		pitch,
		windows,
		salt,
		on: chimneys,
	});
};

/** A low hall with a row of ridges, or a flat one with lights in its roof. */
export const hall = (plot: IPlot, brief: IBrief): IVolume => {
	const isSaw = brief.random() < 0.6;

	return volume(plot, 0, brief.height, {
		shade: brief.shade,
		roofShade: brief.roofShade ?? brief.shade,
		roof: isSaw ? "saw" : "flat",
		pitch: isSaw ? 0.22 : 0,
		windows: "bands",
		salt: brief.salt,
		on: isSaw ? [] : roofThings(plot, brief.height, brief),
	});
};

/** A tower or a house for a plot: what's thrown for it, among what suits its height. */
export const buildingOn = (plot: IPlot, brief: IBrief): IVolume => {
	const what = brief.random();
	const side = Math.min(lengthOf(plot), depthOf(plot));
	const isSquare = Math.abs(lengthOf(plot) - depthOf(plot)) < 0.3;

	if (brief.height > 1.6 && side > 0.9) {
		if (what < 0.5) {
			return tiered(plot, brief);
		}

		if (what < 0.72 && side > 1.4) {
			return onBase(plot, brief);
		}

		if (what > 0.9 && isSquare) {
			return round(plot, brief);
		}
	}

	if (brief.height > 0.8 && brief.height < 4 && what > 0.6 && what < 0.78 && side > 0.8) {
		return stepped(plot, brief);
	}

	return block(plot, brief);
};

/** One of the towers someone puts down: taller than what's round it, and topped with something. */
export const landmarkOn = (
	plot: IPlot,
	{ top, id }: Pick<TCityPlace, "top" | "id">,
	{ height, salt }: Pick<IBrief, "height" | "salt">,
): IVolume => ({ ...towerOn(plot, top, { height, salt }), placeId: id });

const towerOn = (
	plot: IPlot,
	top: TCityPlace["top"],
	{ height, salt }: Pick<IBrief, "height" | "salt">,
): IVolume => {
	const shade = 1;
	const windows = "strips";
	const common = { shade, windows, salt } as const;
	const base = (on: IVolume[], low: number) =>
		volume(plot, 0, low, { shade: 0.8, windows: "bands", salt: salt + 1, on });
	const inner = insetBy(plot, 0.16);

	switch (top) {
		case "dome": {
			const low = height * 0.45;
			const ring = insetBy(plot, 0.34);
			const dome = insetBy(plot, 0.4);

			return base(
				[
					volume(inner, height * 0.18, low, {
						...common,
						on: [
							volume(ring, low, height * 0.68, {
								...common,
								kind: "drum",
								on: [
									volume(dome, height * 0.68, height, {
										...common,
										kind: "dome",
										windows: "none",
									}),
								],
							}),
						],
					}),
				],
				height * 0.18,
			);
		}
		case "steps": {
			const count = 6;
			const step = (Math.min(lengthOf(plot), depthOf(plot)) * 0.4) / count;
			const at = (k: number): IVolume =>
				volume(insetBy(plot, step * k), (height * k) / count, (height * (k + 1)) / count, {
					...common,
					windows: "bands",
					salt: salt + k,
					on: k < count - 1 ? [at(k + 1)] : [],
				});

			return at(0);
		}
		case "crown": {
			const body = height * 0.84;
			const rim = insetBy(plot, 0.26);

			return base(
				[
					volume(inner, 0.35, body, {
						...common,
						on: [
							volume(rim, body, height * 0.93, {
								...common,
								on: [
									volume(insetBy(plot, 0.4), height * 0.93, height, { ...common, windows: "none" }),
								],
							}),
						],
					}),
				],
				0.35,
			);
		}
		default: {
			const body = height * 0.62;
			const next = insetBy(plot, 0.3);

			return base(
				[
					volume(inner, 0.4, body, {
						...common,
						on: [
							volume(next, body, height * 0.8, {
								...common,
								roof: "point",
								pitch: height * 0.2,
							}),
						],
					}),
				],
				0.4,
			);
		}
	}
};
