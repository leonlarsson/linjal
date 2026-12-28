import { lightnessOf } from "#/lib/color";
import { clamp, degToRad, mod, TAU, type TVec } from "#/lib/math";

import type { TPattern } from "../patternSchema";
import { atShareOf, MOST_CELLS, markColorsOf } from "../shared/parts";
import { bentPlace, bentTo } from "../shared/warps";

import {
	CLOSE_ENOUGH,
	type IInked,
	type ILoop,
	type IPiece,
	type ISheet,
	isInBox,
} from "./opArtFigures";

/**
 * Op art's tunnels: a checkerboard rolled up round each tunnel's far end, its squares ever smaller
 * towards it. With several, the squares run round all of them far out, and part in between into those of
 * each: the board is laid out by how near a place is to every end at once (the sum of the logs
 * of how far off they are) and by which way it lies from them, as one complex number, so every
 * square stays square. Several places on the page then share one on the board, one round each end,
 * and a square's outline is followed from corner to corner to stay on the same one.
 */

/** A place on the page less any end's, or one on the board: across and down, or out and round. */
type TComplex = TVec;

const times = ([a, b]: TComplex, [c, d]: TComplex): TComplex => [a * c - b * d, a * d + b * c];
const over = ([a, b]: TComplex, [c, d]: TComplex): TComplex => {
	const size = c * c + d * d || 1e-12;

	return [(a * c + b * d) / size, (b * c - a * d) / size];
};
const logOf = ([a, b]: TComplex): TComplex => [
	Math.log(Math.hypot(a, b) || 1e-12),
	Math.atan2(b, a),
];

/** Where on the board a place is, but for how many times round. */
const boardAt = (ends: TVec[], [x, y]: TVec): TComplex =>
	ends.reduce<TComplex>(
		(sum, [ex, ey]) => {
			const [out, round] = logOf([x - ex, y - ey]);

			return [sum[0] + out, sum[1] + round];
		},
		[0, 0],
	);

/** How far on the page a small step on the board goes at a place: the step over how the board runs there. */
const stepAt = (ends: TVec[], [x, y]: TVec, step: TComplex): TComplex => {
	const slope: TComplex = [0, 0];

	for (const [ex, ey] of ends) {
		const one = over([1, 0], [x - ex, y - ey]);
		slope[0] += one[0];
		slope[1] += one[1];
	}

	return over(step, slope);
};

/**
 * The place on from one, on the same turn round, by small steps each put right after. Midway
 * between ends two turns meet and the way on parts: the nearer to that, the smaller the steps, or
 * it would come out on the other one. All in plain numbers, since it's run several times for every
 * side of every square.
 */
const followed = (ends: TVec[], from: TVec, to: TComplex): TVec => {
	let [x, y] = from;

	for (let i = 0; i < 90; i++) {
		let nowOut = 0;
		let nowRound = 0;
		let slopeX = 0;
		let slopeY = 0;
		let bendX = 0;
		let bendY = 0;

		for (const [ex, ey] of ends) {
			const dx = x - ex;
			const dy = y - ey;
			nowOut += Math.log(Math.hypot(dx, dy) || 1e-12);
			nowRound += Math.atan2(dy, dx);
			const size = dx * dx + dy * dy || 1e-12;
			const oneX = dx / size;
			const oneY = -dy / size;
			slopeX += oneX;
			slopeY += oneY;
			bendX -= oneX * oneX - oneY * oneY;
			bendY -= oneX * oneY + oneY * oneX;
		}

		// What's left to go on the board, the short way round.
		const out = to[0] - nowOut;
		const round = mod(to[1] - nowRound + Math.PI, TAU) - Math.PI;
		const left = Math.hypot(out, round);

		if (left < 1e-10) {
			break;
		}

		const steep = slopeX ** 2 + slopeY ** 2;
		const safe = (0.3 * steep) / (Math.hypot(bendX, bendY) || 1e-12);
		const by = Math.min(1, Math.max(safe, 1e-7) / left);
		const size = slopeX * slopeX + slopeY * slopeY || 1e-12;
		x += (out * by * slopeX + round * by * slopeY) / size;
		y += (round * by * slopeX - out * by * slopeY) / size;
	}

	return [x, y];
};

