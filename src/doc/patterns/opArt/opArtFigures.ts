import { degToRad, type IBounds, mod, TAU, type TVec } from "#/lib/math";

import type { TPattern } from "../patternSchema";
import { middleOf, sizeFor } from "../shared/parts";
import { bentPlace, bentTo, type IBend, sheetShown } from "../shared/warps";

/**
 * The figures Op art bends: a checkerboard, stripes, dots, cubes and tunnels. Each is laid out on a flat
 * sheet, and what's in ink there comes out as outlines on the page, as the bends carry them.
 */

/** The flat sheet the figure is on, and how it comes to lie on the page. */
export interface ISheet {
	bends: IBend[];
	box: IBounds;
	/** The part of it that shows. */
	shown: IBounds;
	spotAt: (u: number, v: number) => ISpot;
	/** Where a place of it is on the page, for half the work of `spotAt()`. */
	placeAt: (u: number, v: number) => Pick<ISpot, "at" | "isFlat">;
}

/** A place on the sheet, where it is on the page and what becomes of a step from it. */
export interface ISpot {
	u: number;
	v: number;
	at: TVec;
	/** Whether the page is flat there. */
	isFlat: boolean;
	stepOf: (du: number, dv: number) => TVec;
}

export const sheetOf = (options: TPattern, bends: IBend[]): ISheet => {
	const { box, angle } = options;
	const middle = middleOf(box);
	const turn = degToRad(angle);
	const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
	const flatAt = (u: number, v: number): TVec => [
		middle[0] + u * cos - v * sin,
		middle[1] + u * sin + v * cos,
	];

	return {
		bends,
		box,
		shown: sheetShown(bends, box, middle, turn),
		placeAt: (u, v) => {
			const flat = flatAt(u, v);
			const at = bentTo(bends, flat[0], flat[1]);

			return { at, isFlat: at[0] === flat[0] && at[1] === flat[1] };
		},
		spotAt: (u, v) => {
			const flat = flatAt(u, v);
			const [x, y, xu, yu, xv, yv] = bentPlace(bends, flat[0], flat[1]);

			return {
				u,
				v,
				at: [x, y],
				isFlat: x === flat[0] && y === flat[1],
				stepOf: (du, dv) => {
					const [dx, dy] = [du * cos - dv * sin, du * sin + dv * cos];

					return [xu * dx + xv * dy, yu * dx + yv * dy];
				},
			};
		},
	};
};

/** A piece of an outline: where it goes, and its curve's two handles, none where it's straight. */
export interface IPiece {
	to: TVec;
	handles: [TVec, TVec] | null;
}

/** An outline on the page, back round to where it starts. */
export interface ILoop {
	start: TVec;
	pieces: IPiece[];
}

/** How far a curve may lie from the true one, in px: under half of one at four times the size. */
export const CLOSE_ENOUGH = 0.1;
/** Into how many halves of halves a side is cut at most to come that close. */
const MOST_HALVINGS = 5;

/** A straight side on the sheet, from one place to another, as curves on the page. */
export const sideBetween = (
	sheet: ISheet,
	from: ISpot,
	to: ISpot,
	halvings = MOST_HALVINGS,
): IPiece[] => {
	const [du, dv] = [to.u - from.u, to.v - from.v];
	const [halfU, halfV] = [from.u + du / 2, from.v + dv / 2];
	const middle = sheet.placeAt(halfU, halfV);

	if (from.isFlat && to.isFlat && middle.isFlat) {
		return [{ to: to.at, handles: null }];
	}

	const [out, into] = [from.stepOf(du / 3, dv / 3), to.stepOf(-du / 3, -dv / 3)];
	const onCurve = (axis: 0 | 1) =>
		(from.at[axis] + to.at[axis]) / 2 + ((out[axis] + into[axis]) * 3) / 8;
	const off = Math.hypot(onCurve(0) - middle.at[0], onCurve(1) - middle.at[1]);
	// One that turns back on itself is cut whatever its middle says, which could be right by chance.
	const turnsBack = out[0] * into[0] + out[1] * into[1] >= 0;

	if (halvings === 0 || (off < CLOSE_ENOUGH && !turnsBack)) {
		return [{ to: to.at, handles: [out, into] }];
	}

	const halfway = sheet.spotAt(halfU, halfV);

	return [
		...sideBetween(sheet, from, halfway, halvings - 1),
		...sideBetween(sheet, halfway, to, halvings - 1),
	];
};

