import { type IBounds, lerp, TAU, type TVec } from "#/lib/math";

import type { IVolume } from "./patternCityBuildings";
import type { TFacing } from "./patternCityColors";
import { type ICityView, type IPlot, ownRandom } from "./patternCityPlan";
import { type ICityPart, LEVEL, mirrorPart, PART } from "./patternCitySheet";
import { faceOf, type IFace, newHorizon } from "./patternHorizon";
import { cutBy, withinBox } from "./patternParts";

/**
 * What a lake of an Isometric city shows: what stands behind it, upside down, its lit windows
 * among it; shallows along its near shore; and what the sun lays on it while it's low. A mirrored
 * city is a city: turned over, what's nearer hides what's farther just as it does above, so the
 * same horizon says what's seen of it (`patternHorizon.ts`).
 */

/** How deep a lake lies under its streets, in plots. */
export const LAKE_DEPTH = 0.3;

/** A window as it's drawn on a wall, for its light to be put in the water too. */
export interface IPane {
	facing: "light" | "shade";
	from: number;
	to: number;
	low: number;
	high: number;
	/** Where what's seen of it in the water goes. */
	inWater: TVec[][];
}

/** A stroke of light or of open water, level on the page: about its middle, so long to each side. */
export interface IGlint {
	x: number;
	y: number;
	half: number;
	thin: number;
	turn: number;
}

export interface ILakeGlints {
	/** Open water over what's mirrored, which breaks it up. */
	breaks: IGlint[];
	/** What a low sun lays on it, in the morning on the left and in the evening on the right. */
	morning: IGlint[];
	evening: IGlint[];
	/** What the lamps along its far shore lay on it, each with its place among the city's lights. */
	lamps: { at: number; glints: IGlint[] }[];
}

/** A street lamp, and its place among the city's lights. */
export interface ILamp {
	i: number;
	j: number;
	at: number;
}

interface IWaterSetting {
	view: ICityView;
	box: IBounds;
	unit: number;
	seed: number;
	shareOf: (value: number) => number;
	put: (level: number, part: ICityPart, outlines: TVec[][]) => void;
}

const spanOf = ({ i0, i1, j0, j1 }: IPlot, view: ICityView) => [
	view.at(i0, j1)[0],
	view.at(i1, j0)[0],
];

/** The widest street that's left out of what a lake shows, in plots. */
const WIDEST_LEFT_OUT = 2.4;

/** How far something behind a lake is from its shore, in plots; below 0 it isn't behind it. */
const awayFrom = (lake: IPlot, one: IPlot) => Math.max(lake.i0 - one.i1, lake.j0 - one.j1);

/** Whether something stands behind a lake, near and high enough to be seen in it. */
export const isMirroredIn = (lake: IPlot, one: IVolume, view: ICityView) => {
	const away = awayFrom(lake, one);
	const isBehind = away > -0.01;
	const nearer = Math.min(Math.max(away, 0), WIDEST_LEFT_OUT);
	const [[from, to], [left, right]] = [spanOf(one, view), spanOf(lake, view)];
	const high = one.z1 + one.pitch + LAKE_DEPTH * 2;

	return (
		isBehind &&
		from < right &&
		to > left &&
		view.at(one.i1 + nearer, one.j1 + nearer, -high)[1] > view.at(lake.i0, lake.j0)[1]
	);
};

/** Whether water goes on past a side of a lake's plot. */
const isWaterAt = (lakes: IPlot[], i: number, j: number) =>
	lakes.some(({ i0, i1, j0, j1 }) => i > i0 && i < i1 && j > j0 && j < j1);

