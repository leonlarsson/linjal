import { curveLength, partOfCurve, pointOnCurve, type TCurve } from "#/doc/geometry/bezier";
import type { IPiece } from "#/doc/patterns/oneLine/lineAmounts";
import {
	clamp,
	cross,
	distance,
	type IBounds,
	lerp,
	lerpVec,
	seededRandom,
	type TVec,
} from "#/lib/math";

import { type TPattern } from "../patternSchema";

import { MOST_STOPS } from "./lineAmounts";
import { bendsOf, type IBend } from "./lineBends";
import { amountsOf, carriedBy, type ICarried, wayAt } from "./lineCarried";
import { measureRooms } from "./lineRooms";
import { gridFor, type IStop, ROUTES, refinedRoute, turnedRoute } from "./oneLineRoutes";

/**
 * Where the line of One line lies on the page.
 * How it's drawn is in `patternOneLine.ts`.
 */

/** The most squares the line comes by, however fine it's asked for: past it, it's slow to make. */
export const MOST_SQUARES = 5200;

export interface IOneLine {
	pieces: IPiece[];
	length: number;
	isClosed: boolean;
	/** A square's side in the coarse grid, in px. */
	square: number;
	/** How much of the room its pieces say is there both ways, where it's a square's and not measured. */
	roomShare: number;
	/** How much smaller than that the smallest it comes by is, as a share. */
	finest: number;
	squares: number;
}

/** The box the line fills: the picture's, less the ground left bare round it. */
export const boxOfLine = ({ box, oneLine }: TPattern): IBounds => {
	const room = oneLine.inset * Math.min(box.maxX - box.minX, box.maxY - box.minY);

	return {
		minX: box.minX + room,
		minY: box.minY + room,
		maxX: box.maxX - room,
		maxY: box.maxY - room,
	};
};

export const styleOf = ({ variant }: Pick<TPattern, "variant">) =>
	ROUTES[variant] ? variant : "folded";

/** The styles that run as much down as across, so there's no choosing which comes first. */
const RUNS_EVERY_WAY = ["wander", "spiral"];

/** The way it goes, in squares, and how many of them there are across and down. */
export const wayOf = (options: TPattern) => {
	const { seed, stray, count, oneLine } = options;
	const box = boxOfLine(options);
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const style = ROUTES[styleOf(options)];
	const size = Math.max(options.size, Math.sqrt((width * height) / MOST_SQUARES), 2);
	const { columns, rows } = gridFor(width, height, size, style, count);
	const runsDown = oneLine.runsDown && !RUNS_EVERY_WAY.includes(styleOf(options));
	const random = seededRandom(seed * 4787 + 19);
	const route = turnedRoute(
		style.routeFor({
			columns: runsDown ? rows : columns,
			rows: runsDown ? columns : rows,
			seed,
			stray,
			count,
		}),
		columns,
		rows,
		{ flipsX: random() < 0.5, flipsY: random() < 0.5, isOnItsSide: runsDown },
	);
	const [w, h] = [width / columns, height / rows];
	const finer = amountsOf(options, box)
		.filter(({ focus }) => focus.detail > 0)
		.map(({ focus, amountAt }) => ({ detail: focus.detail, amountAt }));
	const depth = Math.max(0, ...finer.map(({ detail }) => detail));
	/** How fine it should be at most in a square and `around` it, asked at a few places each way. */
	const finerBy = (shapes: typeof finer) => (stop: IStop, level: number) => {
		const { x, y, size: side } = stop;
		const asks = (reach: number, places: number, wanted: number) =>
			shapes.some(({ detail, amountAt }) => {
				for (let i = 0; i < places * places && wanted <= detail; i++) {
					const [sx, sy] = [
						x + ((i % places) / (places - 1) - 0.5) * reach * side,
						y + (Math.floor(i / places) / (places - 1) - 0.5) * reach * side,
					];

					if (amountAt([box.minX + sx * w, box.minY + sy * h]) * detail >= wanted - 0.5) {
						return true;
					}
				}

				return false;
			});

		// A square beside one that's made finer twice over is made finer once, so it goes by steps.
		return asks(0.86, 3, level) || asks(2.6, 5, level + 1);
	};
	// Where that comes to more than it can hold, the shapes added last give way.
	// So one put there first looks the same whatever is added after it.
	let [fine, held] = [route, finer];

	for (let deep = 1; deep <= depth; deep++) {
		for (let whole = held.length; whole >= 0; whole--) {
			const shapes = held.map((one, i) =>
				i < whole ? one : { ...one, detail: Math.min(one.detail, deep - 1) },
			);
			const next = refinedRoute(route, deep, finerBy(shapes), seed);

			if (next.stops.length <= MOST_STOPS || whole === 0) {
				[fine, held] = [next.stops.length <= MOST_STOPS ? next : fine, shapes];
				break;
			}
		}
	}

	return { route: fine, columns, rows, box };
};