/** Every place on the page that lies at one of the board, one for each end, from a guess of them. */
const placesAt = (ends: TVec[], [out, round]: TComplex, guess: TVec[]): TVec[] => {
	const size = Math.exp(out);
	const target: TComplex = [size * Math.cos(round), size * Math.sin(round)];
	const places = guess.map((one): TVec => [...one]);

	for (let turn = 0; turn < 60; turn++) {
		let moved = 0;
		places.forEach((place, i) => {
			const product = ends.reduce<TComplex>(
				(all, [x, y]) => times(all, [place[0] - x, place[1] - y]),
				[1, 0],
			);
			const apart = places.reduce<TComplex>(
				(all, [x, y], k) => (k === i ? all : times(all, [place[0] - x, place[1] - y])),
				[1, 0],
			);
			const [dx, dy] = over([product[0] - target[0], product[1] - target[1]], apart);
			places[i] = [place[0] - dx, place[1] - dy];
			moved = Math.max(moved, Math.hypot(dx, dy));
		});

		if (moved < 1e-9) {
			break;
		}
	}

	return places;
};

/**
 * Where an end goes that's to have room between it and those there already: where it is, right
 * beside the one it's too near, or else on the first place found round that, ever farther out.
 */
const clearOf = (ends: TVec[], end: TVec, least: number): TVec => {
	const roomAt = ([x, y]: TVec) => Math.min(...ends.map(([ex, ey]) => Math.hypot(x - ex, y - ey)));
	const isClear = (at: TVec) => roomAt(at) > least * 0.999;
	const near = ends.find(([x, y]) => Math.hypot(end[0] - x, end[1] - y) < least);

	if (!near || isClear(end)) {
		return end;
	}

	const way = Math.atan2(end[1] - near[1], end[0] - near[0]);

	// Each turned on from the last by the golden angle; few ends can't fill so much room.
	for (let i = 0; i < 200; i++) {
		const [out, round] = [least * (1 + i * 0.05), way + i * 2.4];
		const at: TVec = [near[0] + Math.cos(round) * out, near[1] + Math.sin(round) * out];

		if (isClear(at)) {
			return at;
		}
	}

	return end;
};

/** How small a square may get, in px, before the rest of the way in is one hole. */
const SMALLEST = 2.2;
/** How far a tunnel goes in, about, as the log of how much smaller it ends than it starts. */
const LEVELS = 4.2;
/** Into how many halves of halves a side is cut at most, and how many more right where the way parts. */
const MOST_HALVINGS = 6;
const MORE_HALVINGS = 6;
/** How far inside its square an outline runs, as a share of it, so none goes right through where the way parts. */
const JUST_INSIDE = 5e-5;

/** Where a place comes to lie on the page, and what becomes of a step from it. */
interface ITunnelSpot {
	at: TVec;
	stepOf: (step: TVec) => TVec;
}

/** Where a side of a square starts or ends: the place, and where that comes to lie. */
interface ISideEnd {
	place: TVec;
	spot: ITunnelSpot;
}