/** The shallows along a lake's near shore, widest halfway along each side: a lighter band. */
const shallowsOf = (lake: IPlot, lakes: IPlot[], seed: number, wide: number): TVec[][] => {
	const { i0, i1, j0, j1 } = lake;
	const own = ownRandom(seed, Math.round(i0 * 10), Math.round(j0 * 10), 61);
	const [turnI, turnJ, first, second] = [own(), own(), own(), own()];
	const steps = 14;
	const band = (
		long: number,
		turn: number,
		large: number,
		at: (along: number, off: number) => TVec,
	) => {
		const off = (t: number) =>
			Math.min(wide, long * 0.16) *
			(0.75 + large * 0.5) *
			Math.sin(Math.PI * t) ** 0.7 *
			(1 + 0.22 * Math.sin(TAU * (t * 1.6 + turn)));
		const inner = Array.from({ length: steps + 1 }, (_, k): TVec => {
			const t = 1 - k / steps;

			return at(t * long, off(t));
		});

		return [at(0, 0), at(long, 0), ...inner.slice(1, -1)];
	};
	const [mi, mj] = [(i0 + i1) / 2, (j0 + j1) / 2];

	return [
		...(isWaterAt(lakes, mi, j1 + 0.01)
			? []
			: [band(i1 - i0, turnI, first, (along, off) => [i0 + along, j1 - off])]),
		...(isWaterAt(lakes, i1 + 0.01, mj)
			? []
			: [band(j1 - j0, turnJ, second, (along, off) => [i1 - off, j0 + along])]),
	];
};

/** The sun's own light on a lake: strokes one under another, short far off and longer near. */
const sunOn = (lake: IPlot, at: number, { view, unit, seed }: IWaterSetting): IGlint[] => {
	const [left, right] = spanOf(lake, view);
	const x = lerp(left, right, at);
	const { top, bottom } = shoresAt(lake, view, x);
	const own = ownRandom(seed, Math.round(lake.i0 * 10), Math.round(at * 100), 62);
	const apart = Math.max(view.halfHeight * 0.34, unit * 5);
	const from = top + LAKE_DEPTH * view.rise + apart;
	const glints: IGlint[] = [];

	for (let y = from; y < bottom - apart * 0.8; y += apart) {
		const t = (y - from) / Math.max(bottom - from, 1);
		const [aside, long, turn, isIn] = [own(), own(), own(), own()];

		if (isIn < 0.12) {
			continue;
		}

		const wide = view.halfWidth * lerp(0.2, 1.15, t ** 0.8);
		glints.push({
			x: x + (aside - 0.5) * wide * 0.9,
			y,
			half: wide * (0.35 + long * 0.65),
			thin: Math.max(view.halfHeight * lerp(0.045, 0.1, t), unit * 0.9),
			turn,
		});
	}

	return glints;
};

/** A lamp's light in the water under the far shore: a few strokes, less and less of them. */
const lampOn = (lake: IPlot, x: number, { view, unit }: IWaterSetting): IGlint[] => {
	const { top, bottom } = shoresAt(lake, view, x);
	const apart = Math.max(view.halfHeight * 0.2, unit * 3.2);
	const first = top + LAKE_DEPTH * view.rise + apart * 0.8;

	return [1, 0.72, 0.85, 0.5, 0.34]
		.map((share, k) => ({
			x: x + (k % 2 === 0 ? -1 : 1) * view.halfWidth * 0.02,
			y: first + k * apart * (1 + k * 0.12),
			half: view.halfWidth * 0.17 * share,
			thin: Math.max(view.halfHeight * 0.05, unit * 0.9),
			turn: ((x / 97 + k * 0.23) % 1) + 1,
		}))
		.filter(({ y }) => y < bottom - unit * 2);
};

/** Where a lake's far and near shore are on the page, straight over a place. */
const shoresAt = ({ i0, i1, j0, j1 }: IPlot, view: ICityView, x: number) => {
	const across = (x - view.middle[0]) / view.halfWidth;
	const far = Math.max(i0 * 2 - across, j0 * 2 + across);
	const near = Math.min(i1 * 2 - across, j1 * 2 + across);

	return {
		top: view.middle[1] + far * view.halfHeight,
		bottom: view.middle[1] + near * view.halfHeight,
	};
};

/**
 * Lays what the lakes show on the sheet. `standing` is what stands in the city from the front to
 * the back, and `panesOf` the windows on its walls.
 */
