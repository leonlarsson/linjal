import { clamp, lerp, smooth, TAU, type TVec } from "#/lib/math";

import { type TPattern } from "../patternSchema";
import { throwAt } from "../shared/shares";

import {
	type ISide,
	type IWound,
	isFlatFigure,
	type TPlace,
	type TSplitFigure,
	type TSplitKind,
	woundOf,
} from "./splitFigures";
import { type ILine, MOST_ROWS } from "./splitLines";
import { figuresIn, finenessOf } from "./splitLook";

/** How far a flat figure swings to either side as it turns, in degrees. */
const SWING = 50;

/**
 * Those that are the same from every side: turned, they'd look as if they stood still.
 * So they nod and sway as they go, by so many degrees.
 * A ring, for the same reason, tumbles right over.
 */
const NODDING: TSplitKind[] = ["ball", "vase", "goblet", "pawn"];

const NOD = 24;

export const viewOf = (
	figure: TSplitFigure,
	{ box, flowShift: flow, split }: TPattern,
	lag: number,
) => {
	const [wide, tall] = [box.maxX - box.minX, box.maxY - box.minY];
	const size = figure.size * Math.min(wide, tall);
	const gone = isFlatFigure(figure.figure)
		? SWING * Math.sin(flow * figure.pace * TAU)
		: flow * figure.pace * 360;
	const [nod, sway] = NODDING.includes(figure.figure)
		? [1, 2].map((times) => NOD * Math.sin(flow * figure.pace * times * TAU))
		: [figure.figure === "ring" ? gone : 0, 0];
	const [turn, tilt, angle] = [
		figure.turn + gone + lag,
		-figure.tilt - nod - lag * 0.6,
		figure.angle + sway / 2,
	].map((degrees) => (degrees / 360) * TAU);
	const [[ct, st], [cl, sl], [ca, sa]] = [turn, tilt, angle].map((one) => [
		Math.cos(one),
		Math.sin(one),
	]);
	const warped = (place: TPlace): TPlace => {
		if (split.wring === 0 && split.rippleDepth === 0) {
			return place;
		}

		const [x, y, z] = place;
		const wave = Math.sin((y * split.rippleCount - flow) * TAU);
		const swell = (1 + split.rippleDepth * 0.45 * wave) / (1 + split.rippleDepth * 0.2);
		const wrung = split.wring * Math.PI * y;
		const [c, s] = [Math.cos(wrung) * swell, Math.sin(wrung) * swell];

		return [x * c + z * s, y, z * c - x * s];
	};
	const turnedTo = ([x, y, z]: TPlace): TPlace => {
		const [x1, z1] = [x * ct + z * st, z * ct - x * st];
		const [y2, z2] = [y * cl - z1 * sl, y * sl + z1 * cl];

		return [x1 * ca - y2 * sa, x1 * sa + y2 * ca, z2];
	};
	const FAR = 3.6;
	const middle: TVec = [box.minX + figure.x * wide, box.minY + figure.y * tall];
	const seenAt = (place: TPlace): TPlace => {
		const [x, y, z] = turnedTo(warped(place));
		const near = (FAR / (FAR - z)) * size;

		return [middle[0] + x * near, middle[1] + y * near, z];
	};

	return {
		size,
		middle,
		seenAt,
		onPage: (place: TPlace): TVec => {
			const [x, y] = seenAt(place);

			return [x, y];
		},
		isSeen: ({ facing, placeOf }: ISide) => {
			// Wrung, a solid shows its sides from behind, so all of them are drawn.
			if (!facing || Math.abs(split.wring) > 0.25) {
				return true;
			}

			const [n, at] = [turnedTo(facing), turnedTo(placeOf([0, 0]))];

			return n[0] * -at[0] + n[1] * -at[1] + n[2] * (FAR - at[2]) > 0;
		},
	};
};

type TView = ReturnType<typeof viewOf>;

const NEARNESS_SIDE = 240;

const PATCHES_ROUND = 48;

const PATCHES_ALONG = 90;