/** Whether anything of an outline can show in the box. */
export const isInBox = ({ start, pieces }: ILoop, { minX, minY, maxX, maxY }: IBounds) => {
	let [left, top, right, bottom] = [start[0], start[1], start[0], start[1]];
	let from = start;
	const take = (x: number, y: number) => {
		left = Math.min(left, x);
		right = Math.max(right, x);
		top = Math.min(top, y);
		bottom = Math.max(bottom, y);
	};

	for (const { to, handles } of pieces) {
		if (handles) {
			take(from[0] + handles[0][0], from[1] + handles[0][1]);
			take(to[0] + handles[1][0], to[1] + handles[1][1]);
		}

		take(to[0], to[1]);
		from = to;
	}

	return right > minX && left < maxX && bottom > minY && top < maxY;
};

/** A part of the figure in ink: its outline, and which ink in turn it's in. */
export interface IInked {
	loop: ILoop | null;
	turn: number;
	/** The middle of it, on the page. */
	middle: TVec;
	/** A part of it that lies over them all: a cube's other side, or the hole a tunnel ends in. */
	over?: ILoop;
}

/** A figure's parts in ink, for so many inks in turn. */
export type TFigure = (options: TPattern, sheet: ISheet, turns: number) => IInked[];

/** Squares in every other place, their corners meeting. With more ink than ground, every other row is wider. */
export const checksIn: TFigure = (options, sheet, turns) => {
	const { opArt, flowShift } = options;
	const size = sizeFor(options.box, options.size, 0.5);
	const { shown } = sheet;
	// With less ink the squares shrink round their middles; with more, wide and narrow rows take turns.
	const small = Math.sqrt(Math.min(opArt.inkShare * 2, 1));
	const wide = opArt.inkShare > 0.5 ? (1 + Math.sqrt(2 * opArt.inkShare - 1)) / 2 : 0.5;
	// Once round is as many steps down the diagonal as there are inks, after which it's the same.
	const gone = (flowShift - Math.floor(flowShift)) * turns;
	const lineAt = (k: number) => (Math.floor(k / 2) * 2 + mod(k, 2) * wide * 2) * size;
	const offset = gone * 2 * size - size / 2;
	const spots = new Map<number, ISpot>();
	const spotAt = (i: number, j: number) => {
		const key = (i + 32768) * 65536 + j + 32768;
		const known = spots.get(key);

		if (known) {
			return known;
		}

		const made = sheet.spotAt(lineAt(i) + offset, lineAt(j) + offset);
		spots.set(key, made);

		return made;
	};
	const firstOf = (from: number) => Math.floor((from - offset) / size) - 2;
	const lastOf = (to: number) => Math.ceil((to - offset) / size) + 2;
	const inset = ((1 - small) * size) / 2;
	const inked: IInked[] = [];

	for (let j = firstOf(shown.minY); j <= lastOf(shown.maxY); j++) {
		for (let i = firstOf(shown.minX); i <= lastOf(shown.maxX); i++) {
			if (mod(i + j, 2) === 1) {
				continue;
			}

			const corners =
				inset > 0
					? [
							[i, j, 1, 1],
							[i + 1, j, -1, 1],
							[i + 1, j + 1, -1, -1],
							[i, j + 1, 1, -1],
						].map(([a, b, x, y]) =>
							sheet.spotAt(lineAt(a) + offset + x * inset, lineAt(b) + offset + y * inset),
						)
					: [spotAt(i, j), spotAt(i + 1, j), spotAt(i + 1, j + 1), spotAt(i, j + 1)];
			const loop: ILoop = {
				start: corners[0].at,
				pieces: corners.flatMap((corner, k) => sideBetween(sheet, corner, corners[(k + 1) % 4])),
			};

			if (isInBox(loop, sheet.box)) {
				const middleOn = (axis: 0 | 1) =>
					corners.reduce((sum, { at }) => sum + at[axis], 0) / corners.length;
				inked.push({
					loop,
					turn: mod(Math.floor(j / 2) + Math.floor(i / 2), turns),
					middle: [middleOn(0), middleOn(1)],
				});
			}
		}
	}

	return inked;
};