export const layWater = (
	lakes: IPlot[],
	standing: IVolume[],
	panesOf: (one: IVolume) => IPane[],
	streetLamps: ILamp[],
	setting: IWaterSetting,
): ILakeGlints => {
	const { view, box, unit, seed, shareOf, put } = setting;
	const breaks: IGlint[] = [];
	const [morning, evening]: IGlint[][] = [[], []];
	const lamps: ILakeGlints["lamps"] = [];
	const onPage = (corners: TVec[]) =>
		withinBox(
			corners.map(([i, j]) => view.at(i, j)),
			box,
		);

	for (const lake of lakes) {
		const { i0, i1, j0, j1 } = lake;
		const [left, right] = spanOf(lake, view);
		const apex = view.at(i0, j0);
		const foot = view.at(i1, j1);

		if (right < box.minX || left > box.maxX || foot[1] < box.minY || apex[1] > box.maxY) {
			continue;
		}

		put(
			LEVEL.water + 0.004,
			PART.shallows,
			shallowsOf(lake, lakes, seed, 0.9)
				.map(onPage)
				.filter((outline) => outline.length > 2),
		);
		// From here on the page is upside down: up is down into the water.
		const over = (i: number, j: number, z: number): TVec => {
			const [x, y] = view.at(i, j, -2 * LAKE_DEPTH - z);

			return [x, -y];
		};
		const behind = standing.filter(
			(one) => !one.isGreen && isMirroredIn(lake, tallestOf(one), view),
		);
		// The street between would leave only the tops of houses in the water, far from the shore,
		// so it's left out: the first row stands right at the water, and the rest behind that.
		const nearest = Math.min(...behind.map((one) => awayFrom(lake, one)), WIDEST_LEFT_OUT);
		const nearer = Math.max(nearest, 0) * 2 * view.halfHeight;
		const mirrored = (i: number, j: number, z: number): TVec => {
			const [x, y] = over(i, j, z);

			return [x, y - nearer];
		};
		const horizon = newHorizon({ minX: left, maxX: right, minY: -foot[1], maxY: -apex[1] });
		// The far shore hides what's behind it up to where its own wall ends in the water.
		const [mi, mj] = [(i0 + i1) / 2, (j0 + j1) / 2];
		const shoreOf = (from: [number, number], to: [number, number], isWater: boolean): IFace => {
			const z = isWater ? -2 * LAKE_DEPTH : 0;
			const upper = [over(...from, z), over(...to, z)];

			return { upper, lower: upper };
		};
		horizon.cover(shoreOf([i0, j1], [i0, j0], isWaterAt(lakes, i0 - 0.01, mj)));
		horizon.cover(shoreOf([i0, j0], [i1, j0], isWaterAt(lakes, mi, j0 - 0.01)));
		const shore = { left: view.at(i0, j1), foot, right: view.at(i1, j0) };
		const { halfWidth, halfHeight } = view;
		/** What's seen of a face in this water, the right way up. */
		const seenOf = (face: IFace) =>
			horizon.seenOf(face).flatMap((piece) => {
				let outline = piece.map(([x, y]): TVec => [x, -y]);
				outline = cutBy(outline, shore.left, [-halfHeight, halfWidth]);
				outline = withinBox(cutBy(outline, shore.right, [halfHeight, halfWidth]), box);

				return outline.length > 2 ? [outline] : [];
			});
		const lay = (one: IVolume) => {
			const faces: IFace[] = [];
			const wall = (facing: TFacing, face: IFace) => {
				faces.push(face);
				const outlines = seenOf(face);

				if (outlines.length > 0) {
					put(LEVEL.water + 0.006, mirrorPart(shareOf(one.shade), facing, one.wallSet), outlines);
				}
			};
			const { z0, z1 } = one;
			const top = z1 + one.pitch;
			const [ci, cj] = [(one.i0 + one.i1) / 2, (one.j0 + one.j1) / 2];

			if (one.kind === "box") {
				const [a, b, c]: [number, number][] = [
					[one.i0, one.j1],
					[one.i1, one.j1],
					[one.i1, one.j0],
				];
				const sideOf = (from: [number, number], to: [number, number], ridge: TVec[]): IFace => ({
					upper: [mirrored(...from, z1), ...ridge, mirrored(...to, z1)],
					lower: [mirrored(...from, z0), mirrored(...to, z0)],
				});
				wall("light", sideOf(a, b, one.roof === "ridgeJ" ? [mirrored(ci, one.j1, top)] : []));
				wall("shade", sideOf(b, c, one.roof === "ridgeI" ? [mirrored(one.i1, cj, top)] : []));

				if (one.roof === "point") {
					const tip = mirrored(ci, cj, top);
					wall("light", faceOf([mirrored(...a, z1), tip, mirrored(...b, z1)]));
					wall("shade", faceOf([mirrored(...b, z1), tip, mirrored(...c, z1)]));
				}

				for (const pane of panesOf(one)) {
					const at = (along: number, z: number) =>
						pane.facing === "light"
							? mirrored(one.i0 + along, one.j1, z)
							: mirrored(one.i1, one.j1 - along, z);
					pane.inWater.push(
						...seenOf({
							upper: [at(pane.from, pane.high), at(pane.to, pane.high)],
							lower: [at(pane.from, pane.low), at(pane.to, pane.low)],
						}),
					);
				}
			} else {
				const wide = (Math.min(one.i1 - one.i0, one.j1 - one.j0) / 2) * Math.SQRT2 * halfWidth;
				const [x, low] = mirrored(ci, cj, z0);
				const high = mirrored(ci, cj, top)[1];
				const heads: TVec[] =
					one.kind === "drum"
						? [
								[-1, 1],
								[0, 1],
								[1, 1],
							]
						: [
								[-1, 0],
								[-0.7, one.kind === "dome" ? 0.7 : 0.3],
								[0, 1],
								[0.7, one.kind === "dome" ? 0.7 : 0.3],
								[1, 0],
							];
				const spots = heads.map(([aside, up]): TVec => [x + aside * wide, lerp(low, high, up)]);
				const half = Math.floor(spots.length / 2);

				for (const [facing, upper] of [
					["light", spots.slice(0, half + 1)],
					["shade", spots.slice(half)],
				] as const) {
					wall(facing, {
						upper,
						lower: [
							[upper[0][0], low],
							[upper[upper.length - 1][0], low],
						],
					});
				}
			}

			for (const face of faces) {
				horizon.cover(face);
			}

			// What stands on it is set back from its walls, so they hide the foot of that.
			one.on.forEach(lay);
		};
		behind.forEach(lay);
		breaks.push(...breaksOn(lake, setting, (x, y) => !horizon.isSeen(x, -y)));

		if (Math.min(i1 - i0, j1 - j0) >= 2.4 && halfWidth * 0.1 > unit) {
			morning.push(...sunOn(lake, 0.36, setting));
			evening.push(...sunOn(lake, 0.64, setting));
		}

		for (const { i, j, at } of streetLamps) {
			const away = awayFrom(lake, { i0: i, i1: i, j0: j, j1: j });

			if (away > 0 && away < WIDEST_LEFT_OUT && !isWaterAt(lakes, i, j)) {
				lamps.push({ at, glints: lampOn(lake, view.at(i, j)[0], setting) });
			}
		}
	}

	return { breaks, morning, evening, lamps };
};