/** How far under its own surface a line may seem to lie and still be seen, as a share of a figure. */
const SKIN = 0.005;

export const sightOf = (wound: IWound, { seenAt }: TView): ((place: TPlace) => number) => {
	const along = Math.ceil(PATCHES_ALONG * Math.max(1, wound.length / 1.6));
	const spots = Array.from({ length: (along + 1) * (PATCHES_ROUND + 1) }, (_, i) =>
		seenAt(
			wound.placeOf(
				Math.floor(i / (PATCHES_ROUND + 1)) / along,
				(i % (PATCHES_ROUND + 1)) / PATCHES_ROUND,
			),
		),
	);
	let [left, top] = [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY];
	let [right, foot] = [Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY];

	for (const [x, y] of spots) {
		left = Math.min(left, x);
		right = Math.max(right, x);
		top = Math.min(top, y);
		foot = Math.max(foot, y);
	}

	const step = Math.max(right - left, foot - top, 1e-6) / NEARNESS_SIDE;
	const wide = Math.ceil((right - left) / step) + 2;
	const tall = Math.ceil((foot - top) / step) + 2;
	const nearest = new Float32Array(wide * tall).fill(Number.NEGATIVE_INFINITY);
	const lay = (a: TPlace, b: TPlace, c: TPlace) => {
		const [[ax, ay], [bx, by], [cx, cy]] = [a, b, c].map(([x, y]) => [
			(x - left) / step,
			(y - top) / step,
		]);
		const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);

		if (Math.abs(area) < 1e-9) {
			return;
		}

		const lastX = Math.floor(Math.max(ax, bx, cx));
		const lastY = Math.floor(Math.max(ay, by, cy));

		for (let y = Math.ceil(Math.min(ay, by, cy)); y <= lastY; y++) {
			for (let x = Math.ceil(Math.min(ax, bx, cx)); x <= lastX; x++) {
				const ofB = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / area;
				const ofC = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / area;

				if (ofB >= -1e-6 && ofC >= -1e-6 && ofB + ofC <= 1 + 1e-6) {
					const near = a[2] + (b[2] - a[2]) * ofB + (c[2] - a[2]) * ofC;
					const at = y * wide + x;
					nearest[at] = Math.max(nearest[at], near);
				}
			}
		}
	};

	for (let row = 0; row < along; row++) {
		for (let column = 0; column < PATCHES_ROUND; column++) {
			const at = row * (PATCHES_ROUND + 1) + column;
			const [a, b, c, d] = [at, at + 1, at + PATCHES_ROUND + 1, at + PATCHES_ROUND + 2].map(
				(i) => spots[i],
			);
			lay(a, b, c);
			lay(b, d, c);
		}
	}

	return (place) => {
		const [x, y, near] = seenAt(place);
		const [u, v] = [(x - left) / step, (y - top) / step];
		const column = clamp(Math.floor(u), 0, wide - 2);
		const at = clamp(Math.floor(v), 0, tall - 2) * wide + column;
		// By the farthest of those about it, or a line would be lost where the figure turns away.
		const front = Math.min(
			nearest[at],
			nearest[at + 1],
			nearest[at + wide],
			nearest[at + wide + 1],
		);

		return Math.min(near + SKIN - front, 1);
	};
};

interface IDrawn {
	spots: TVec[];
	isClosed: boolean;
	sight?: number[];
}

export const seenOf = (lines: IDrawn[]): IDrawn[] =>
	lines.flatMap(({ spots, isClosed, sight }): IDrawn[] => {
		if (!sight) {
			return [{ spots, isClosed }];
		}

		if (isClosed) {
			// Half of it in sight is enough, or a figure in few cells would have holes at its edge.
			return sight.filter((one) => one > 0).length * 2 >= sight.length ? [{ spots, isClosed }] : [];
		}

		const runs: TVec[][] = [[]];
		spots.forEach((spot, i) => {
			const [before, here] = [sight[i - 1], sight[i]];

			if (i > 0 && here > 0 !== before > 0) {
				const share = before / (before - here);
				const [from, to] = [spots[i - 1], spot];
				runs[runs.length - 1].push([lerp(from[0], to[0], share), lerp(from[1], to[1], share)]);

				if (here <= 0) {
					runs.push([]);
				}
			}

			if (here > 0) {
				runs[runs.length - 1].push(spot);
			}
		});

		return runs.filter((run) => run.length > 1).map((run) => ({ spots: run, isClosed: false }));
	});