/** How far apart a long line is first followed, in px, before it's looked at more closely. */
const STEP_ALONG = 48;

/** Bands of ink from edge to edge. */
export const stripesIn: TFigure = (options, sheet, turns) => {
	const { opArt, flowShift, size } = options;
	const { shown, box } = sheet;
	const apart = size * 2;
	const gone = (flowShift - Math.floor(flowShift)) * turns;
	const half = (opArt.inkShare * apart) / 2;
	const first = Math.floor(shown.minX / STEP_ALONG) - 1;
	const last = Math.ceil(shown.maxX / STEP_ALONG) + 1;
	const lineAt = (v: number): ISpot[] =>
		Array.from({ length: last - first + 1 }, (_, i) => sheet.spotAt((first + i) * STEP_ALONG, v));
	const inked: IInked[] = [];
	const from = Math.floor(shown.minY / apart - gone) - 1;
	const to = Math.ceil(shown.maxY / apart - gone) + 1;

	for (let k = from; k <= to; k++) {
		const v = (k + gone) * apart;
		const [upper, lower] = [lineAt(v - half), lineAt(v + half).reverse()];
		// Straight stretches as one, and nothing where both ends are far off.
		const corners = [...straightened(upper), ...straightened(lower)];
		const loop: ILoop = {
			start: corners[0].at,
			pieces: corners.flatMap((corner, i) => {
				const next = corners[(i + 1) % corners.length];

				return corner.u === next.u
					? [{ to: next.at, handles: null }]
					: sideBetween(sheet, corner, next);
			}),
		};

		if (isInBox(loop, box)) {
			inked.push({ loop, turn: mod(k, turns), middle: corners[0].at });
		}
	}

	return inked;
};

/** A line's places without those in the middle of a stretch the bends leave flat. */
const straightened = (spots: ISpot[]) =>
	spots.filter(
		(spot, i) =>
			i === 0 ||
			i === spots.length - 1 ||
			!spot.isFlat ||
			!spots[i - 1].isFlat ||
			!spots[i + 1].isFlat,
	);

/** Part of a circle on the sheet, as curves on the page, between places known already. */
const arcBetween = (
	sheet: ISheet,
	{ u, v, radius }: { u: number; v: number; radius: number },
	from: ISpot,
	to: ISpot,
	[start, end]: [number, number],
	halvings = 3,
): IPiece[] => {
	const half = (start + end) / 2;
	const [halfU, halfV] = [u + Math.cos(half) * radius, v + Math.sin(half) * radius];
	const middle = sheet.placeAt(halfU, halfV);
	const by = (radius * 4 * Math.tan((end - start) / 4)) / 3;
	const out = from.stepOf(-Math.sin(start) * by, Math.cos(start) * by);
	const into = to.stepOf(Math.sin(end) * by, -Math.cos(end) * by);
	const offOn = (axis: 0 | 1) =>
		(from.at[axis] + to.at[axis]) / 2 + ((out[axis] + into[axis]) * 3) / 8 - middle.at[axis];

	if (halvings === 0 || Math.hypot(offOn(0), offOn(1)) < CLOSE_ENOUGH) {
		return [{ to: to.at, handles: [out, into] }];
	}

	const halfway = sheet.spotAt(halfU, halfV);

	return [
		...arcBetween(sheet, { u, v, radius }, from, halfway, [start, half], halvings - 1),
		...arcBetween(sheet, { u, v, radius }, halfway, to, [half, end], halvings - 1),
	];
};

/** An outline with straight sides on the sheet. */
const loopOf = (sheet: ISheet, corners: ISpot[]): ILoop => ({
	start: corners[0].at,
	pieces: corners.flatMap((corner, i) =>
		sideBetween(sheet, corner, corners[(i + 1) % corners.length]),
	),
});