/** A building as one volume as high as all that stands on it. */
const tallestOf = (one: IVolume): IVolume => {
	const topOf = ({ z1, pitch, on }: IVolume): number => Math.max(z1 + pitch, ...on.map(topOf));

	return { ...one, z1: topOf(one), pitch: 0 };
};

/** Strokes of open water over what's mirrored, more of them the farther it reaches from the shore. */
const breaksOn = (
	lake: IPlot,
	{ view, unit, seed }: IWaterSetting,
	isMirrored: (x: number, y: number) => boolean,
): IGlint[] => {
	const [left, right] = spanOf(lake, view);
	const own = ownRandom(seed, Math.round(lake.i0 * 10), Math.round(lake.j0 * 10), 63);
	const apart = Math.max(view.halfHeight * 0.3, unit * 5);
	const breaks: IGlint[] = [];
	const step = view.halfWidth * 0.8;
	const top = view.at(lake.i0, lake.j0)[1];
	const rows = Math.ceil((view.at(lake.i1, lake.j1)[1] - top) / apart);

	for (let row = 1; row < rows; row++) {
		for (let x = left; x < right; x += step) {
			const [aside, down, long, turn, isIn] = [own(), own(), own(), own(), own()];
			const at: TVec = [x + aside * step, top + (row + down * 0.5) * apart];
			const { top: shore, bottom } = shoresAt(lake, view, at[0]);
			const far = (at[1] - shore) / Math.max(view.rise * 5, 1);

			if (at[1] > bottom || far < 0.12 || isIn > 0.12 + far * 0.75 || !isMirrored(...at)) {
				continue;
			}

			breaks.push({
				x: at[0],
				y: at[1],
				half: view.halfWidth * (0.22 + long * 0.4 + Math.min(far, 1) * 0.25),
				thin: Math.max(view.halfHeight * lerp(0.03, 0.09, Math.min(far, 1)), unit * 0.7),
				turn,
			});
		}
	}

	return breaks;
};