/**
 * A figure's lines on the page, with what has come loose of them in pieces.
 * They're cut where they always are along a line, whichever way the figure is turned.
 * So each piece keeps its own way of going.
 */
export const loosened = (
	lines: ILine[],
	view: TView,
	options: TPattern,
	spacing: number,
	seed: number,
): IDrawn[] => {
	const { split, flowShift } = options;
	const { onPage, middle, size } = view;
	const whole = ({ places, isCell, sight }: ILine): IDrawn => ({
		spots: places.map(onPage),
		isClosed: Boolean(isCell),
		sight,
	});

	if (split.looseShare === 0) {
		return lines.map(whole);
	}

	const way = (split.looseAngle / 360) * TAU;
	const [dx, dy] = [Math.cos(way), Math.sin(way)];
	// All of it is loose at 1, and at the least there is only its farthest edge.
	const from = lerp(0.62, -1.1, split.looseShare);
	const looseAt = ([x, y]: TVec) =>
		smooth((((x - middle[0]) * dx + (y - middle[1]) * dy) / size - from) / 0.55);
	const reach = split.looseReach * size * 0.5;
	const gone = (spots: TVec[], loose: number, line: number, piece: number, isWhole: boolean) => {
		const at = spots[Math.floor(spots.length / 2)];
		const about = isWhole
			? spots.reduce<TVec>(([x, y], [u, v]) => [x + u / spots.length, y + v / spots.length], [0, 0])
			: at;
		const [one, two, three] = [0, 1, 2].map((k) => throwAt(piece, line * 3 + k, seed));
		// The last to be lost shrink away rather than blink out.
		const kept = clamp((three - loose * loose * split.pieceLoss) * 6, 0, 1);

		if (kept === 0) {
			return null;
		}

		const [u, v] = [(about[0] - middle[0]) / size, (about[1] - middle[1]) / size];
		const near = Math.sin(u * 7.3 + 1.3) * Math.cos(v * 6.1 + 0.7) + 0.5 * Math.sin((u + v) * 11);
		const drift = loose * loose;
		const bob = Math.sin((flowShift + one) * TAU) * 0.06;
		const out = drift * reach * (0.25 + two + bob);
		const across = (about[1] - middle[1]) * dx - (about[0] - middle[0]) * dy;
		const aside =
			drift *
				reach *
				(near * 0.35 + (one - 0.5) * 0.7) *
				(1 - 0.6 * Math.max(split.looseGather, 0)) -
			loose * across * split.looseGather * 0.9;
		const spin = drift * split.pieceSpin * (near + (one - 0.5) * 3.4 + bob * 2);
		const [c, s] = [Math.cos(spin), Math.sin(spin)];
		const length = kept * (isWhole ? 1 : 1 - 0.4 * loose);

		return spots.map(([x, y]): TVec => {
			const [px, py] = [(x - about[0]) * length, (y - about[1]) * length];

			return [
				about[0] + px * c - py * s + dx * out - dy * aside,
				about[1] + px * s + py * c + dy * out + dx * aside,
			];
		});
	};
	const long = split.pieceLength * spacing;

	return lines.flatMap((line, which): IDrawn[] => {
		if (line.isCell) {
			const spots = line.places.map(onPage);
			const [a, , b] = spots;
			const loose = looseAt([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
			const moved = loose > 0 ? gone(spots, loose, which, 0, true) : spots;

			return moved ? [{ spots: moved, isClosed: true, sight: line.sight }] : [];
		}

		const drawn: IDrawn[] = [];
		const { sight } = line;
		let run: TVec[] = [];
		let runSight: number[] = [];
		const endRun = () => {
			if (run.length > 1) {
				drawn.push({ spots: run, isClosed: false, sight: sight && runSight });
			}

			run = [];
			runSight = [];
		};
		let piece: TVec[] = [onPage(line.places[0])];
		let pieceSight = [sight?.[0] ?? 1];
		let covered = 0;
		let number = 0;
		const endPiece = () => {
			if (piece.length < 2) {
				return;
			}

			const loose = looseAt(piece[Math.floor(piece.length / 2)]);
			number++;

			if (loose <= 0) {
				const from = run.length > 0 ? 1 : 0;
				run.push(...piece.slice(from));
				runSight.push(...pieceSight.slice(from));

				return;
			}

			endRun();
			const spots = gone(piece, loose, which, number, false);

			if (spots) {
				drawn.push({ spots, isClosed: false, sight: sight && pieceSight });
			}
		};

		for (let i = 1; i < line.places.length; i++) {
			let at = line.places[i - 1];
			let seen = sight?.[i - 1] ?? 1;
			const to = line.places[i];
			const seenNext = sight?.[i] ?? 1;
			let left = Math.hypot(to[0] - at[0], to[1] - at[1], to[2] - at[2]);

			while (covered + left >= long) {
				const share = (long - covered) / left;
				at = [lerp(at[0], to[0], share), lerp(at[1], to[1], share), lerp(at[2], to[2], share)];
				seen = lerp(seen, seenNext, share);
				const cut = onPage(at);
				piece.push(cut);
				pieceSight.push(seen);
				endPiece();
				piece = [cut];
				pieceSight = [seen];
				left -= long - covered;
				covered = 0;
			}

			covered += left;
			piece.push(onPage(to));
			pieceSight.push(seenNext);
		}

		endPiece();
		endRun();

		return drawn;
	});
};

export const slid = (
	lines: IDrawn[],
	{ middle, size }: TView,
	{ split: { slipDistance, slipCount } }: TPattern,
	seed: number,
): IDrawn[] => {
	if (slipDistance === 0) {
		return lines;
	}

	const tall = size / slipCount;
	const sliceAt = (y: number) => Math.floor((y - middle[1]) / tall + slipCount / 2);
	const movedAt = (slice: number) => (throwAt(slice, 9, seed) - 0.5) * slipDistance * size * 1.2;
	const moved = ([x, y]: TVec, slice: number): TVec => [x + movedAt(slice), y];

	return lines.flatMap(({ spots, isClosed }): IDrawn[] => {
		if (isClosed) {
			const slice = sliceAt((spots[0][1] + spots[2][1]) / 2);

			return [{ spots: spots.map((spot) => moved(spot, slice)), isClosed }];
		}

		const runs: TVec[][] = [];
		let slice = sliceAt(spots[0][1]);
		let run = [moved(spots[0], slice)];

		for (let i = 1; i < spots.length; i++) {
			const [from, to] = [spots[i - 1], spots[i]];
			const next = sliceAt(to[1]);

			while (slice !== next) {
				const way = Math.sign(next - slice);
				const cutY = middle[1] + (slice + (way > 0 ? 1 : 0) - slipCount / 2) * tall;
				const share = clamp((cutY - from[1]) / (to[1] - from[1]), 0, 1);
				const cut: TVec = [lerp(from[0], to[0], share), cutY];
				run.push(moved(cut, slice));
				runs.push(run);
				slice += way;
				run = [moved(cut, slice)];
			}

			run.push(moved(to, slice));
		}

		runs.push(run);

		return runs.map((one) => ({ spots: one, isClosed: false }));
	});
};

/** How far apart a figure's lines can be at the closest, as a share of it. */
export const closestOf = (figure: TSplitFigure) =>
	Math.max(1, (woundOf(figure)?.length ?? 0) / 1.4) / MOST_ROWS;

/** The line spacing under which no figure gets any finer. */
export const finestSplitSize = (options: TPattern) =>
	Math.min(
		...figuresIn(options).map(
			(figure) =>
				(viewOf(figure, options, 0).size * closestOf(figure)) /
				(figure.lineScale * finenessOf(figure.figure)),
		),
	);