/** The whole line as it lies on the page. */
export const lineOf = (options: TPattern): IOneLine => {
	const { oneLine } = options;
	const { route, columns, rows, box } = wayOf(options);
	const [w, h] = [(box.maxX - box.minX) / columns, (box.maxY - box.minY) / rows];
	const carry = carriedBy(options, box, oneLine.focuses);
	const fit = columns / (columns + oneLine.zigzag * 0.5);
	const placeOf = ([x, y]: TVec): TVec => [
		box.minX + ((x - columns / 2) * fit + columns / 2) * w,
		box.minY + y * h,
	];
	const carriedTo = (at: TVec): ICarried => {
		const [x, y] = placeOf(at);

		return carry ? carry(x, y) : { at: [x, y], across: [1, 0], down: [0, 1] };
	};
	const side = Math.sqrt(w * h);
	const finest = route.stops.reduce((least, { size }) => Math.min(least, size), 1);
	const pieces: IPiece[] = [];
	let length = 0;
	/** The part of a bend between two shares of it, as a piece of the line. */
	const add = (bend: IBend, from: number, to: number) => {
		const curve = partOfCurve(bend.curve, from, to);
		const asDrawn = (at: TVec, to: TVec, share: number) => {
			const { at: spot, across, down } = carriedTo(at);
			const page: TVec = [to[0] * w * fit, to[1] * h];
			const way: TVec = [
				across[0] * page[0] + down[0] * page[1],
				across[1] * page[0] + down[1] * page[1],
			];
			const far = Math.hypot(way[0], way[1]) / (Math.hypot(page[0], page[1]) || 1);
			const size = lerp(...bend.sizes, share) * side;

			return { spot, way, room: (Math.abs(cross(across, down)) / (far || 1)) * size };
		};
		const [p0, p1, p2, p3] = curve;
		const a = asDrawn(p0, [p1[0] - p0[0], p1[1] - p0[1]], from);
		const b = asDrawn(p3, [p3[0] - p2[0], p3[1] - p2[1]], to);
		const between = carry
			? asDrawn(
					pointOnCurve(curve, 0.5),
					[p3[0] + p2[0] - p1[0] - p0[0], p3[1] + p2[1] - p1[1] - p0[1]],
					(from + to) / 2,
				).room
			: (a.room + b.room) / 2;
		const isStraight = bend.isStraight && !carry;
		const drawn: TCurve = isStraight
			? [a.spot, a.spot, b.spot, b.spot]
			: [
					a.spot,
					[a.spot[0] + a.way[0], a.spot[1] + a.way[1]],
					[b.spot[0] - b.way[0], b.spot[1] - b.way[1]],
					b.spot,
				];
		const long = curveLength(drawn);

		if (long < 1e-6) {
			return;
		}

		pieces.push({
			curve: drawn,
			isStraight,
			length: long,
			from: length,
			rooms: [a.room, between, b.room],
			places: [placeOf(curve[0]), placeOf(curve[3])],
			startsSharp: bend.startsSharp && from === 0,
		});
		length += long;
	};

	for (const bend of bendsOf(route, oneLine)) {
		const [start, , , end] = bend.curve;
		const own = Math.max(Math.min(...bend.sizes), 0.5) * (carry ? 1 : 2);
		const parts =
			carry || (finest < 1 && bend.isStraight)
				? Math.max(Math.ceil(distance(start, end) / own - 1e-6), 1)
				: 1;

		for (let part = 0; part < parts; part++) {
			add(bend, part / parts, (part + 1) / parts);
		}
	}

	const isMeasured = carry !== null || finest < 1;

	if (isMeasured) {
		measureRooms(pieces, box, { length, isClosed: route.isClosed, isBent: carry !== null });
	}

	return {
		pieces,
		length,
		isClosed: route.isClosed,
		square: side,
		roomShare: isMeasured ? 1 : Math.min(w * fit, h) / side,
		finest,
		squares: route.stops.length,
	};
};

/** How much room a piece has at a share of the way along it: a curve through the three known. */
export const roomAt = ({ rooms: [from, middle, to] }: IPiece, t: number) =>
	from * (1 - t) * (1 - 2 * t) + middle * 4 * t * (1 - t) + to * t * (2 * t - 1);

/** Where on the page a place along the line is, which way the line goes on there, and its room. */
export const spotAlong = ({ pieces }: IOneLine, far: number) => {
	const piece =
		pieces.find(({ from, length }) => far <= from + length + 1e-6) ?? pieces[pieces.length - 1];
	const t = clamp((far - piece.from) / piece.length, 0, 1);
	const share = far / (pieces[pieces.length - 1].from + pieces[pieces.length - 1].length);

	return {
		at: pointOnCurve(piece.curve, t),
		out: wayAt(piece, t),
		room: roomAt(piece, t),
		place: lerpVec(piece.places[0], piece.places[1], t),
		share,
	};
};