/** Every place of a lattice near what shows, each row half a step along from the one over it. */
const staggered = (
	{ minX, minY, maxX, maxY }: IBounds,
	across: number,
	down: number,
	offset: number,
): { i: number; j: number; u: number; v: number }[] => {
	const found: { i: number; j: number; u: number; v: number }[] = [];

	for (let j = Math.floor(minY / down) - 1; j <= Math.ceil(maxY / down) + 1; j++) {
		const start = offset + (j * across) / 2;
		const first = Math.floor((minX - start) / across) - 1;

		for (let i = first; i <= Math.ceil((maxX - start) / across) + 1; i++) {
			found.push({ i, j, u: start + i * across, v: j * down });
		}
	}

	return found;
};

/** How far apart dots are for each px a square would be, so there's as much of either. */
const DOTS_APART = 1.52;
/** Dots in rows, each between two of the row over it, touching when there's as much ink as can be. */
export const dotsIn: TFigure = (options, sheet, turns) => {
	const { opArt, flowShift } = options;
	const apart = sizeFor(options.box, options.size, 0.5) * DOTS_APART;
	const radius = apart * Math.sqrt((opArt.inkShare * Math.sqrt(3)) / TAU);
	const gone = (flowShift - Math.floor(flowShift)) * turns;

	return staggered(sheet.shown, apart, (apart * Math.sqrt(3)) / 2, gone * apart).flatMap(
		({ i, j, u, v }) => {
			const middle = sheet.spotAt(u, v);
			// How far it can reach at most, for passing over what's well off the picture.
			const [across, down] = [middle.stepOf(radius, 0), middle.stepOf(0, radius)];
			const reach = (Math.hypot(...across) + Math.hypot(...down)) * 2 + radius;
			const [x, y] = middle.at;
			const { minX, minY, maxX, maxY } = sheet.box;

			if (x < minX - reach || x > maxX + reach || y < minY - reach || y > maxY + reach) {
				return [];
			}

			const rim = [0, 1, 2, 3].map((k) =>
				sheet.spotAt(u + Math.cos((k * TAU) / 4) * radius, v + Math.sin((k * TAU) / 4) * radius),
			);
			const loop: ILoop = {
				start: rim[0].at,
				pieces: rim.flatMap((from, k) =>
					arcBetween(sheet, { u, v, radius }, from, rim[(k + 1) % 4], [
						(k * TAU) / 4,
						((k + 1) * TAU) / 4,
					]),
				),
			};

			return isInBox(loop, sheet.box) ? [{ loop, turn: mod(i - j, turns), middle: middle.at }] : [];
		},
	);
};

/** How long a cube's sides are for each px a square's would be. */
const CUBE_SIDE = 1.12;
/** How far one side of a cube reaches under its neighbor, in px on the page, so no ground shows between. */
const TUCKED = 0.7;

/** Cubes stacked up, seen from a corner: their tops are the ground, one side ink, the other between. */
export const cubesIn: TFigure = (options, sheet, turns) => {
	const side = sizeFor(options.box, options.size, 0.5) * CUBE_SIDE;
	const wide = (side * Math.sqrt(3)) / 2;
	const gone = (options.flowShift - Math.floor(options.flowShift)) * turns;

	return staggered(sheet.shown, wide * 2, side * 1.5, gone * wide * 2).flatMap(({ i, j, u, v }) => {
		const spot = (x: number, y: number) => sheet.spotAt(u + x * wide, v + y * side);
		const [middle, bottom] = [spot(0, 0), spot(0, 1)];
		const loop = loopOf(sheet, [
			middle,
			spot(1, -0.5),
			spot(1, 0.5),
			bottom,
			spot(-1, 0.5),
			spot(-1, -0.5),
		]);

		if (!isInBox(loop, sheet.box)) {
			return [];
		}

		const [stepX, stepY] = middle.stepOf(1, 0);
		const tucked = Math.min(1 + TUCKED / (Math.hypot(stepX, stepY) * wide), 1.2);

		return [
			{
				loop,
				over: loopOf(sheet, [
					middle,
					spot(tucked, -tucked / 2),
					spot(tucked, 1 - tucked / 2),
					bottom,
				]),
				turn: mod(i - j, turns),
				middle: middle.at,
			},
		];
	});
};