/** The squares of every tunnel, and the hole each ends in; null where there's no tunnel. */
export const tunnelIn = (
	{ box, opArt, size, angle, flowShift, colors }: TPattern,
	sheet: ISheet,
	turns: number,
): IInked[] | null => {
	if (opArt.tunnels.length === 0) {
		return null;
	}

	// In shares of half the shorter side, so no number gets out of hand, and from the picture's middle.
	const [middleX, middleY] = [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2];
	const unit = Math.min(box.maxX - box.minX, box.maxY - box.minY) / 2;
	const count = opArt.tunnels.length;
	// So many squares round each that those halfway out are the size asked for.
	const often = 2 * turns;
	// A square's area goes by the square of its size, so each tunnel's squares go by this one's. It
	// goes by how many ends there are, never where: moving one mustn't lay the board anew.
	const most = Math.sqrt((MOST_CELLS * 2 * TAU) / (LEVELS * count));
	const around =
		clamp(Math.round((TAU * unit * 0.5) / size / often), 1, Math.floor(most / often)) * often;
	const cell = TAU / around;
	const hole = (SMALLEST * around) / TAU / unit;
	const ends: TVec[] = [];

	for (const { x, y } of opArt.tunnels) {
		// Where the warps carry what comes to lie there, so its hole is where it was put.
		const [px, py] = bentTo(sheet.bends, ...atShareOf(box, [x, y]), true);
		ends.push(clearOf(ends, [(px - middleX) / unit, (py - middleY) / unit], hole * 4));
	}

	const placeAt = ([x, y]: TVec) => bentTo(sheet.bends, x * unit + middleX, y * unit + middleY);
	const spotAt = ([x, y]: TVec): ITunnelSpot => {
		const [atX, atY] = [x * unit + middleX, y * unit + middleY];
		const [px, py, xu, yu, xv, yv] = bentPlace(sheet.bends, atX, atY);

		return {
			at: [px, py] as TVec,
			stepOf: ([dx, dy]: TVec): TVec => [(xu * dx + xv * dy) * unit, (yu * dx + yv * dy) * unit],
		};
	};
	/**
	 * A side of a square, from a place on the page along the board, into `pieces`, and the place it
	 * ends at, with where that comes to lie, which the next side starts from.
	 */
	const sideOf = (
		pieces: IPiece[],
		{ place: from, spot: start }: ISideEnd,
		a: TComplex,
		b: TComplex,
		halvings = MOST_HALVINGS,
	): ISideEnd => {
		const half: TComplex = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
		const middle = followed(ends, from, half);
		const end = followed(ends, middle, b);
		const third: TComplex = [(b[0] - a[0]) / 3, (b[1] - a[1]) / 3];
		const [mid, stop] = [placeAt(middle), spotAt(end)];
		const out = start.stepOf(stepAt(ends, from, third));
		const into = stop.stepOf(stepAt(ends, end, [-third[0], -third[1]]));
		const offOn = (axis: 0 | 1) =>
			(start.at[axis] + stop.at[axis]) / 2 + ((out[axis] + into[axis]) * 3) / 8 - mid[axis];
		// Where the way parts the board all but stands still, and a step on it goes off anywhere.
		const reach = Math.hypot(stop.at[0] - start.at[0], stop.at[1] - start.at[1]);
		const isLost = Math.max(Math.hypot(...out), Math.hypot(...into)) > reach;
		const isClose = Math.hypot(offOn(0), offOn(1)) < CLOSE_ENOUGH;
		const isTiny = halvings <= 0 && reach < CLOSE_ENOUGH * 10;

		if (isLost ? isTiny || halvings === -MORE_HALVINGS : isClose || halvings <= 0) {
			pieces.push({ to: stop.at, handles: isLost ? null : [out, into] });

			return { place: end, spot: stop };
		}

		const halfway = sideOf(pieces, { place: from, spot: start }, a, half, halvings - 1);

		return sideOf(pieces, halfway, half, b, halvings - 1);
	};
	// How deep each hole starts on the board, and how far out the box's corners lie.
	const depths = ends.map((end, i) =>
		ends.reduce(
			(sum, [x, y], k) =>
				k === i ? sum : sum + Math.log(Math.max(Math.hypot(end[0] - x, end[1] - y), hole)),
			Math.log(hole),
		),
	);
	const { shown } = sheet;
	const furthest = Math.max(
		...[shown.minX, shown.maxX].flatMap((x) =>
			[shown.minY, shown.maxY].map((y) => boardAt(ends, [x / unit, y / unit])[0]),
		),
	);
	// It's dark down there: in ink, or as the ground is where that's the darker.
	const hasDarkInk = lightnessOf(markColorsOf(colors)[0]) < lightnessOf(colors[0]);
	// Never laid out from where the way parts between two ends, though a corner there would look the
	// neatest: every square would then whirl round as one of them is moved.
	const turned = degToRad(angle) * count;
	const gone = (flowShift - Math.floor(flowShift)) * often;
	const small = Math.sqrt(Math.min(opArt.inkShare * 2, 1));
	const wide = opArt.inkShare > 0.5 ? (1 + Math.sqrt(2 * opArt.inkShare - 1)) / 2 : 0.5;
	const inset = Math.max(((1 - small) * cell) / 2, cell * JUST_INSIDE);
	const lineAt = (k: number) => (Math.floor(k / 2) * 2 + mod(k, 2) * wide * 2) * cell;
	const outAt = (k: number) => lineAt(k) + gone * cell;
	const nearestTo = ([x, y]: TVec, places: TVec[]) =>
		places.reduce(
			(best, [px, py], i) =>
				Math.hypot(px - x, py - y) < Math.hypot(places[best][0] - x, places[best][1] - y)
					? i
					: best,
			0,
		);
	/** The hole a tunnel ends in: a disk just wide enough to meet the squares round it. */
	const holeAt = (end: TVec): IInked => {
		const onRim = (i: number) => {
			const [x, y] = [Math.cos((i * TAU) / 8), Math.sin((i * TAU) / 8)];
			const spot = spotAt([end[0] + x * hole, end[1] + y * hole]);
			// A curve's handles for an eighth of a circle.
			const by = hole * (4 / 3) * Math.tan(TAU / 32);

			return { at: spot.at, on: spot.stepOf([-y * by, x * by]) };
		};
		const pieces = Array.from({ length: 8 }, (_, i): IPiece => {
			const [from, to] = [onRim(i), onRim(i + 1)];

			return { to: to.at, handles: [from.on, [-to.on[0], -to.on[1]]] };
		});

		// Over the squares, which its rim runs across.
		return { loop: null, over: { start: onRim(0).at, pieces }, turn: 0, middle: placeAt(end) };
	};
	const inked: IInked[] = [];
	const deepest = Math.min(...depths);
	const last = Math.ceil((furthest - gone * cell) / cell) + 1;
	const first = Math.floor((deepest - gone * cell) / cell) - 2;

	for (let j = 0; j < around; j++) {
		// Far out they lie evenly round the middle of them all.
		const size = Math.exp(outAt(last) / count);
		let guess = ends.map((_, i): TVec => {
			const round = (lineAt(j) + turned + TAU * i) / count + 0.01;

			return [size * Math.cos(round), size * Math.sin(round)];
		});

		for (let k = last; k >= first; k--) {
			const [round, nextRound] = [lineAt(j) + inset + turned, lineAt(j + 1) - inset + turned];
			const [out, nextOut] = [outAt(k) + inset, outAt(k + 1) - inset];
			// From the outer corner in, so a square cut short by its hole starts where there's page.
			const places = placesAt(ends, [nextOut, round], guess);
			guess = places;

			if (mod(j + k, 2) === 1) {
				continue;
			}

			const isTaken = places.map(() => false);
			places.forEach((place, i) => {
				if (isTaken[i]) {
					return;
				}

				const near = nearestTo(place, ends);
				const isIn = Math.hypot(place[0] - ends[near][0], place[1] - ends[near][1]) < hole * 3;
				const from = isIn ? Math.max(out, depths[near]) : out;

				if (from >= nextOut) {
					return;
				}

				const corners: TComplex[] = [
					[nextOut, round],
					[nextOut, nextRound],
					[from, nextRound],
					[from, round],
				];
				const pieces: IPiece[] = [];
				const start: ISideEnd = { place, spot: spotAt(place) };
				let at = start;
				let middle: TVec = [0, 0];

				// Round a place between two ends a square goes round twice before it's back at its start.
				for (let lap = 0; lap < count; lap++) {
					isTaken[nearestTo(at.place, places)] = true;
					corners.forEach((corner, c) => {
						if (lap === 0) {
							middle = [middle[0] + at.place[0] / 4, middle[1] + at.place[1] / 4];
						}

						at = sideOf(pieces, at, corner, corners[(c + 1) % 4]);
					});

					if (isTaken[nearestTo(at.place, places)]) {
						break;
					}
				}

				const loop: ILoop = { start: start.spot.at, pieces };

				if (isInBox(loop, box)) {
					inked.push({
						loop,
						turn: mod(Math.floor(j / 2) + Math.floor(k / 2), turns),
						middle: placeAt(middle),
					});
				}
			});
		}
	}

	return hasDarkInk ? [...inked, ...ends.map(holeAt)] : inked;
};
