import { curveLength, partOfCurve, pointOnCurve, type TCurve } from "#/doc/geometry/bezier";
import { lightnessOf } from "#/lib/color";
import {
	clamp,
	cross,
	degToRad,
	distance,
	type IBounds,
	lerp,
	lerpVec,
	mod,
	seededRandom,
	type TVec,
} from "#/lib/math";

import { noiseField, type TPatternOptions, throwOfId } from "../shared/parts";

import {
	gridFor,
	type IRoute,
	type IStop,
	ROUTES,
	refinedRoute,
	turnedRoute,
} from "./oneLineRoutes";

/**
 * Where the line of One line lies on the page: its way over the grid
 * (`patternOneLineRoutes.ts`), made finer where a shape in the picture asks for it, its turns
 * rounded and the whole of it bent by what pulls and sways it. How it's drawn is in
 * `patternOneLine.ts`.
 */

type TOneLine = TPatternOptions["oneLine"];
export type TFocus = TOneLine["focuses"][number];

/** The most squares the line comes by, however fine it's asked for: past it, it's slow to make. */
export const MOST_SQUARES = 5200;
/** The most with what's finer in places, which a deep focus could otherwise make sixty times as many. */
const MOST_STOPS = 12000;

/* ------------------------------- the shapes in the picture ------------------------------- */

/** How far a place is outside a shape's edge (below 0, inside), the shape about 1 from its middle. */
const outsideOf = (shape: TFocus["shape"], x: number, y: number): number => {
	const far = Math.hypot(x, y);

	switch (shape) {
		case "ring":
			return Math.abs(far - 0.76) - 0.24;
		case "moon":
			return Math.max(far - 1, 0.86 - Math.hypot(x - 0.5, y + 0.1));
		case "band":
			return Math.abs(y) - 0.5;
		case "heart": {
			const px = Math.abs(x) * 0.62;
			// Its cleft goes deep: drawn by a line and not an edge, a shallow one is lost.
			const cleft = 0.13 * Math.max(1 - px / 0.26, 0) ** 2;
			const py = 0.56 - y * 0.62 + cleft * clamp(0.5 - y, 0, 1);

			if (py + px > 1) {
				return (Math.hypot(px - 0.25, py - 0.75) - Math.SQRT2 / 4) / 0.62;
			}

			const low = 0.5 * Math.max(px + py, 0);
			const near = Math.min(Math.hypot(px, py - 1), Math.hypot(px - low, py - low));

			return (near * Math.sign(px - py)) / 0.62;
		}
		case "star": {
			// Folded into one tenth of it: from a tip to the corner beside it.
			const turn = mod(Math.atan2(x, -y) + Math.PI / 5, (2 * Math.PI) / 5) - Math.PI / 5;
			const [px, py] = [far * Math.abs(Math.sin(turn)), far * Math.cos(turn)];
			const [tip, dent]: TVec[] = [
				[0, 1.06],
				[0.46 * Math.sin(Math.PI / 5), 0.46 * Math.cos(Math.PI / 5)],
			];
			const [ex, ey] = [dent[0] - tip[0], dent[1] - tip[1]];
			const along = clamp(((px - tip[0]) * ex + (py - tip[1]) * ey) / (ex * ex + ey * ey), 0, 1);
			const off = Math.hypot(px - tip[0] - ex * along, py - tip[1] - ey * along);

			return ex * (py - tip[1]) - ey * (px - tip[0]) > 0 ? off : -off;
		}
		default:
			return far - 1;
	}
};

export const smoothStep = (t: number) => {
	const held = clamp(t, 0, 1);

	return held * held * (3 - 2 * held);
};

/**
 * How much a place on the page is in a shape: 0 outside it, 1 well inside, by what it looks like.
 * A ball is drawn by its dark side, or on a dark `ground`, where the line is the light, by its lit one.
 */
export const amountIn = (focus: TFocus, box: IBounds, seed: number, ground: string) => {
	const isNight = lightnessOf(ground) < 0.5;
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const middle: TVec = [box.minX + focus.x * width, box.minY + focus.y * height];
	const reach = Math.max((focus.size * Math.min(width, height)) / 2, 1);
	const [cos, sin] = [Math.cos(degToRad(-focus.turn)), Math.sin(degToRad(-focus.turn))];
	const placeOf = ([x, y]: TVec): TVec => {
		const [dx, dy] = [(x - middle[0]) / reach, (y - middle[1]) / reach];

		return [dx * cos - dy * sin, dx * sin + dy * cos];
	};

	if (focus.shape === "hills") {
		const land = noiseField(seed + 211 + throwOfId(focus.id) * 1013, reach * 1.1, 0);
		const edge = 0.02 + focus.softness * 0.3;

		return ([x, y]: TVec) => smoothStep((land(x - middle[0], y - middle[1]) - 0.52) / edge + 0.5);
	}

	if (focus.shape === "ball") {
		return (at: TVec) => {
			const [x, y] = placeOf(at);
			const far = Math.hypot(x, y);
			// Lit from the upper left, and a little light back from below on its dark side.
			const up = Math.sqrt(Math.max(1 - far * far, 0));
			const lit = Math.max(-x * 0.5 - y * 0.56 + up * 0.66, 0);
			const back = Math.max(x * 0.62 + y * 0.66 - up * 0.2, 0) ** 3 * 0.55;
			const edge = Math.max(focus.softness * 0.9, 1e-6);
			const much = isNight ? lit * 1.05 + back : 1 - lit * 0.8 - back;

			return clamp(much, 0.3, 1) * smoothStep((1 - far) / edge + (far <= 1 ? 0.5 : 0));
		};
	}

	const edge = Math.max(focus.softness * 1.4, 1e-6);

	return (at: TVec) => {
		const [x, y] = placeOf(at);

		return smoothStep(0.5 - outsideOf(focus.shape, x, y) / edge);
	};
};

/* ---------------------------------- the way it goes ---------------------------------- */

/** A cubic curve in squares, with how large the squares are where it starts and ends. */
interface IBend {
	curve: TCurve;
	isStraight: boolean;
	sizes: [number, number];
	/** Whether it starts at a corner that isn't rounded. */
	startsSharp: boolean;
}

/** A place the line turns at, or its end. */
interface ICorner {
	at: TVec;
	size: number;
}

const straightOf = (a: TVec, b: TVec): TCurve => [a, lerpVec(a, b, 1 / 3), lerpVec(a, b, 2 / 3), b];

/** Every other row shifted a quarter of a square each way, and whatever lies between by as much. */
const shiftedRow = (y: number, zigzag: number) => {
	const up = mod(y - 0.5, 2);

	return (up < 1 ? up * 2 - 1 : 3 - up * 2) * 0.25 * zigzag;
};

/**
 * How far from each corner its round starts, in squares: what's asked for, as much as the way to
 * the next corners leaves room for, and no further round than the corner nested inside it by a
 * square, so lines that turn side by side keep their distance all the way round.
 */
const roundsOf = (corners: ICorner[], isClosed: boolean, roundness: number): number[] => {
	const count = corners.length;
	const keyOf = (x: number, y: number) => Math.round(x * 64) * 65536 + Math.round(y * 64);
	const byPlace = new Map<number, number>();

	if (roundness > 1) {
		corners.forEach(({ at }, i) => {
			byPlace.set(keyOf(...at), i);
		});
	}

	const ways = corners.map(({ at }, i): [TVec, TVec, number] | null => {
		if (!isClosed && (i === 0 || i === count - 1)) {
			return null;
		}

		const [before, after] = [corners[mod(i - 1, count)].at, corners[(i + 1) % count].at];
		const [back, on] = [distance(at, before), distance(at, after)];

		return [
			[(before[0] - at[0]) / back, (before[1] - at[1]) / back],
			[(after[0] - at[0]) / on, (after[1] - at[1]) / on],
			Math.min(back, on) / 2,
		];
	});
	const found = new Array<number>(count).fill(-1);
	const isSame = (a: TVec, b: TVec) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) < 1e-6;
	const innerOf = (i: number): number => {
		const way = ways[i];
		const { at, size } = corners[i];

		if (!way) {
			return -1;
		}

		const [back, on] = way;
		const inner = byPlace.get(
			keyOf(at[0] + (back[0] + on[0]) * size, at[1] + (back[1] + on[1]) * size),
		);
		const other = inner === undefined ? null : ways[inner];

		return inner !== undefined &&
			other &&
			corners[inner].size === size &&
			((isSame(other[0], back) && isSame(other[1], on)) ||
				(isSame(other[0], on) && isSame(other[1], back)))
			? inner
			: -1;
	};
	const roundAt = (first: number): number => {
		// From the outermost corner in, then back out: a spiral nests them as deep as it's wide.
		const chain: number[] = [];

		for (let i = first; i >= 0 && found[i] < 0; i = roundness > 1 ? innerOf(i) : -1) {
			chain.push(i);
			found[i] = 0;
		}

		for (const i of chain.reverse()) {
			const way = ways[i];

			if (!way) {
				continue;
			}

			const { size } = corners[i];
			const inner = roundness > 1 ? innerOf(i) : -1;
			const most = roundness > 1 ? (inner >= 0 ? found[inner] + size : size) : size / 2;
			found[i] = Math.min((roundness * size) / 2, way[2], most);
		}

		return found[first];
	};

	return corners.map((_, i) => (found[i] >= 0 ? found[i] : roundAt(i)));
};

/** How many times as wide as the tightest turn the widest one can open out. */
const WIDEST_ROUND = 8;

/** A route as straight runs and rounded turns, in squares. */
const bendsOf = (
	{ stops, isClosed }: IRoute,
	{ roundness: asked, zigzag }: Pick<TOneLine, "roundness" | "zigzag">,
): IBend[] => {
	// Half of it rounds the tightest turns all the way, the other half opens out the wider ones.
	const roundness = asked <= 0.5 ? asked * 2 : 1 + (asked - 0.5) * 2 * (WIDEST_ROUND - 1);
	const spots = stops.map(({ x, y, size }) => ({
		at: [x + (zigzag > 0 ? shiftedRow(y, zigzag) : 0), y] as TVec,
		size,
	}));
	const count = spots.length;
	/** Whether the line goes straight on through a stop, its squares alike on both sides. */
	const isPassed = (i: number) => {
		if (!isClosed && (i === 0 || i === count - 1)) {
			return false;
		}

		const [a, b, c] = [spots[mod(i - 1, count)], spots[i], spots[(i + 1) % count]];
		const turn = cross(
			[b.at[0] - a.at[0], b.at[1] - a.at[1]],
			[c.at[0] - b.at[0], c.at[1] - b.at[1]],
		);

		return Math.abs(turn) < 1e-9 && a.size === b.size && b.size === c.size;
	};
	const corners: ICorner[] = spots.filter((_, i) => !isPassed(i));
	const many = corners.length;
	const rounds = roundsOf(corners, isClosed, roundness);
	const bends: IBend[] = [];
	let isSharp = false;
	const lines = isClosed ? many : many - 1;

	for (let i = 0; i < lines; i++) {
		const [from, to] = [corners[i], corners[(i + 1) % many]];
		const [leave, arrive] = [rounds[i], rounds[(i + 1) % many]];
		const long = distance(from.at, to.at);
		const along = (far: number) => lerpVec(from.at, to.at, far / long);
		const sizeAt = (far: number) => lerp(from.size, to.size, far / long);

		if (i === 0) {
			isSharp = isClosed && leave === 0;
		}

		if (long - leave - arrive > 1e-6) {
			bends.push({
				curve: straightOf(along(leave), along(long - arrive)),
				isStraight: true,
				sizes: [sizeAt(leave), sizeAt(long - arrive)],
				startsSharp: isSharp,
			});
		}

		if (arrive > 0) {
			const next = corners[(i + 2) % many];
			const on = distance(to.at, next.at);
			const [into, out]: TVec[] = [
				[(to.at[0] - from.at[0]) / long, (to.at[1] - from.at[1]) / long],
				[(next.at[0] - to.at[0]) / on, (next.at[1] - to.at[1]) / on],
			];
			const turn = Math.acos(clamp(into[0] * out[0] + into[1] * out[1], -1, 1));
			const start: TVec = [to.at[0] - into[0] * arrive, to.at[1] - into[1] * arrive];
			const end: TVec = [to.at[0] + out[0] * arrive, to.at[1] + out[1] * arrive];
			// A part of a circle as one curve.
			const handle =
				turn < 1e-6 ? arrive / 3 : ((4 / 3) * Math.tan(turn / 4) * arrive) / Math.tan(turn / 2);
			bends.push({
				curve: [
					start,
					[start[0] + into[0] * handle, start[1] + into[1] * handle],
					[end[0] - out[0] * handle, end[1] - out[1] * handle],
					end,
				],
				isStraight: false,
				sizes: [sizeAt(long - arrive), lerp(to.size, next.size, arrive / on)],
				startsSharp: false,
			});
		}

		isSharp = arrive === 0;
	}

	return bends;
};

/* ------------------------------- what bends it all ------------------------------- */

/** How many squares across the longer side of the table what bends the lines is kept in. */
const TABLE_SIDE = 44;
/** In how many steps a place is carried to where it ends up. */
const CARRY_STEPS = 6;

/** Where a place ends up, and how a step across the page and one down it come out there. */
interface ICarried {
	at: TVec;
	across: TVec;
	down: TVec;
}

/**
 * Where what pulls and sways the lines carries a place in the box, or null when nothing does.
 * Every place moves along a smooth stream that never runs out over the box's edge: streams
 * don't cross, so neither does a line carried by one, however strong it is. It's worked out
 * for a table of places and read off smoothly between them.
 */
const carriedBy = (
	options: TPatternOptions,
	box: IBounds,
	pulls: TFocus[],
): ((x: number, y: number) => ICarried) | null => {
	const sways = options.oneLine.sways.filter(({ strength }) => strength > 0);
	const pulling = pulls.filter(({ pull }) => pull !== 0);

	if (pulling.length === 0 && sways.length === 0) {
		return null;
	}

	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const drift = options.fieldShift - Math.round(options.fieldShift);
	// Several together bend it no further than one at its strongest does.
	const share = Math.max(
		sways.reduce((sum, { strength }) => sum + strength, 0),
		1,
	);
	const lands = sways.map(({ id, strength, scale }) => {
		const hill = Math.max(width, height) * scale;
		const seed = options.seed + 97 + throwOfId(id) * 1009;

		return {
			hill,
			force: (strength * hill * 0.55) / share,
			land: noiseField(seed, hill, 0, drift, options.fieldShiftReach),
		};
	});
	const wells = pulling.map((focus) => {
		const turn = degToRad(focus.turn);

		return {
			x: box.minX + focus.x * width,
			y: box.minY + focus.y * height,
			reach: Math.max((focus.size * Math.min(width, height)) / 2, 1) * 0.72,
			strength: focus.pull * 1.05,
			across: focus.shape === "band" ? ([-Math.sin(turn), Math.cos(turn)] as TVec) : null,
		};
	});
	const streamAt = (x: number, y: number): TVec => {
		let [vx, vy] = [0, 0];

		for (const { x: cx, y: cy, reach, strength, across } of wells) {
			const [dx, dy] = [(x - cx) / reach, (y - cy) / reach];

			if (across) {
				const off = dx * across[0] + dy * across[1];
				const much = -strength * off * Math.exp((-off * off) / 2) * reach;
				vx += across[0] * much;
				vy += across[1] * much;
			} else {
				const much = -strength * Math.exp(-(dx * dx + dy * dy) / 2) * reach;
				vx += dx * much;
				vy += dy * much;
			}
		}

		const [px, py] = [x - box.minX, y - box.minY];

		for (const { hill, force, land } of lands) {
			vx += (land(px, py) - 0.5) * force;
			vy += (land(px + hill * 9.3, py + hill * 5.1) - 0.5) * force;
		}

		// Still at the box's edge, and full strength a little way in.
		const [u, v] = [(2 * (x - box.minX)) / width - 1, (2 * (y - box.minY)) / height - 1];

		return [vx * Math.max(1 - u ** 4, 0), vy * Math.max(1 - v ** 4, 0)];
	};
	const carry = (x: number, y: number): TVec => {
		let at: TVec = [x, y];

		for (let step = 0; step < CARRY_STEPS; step++) {
			const [ax, ay] = streamAt(at[0], at[1]);
			const half = 0.5 / CARRY_STEPS;
			const [bx, by] = streamAt(at[0] + ax * half, at[1] + ay * half);
			at = [at[0] + bx / CARRY_STEPS, at[1] + by / CARRY_STEPS];
		}

		return at;
	};
	const cell = Math.max(width, height) / TABLE_SIDE;
	const [columns, rows] = [
		Math.max(Math.round(width / cell), 4),
		Math.max(Math.round(height / cell), 4),
	];
	const line = columns + 3;
	const table = new Float64Array(line * (rows + 3) * 2);
	const set = (c: number, r: number, [x, y]: TVec) => {
		table[((r + 1) * line + c + 1) * 2] = x;
		table[((r + 1) * line + c + 1) * 2 + 1] = y;
	};
	const get = (c: number, r: number): TVec => [
		table[((r + 1) * line + c + 1) * 2],
		table[((r + 1) * line + c + 1) * 2 + 1],
	];

	for (let r = 0; r <= rows; r++) {
		for (let c = 0; c <= columns; c++) {
			const [x, y] = [box.minX + (c * width) / columns, box.minY + (r * height) / rows];
			const [cx, cy] = carry(x, y);
			set(c, r, [cx - x, cy - y]);
		}
	}

	// One more row and column all round, straight on from the two inside them.
	const beyond = (inner: TVec, next: TVec): TVec => [
		inner[0] * 2 - next[0],
		inner[1] * 2 - next[1],
	];

	for (let r = 0; r <= rows; r++) {
		set(-1, r, beyond(get(0, r), get(1, r)));
		set(columns + 1, r, beyond(get(columns, r), get(columns - 1, r)));
	}

	for (let c = -1; c <= columns + 1; c++) {
		set(c, -1, beyond(get(c, 0), get(c, 1)));
		set(c, rows + 1, beyond(get(c, rows), get(c, rows - 1)));
	}

	const weights = (t: number) => {
		const [t2, t3] = [t * t, t * t * t];

		return [
			(-t3 + 2 * t2 - t) / 2,
			(3 * t3 - 5 * t2 + 2) / 2,
			(-3 * t3 + 4 * t2 + t) / 2,
			(t3 - t2) / 2,
		];
	};
	/** How fast each of those changes with it. */
	const slopes = (t: number) => {
		const t2 = t * t;

		return [
			(-3 * t2 + 4 * t - 1) / 2,
			(9 * t2 - 10 * t) / 2,
			(-9 * t2 + 8 * t + 1) / 2,
			(3 * t2 - 2 * t) / 2,
		];
	};

	return (x, y) => {
		const [gx, gy] = [
			clamp(((x - box.minX) / width) * columns, 0, columns),
			clamp(((y - box.minY) / height) * rows, 0, rows),
		];
		const [c, r] = [Math.min(Math.floor(gx), columns - 1), Math.min(Math.floor(gy), rows - 1)];
		const [wx, wy] = [weights(gx - c), weights(gy - r)];
		const [sx, sy] = [slopes(gx - c), slopes(gy - r)];
		const [byX, byY] = [columns / width, rows / height];
		const at: TVec = [x, y];
		const across: TVec = [1, 0];
		const down: TVec = [0, 1];

		for (let j = 0; j < 4; j++) {
			for (let i = 0; i < 4; i++) {
				const place = ((r + j) * line + c + i) * 2;

				for (const way of [0, 1] as const) {
					const off = table[place + way];
					at[way] += off * wx[i] * wy[j];
					across[way] += off * sx[i] * wy[j] * byX;
					down[way] += off * wx[i] * sy[j] * byY;
				}
			}
		}

		return { at, across, down };
	};
};

/**
 * Each shape with how much a place on the line is in it, asked of where the line isn't bent yet.
 * It's looked up where that place comes to lie on the page, so a shape keeps its own outline and
 * stays under its handle however much the line sways. It goes by the sway at rest: were it asked
 * anew as the sway drifts, the line would take another way at every frame.
 */
export const amountsOf = (options: TPatternOptions, box: IBounds) => {
	const { focuses } = options.oneLine;
	const carry = focuses.length > 0 ? carriedBy({ ...options, fieldShift: 0 }, box, focuses) : null;

	return focuses.map((focus) => {
		// Its place is one in the whole picture, so a bare edge round the line doesn't move it.
		const amountAt = amountIn(focus, options.box, options.seed, options.colors[0]);

		return { focus, amountAt: carry ? ([x, y]: TVec) => amountAt(carry(x, y).at) : amountAt };
	});
};

/* ------------------------------ the line on the page ------------------------------ */

/** A piece of the line where it lies on the page. */
export interface IPiece {
	curve: TCurve;
	isStraight: boolean;
	length: number;
	/** How far along the whole line it starts, in px. */
	from: number;
	/** How much room it has from one line to the next where it starts, halfway and where it ends, in px. */
	rooms: [number, number, number];
	/** Where it starts and ends before anything bends the lines: what's in the picture is there. */
	places: [TVec, TVec];
	startsSharp: boolean;
}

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
	/** How many squares the line comes by. */
	squares: number;
}

/** The box the line fills: the picture's, less the ground left bare round it. */
export const boxOfLine = ({ box, oneLine }: TPatternOptions): IBounds => {
	const room = oneLine.inset * Math.min(box.maxX - box.minX, box.maxY - box.minY);

	return {
		minX: box.minX + room,
		minY: box.minY + room,
		maxX: box.maxX - room,
		maxY: box.maxY - room,
	};
};

export const styleOf = ({ variant }: Pick<TPatternOptions, "variant">) =>
	ROUTES[variant] ? variant : "folded";

/** The styles that run as much down as across, so there's no choosing which comes first. */
const RUNS_EVERY_WAY = ["wander", "spiral"];

/** The way it goes, in squares, and how many of them there are across and down. */
export const wayOf = (options: TPatternOptions) => {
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
	// Where that comes to more than it can hold, the shapes added last give way, so one put there
	// first looks the same whatever is added after it.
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

/**
 * How fast a line's room changes along it at most, in px a px, where it runs into finer squares
 * and where it's bent: faster there looks like a knot in it.
 */
const STEEPEST = 0.6;
const STEEPEST_BENT = 0.3;
/** How wide it can be in a turn, as a share of how round that is: at 2 its inner side comes to a point. */
const WIDEST_IN_TURN = 1.9;
/** How many times over the crests that leaves between two narrow places are worn down. */
const CREST_ROUNDS = 8;

/** The radius a curve turns by at a place on it. */
const roundnessAt = ({ curve: [p0, p1, p2, p3], isStraight }: IPiece, t: number) => {
	if (isStraight) {
		return Number.POSITIVE_INFINITY;
	}

	const u = 1 - t;
	const slopeOf = (axis: 0 | 1) =>
		3 *
		(u * u * (p1[axis] - p0[axis]) +
			2 * u * t * (p2[axis] - p1[axis]) +
			t * t * (p3[axis] - p2[axis]));
	const turnOf = (axis: 0 | 1) =>
		6 * (u * (p2[axis] - 2 * p1[axis] + p0[axis]) + t * (p3[axis] - 2 * p2[axis] + p1[axis]));
	const [vx, vy] = [slopeOf(0), slopeOf(1)];

	return Math.hypot(vx, vy) ** 3 / Math.max(Math.abs(vx * turnOf(1) - vy * turnOf(0)), 1e-9);
};

/** How far apart the places on a line are that say how near another part is, in its room there. */
const LOOKS_APART = 0.3;

/**
 * How much room each piece of a line really has where its squares aren't all alike, measured from the line as it lies: the
 * widest circle that touches it there, on either side, and reaches no other part of it, nor the
 * box's edge. That's half the way to a line beside it, and no more than a turn is round, so the
 * line can be all but as wide as its room and never touches itself however it's bent.
 */
const measureRooms = (
	pieces: IPiece[],
	box: IBounds,
	{ length, isClosed, isBent }: { length: number; isClosed: boolean; isBent: boolean },
) => {
	const steepest = isBent ? STEEPEST_BENT : STEEPEST;
	const looks = pieces.map(({ length: long, rooms }) =>
		Math.max(Math.ceil(long / Math.max(Math.min(...rooms) * LOOKS_APART, 0.5)), 2),
	);
	const count = looks.reduce((sum, many) => sum + many, 0);
	const [xs, ys, fars] = [0, 1, 2].map(() => new Float64Array(count));
	const rooms = pieces.flatMap((piece) => piece.rooms);
	const cell = Math.max(rooms.reduce((sum, room) => sum + room, 0) / rooms.length, 1);
	const columns = Math.ceil((box.maxX - box.minX) / cell) + 1;
	const rows = Math.ceil((box.maxY - box.minY) / cell) + 1;
	const columnOf = (x: number) => clamp(Math.floor((x - box.minX) / cell), 0, columns - 1);
	const rowOf = (y: number) => clamp(Math.floor((y - box.minY) / cell), 0, rows - 1);
	const firsts = new Int32Array(columns * rows).fill(-1);
	const nexts = new Int32Array(count);
	let at = 0;
	pieces.forEach((piece, index) => {
		for (let look = 0; look < looks[index]; look++) {
			const t = (look + 0.5) / looks[index];
			[xs[at], ys[at]] = pointOnCurve(piece.curve, t);
			fars[at] = piece.from + t * piece.length;
			const home = rowOf(ys[at]) * columns + columnOf(xs[at]);
			nexts[at] = firsts[home];
			firsts[home] = at;
			at++;
		}
	});
	const roomOf = (piece: IPiece, t: number, most: number) => {
		const [x, y] = pointOnCurve(piece.curve, t);
		const [across, down] = wayAt(piece, t);
		const [nx, ny] = [-down, across];
		const own = piece.from + t * piece.length;
		// The end of the line is round, so what lies ahead of it is as near as what's beside it.
		const isEnd = !isClosed && (own < 1e-6 || own > length - 1e-6);
		/** How wide a circle that touches the line here and goes through a place is. */
		const through = (dx: number, dy: number) => {
			const far = dx * dx + dy * dy;

			return isEnd ? Math.sqrt(far) : far / Math.max(Math.abs(dx * nx + dy * ny), 1e-9);
		};
		const edge = 2 * Math.min(x - box.minX, box.maxX - x, y - box.minY, box.maxY - y);
		let least = Math.min(most, Math.max(edge, 0));
		let nearest = -1;
		const [left, right] = [columnOf(x - most), columnOf(x + most)];
		const [top, bottom] = [rowOf(y - most), rowOf(y + most)];

		for (let row = top; row <= bottom; row++) {
			for (let column = left; column <= right; column++) {
				for (let i = firsts[row * columns + column]; i >= 0; i = nexts[i]) {
					const wide = through(xs[i] - x, ys[i] - y);

					if (wide < least) {
						const apart = Math.abs(fars[i] - own);

						// What's next to it along the line is the line itself going on.
						if ((isClosed ? Math.min(apart, length - apart) : apart) > most * 0.8) {
							least = wide;
							nearest = i;
						}
					}
				}
			}
		}

		if (nearest >= 0) {
			// Between the places looked at it may come a little nearer: closed in on from both sides.
			const wideAt = (off: number) => {
				const beside = clamp(nearest + Math.sign(off), 0, count - 1);
				const share = Math.abs(off);

				return through(
					lerp(xs[nearest], xs[beside], share) - x,
					lerp(ys[nearest], ys[beside], share) - y,
				);
			};
			let [low, high] = [-1, 1];

			for (let round = 0; round < 9; round++) {
				const third = (high - low) / 3;

				if (wideAt(low + third) < wideAt(high - third)) {
					high -= third;
				} else {
					low += third;
				}
			}

			least = Math.min(least, wideAt((low + high) / 2));
		}

		return least;
	};
	// Three to a piece, its last the next one's first.
	const spots = new Float64Array(pieces.length * 2 + 1);
	const found = new Float64Array(pieces.length * 2 + 1).fill(Number.POSITIVE_INFINITY);
	pieces.forEach((piece, index) => {
		for (const [on, t] of [0, 0.5, 1].entries()) {
			const at = index * 2 + on;
			spots[at] = piece.from + t * piece.length;
			// A joint is looked at once, but is as tight as the tighter of the two that meet there.
			const seen = on === 0 && index > 0 ? found[at] : roomOf(piece, t, piece.rooms[on]);
			found[at] = Math.min(found[at], seen, WIDEST_IN_TURN * roundnessAt(piece, t));
		}
	});
	// It comes to a narrow place little by little, from either side.
	const last = found.length - 1;

	for (let round = 0; round < (isClosed ? 2 : 1); round++) {
		if (isClosed) {
			found[0] = Math.min(found[0], found[last]);
			found[last] = found[0];
		}

		for (let i = 1; i <= last; i++) {
			found[i] = Math.min(found[i], found[i - 1] + (spots[i] - spots[i - 1]) * steepest);
		}

		for (let i = last - 1; i >= 0; i--) {
			found[i] = Math.min(found[i], found[i + 1] + (spots[i + 1] - spots[i]) * steepest);
		}
	}

	for (let round = 0; round < CREST_ROUNDS; round++) {
		for (let i = 1; i < last; i++) {
			const span = spots[i + 1] - spots[i - 1];
			const level = lerp(found[i - 1], found[i + 1], (spots[i] - spots[i - 1]) / span);
			found[i] = Math.min(found[i], lerp(found[i], level, Math.min(found[i] / span, 1)));
		}
	}

	pieces.forEach((piece, index) => {
		piece.rooms = [found[index * 2], found[index * 2 + 1], found[index * 2 + 2]];
	});
};

/** The whole line as it lies on the page. */
export const lineOf = (options: TPatternOptions): IOneLine => {
	const { oneLine } = options;
	const { route, columns, rows, box } = wayOf(options);
	const [w, h] = [(box.maxX - box.minX) / columns, (box.maxY - box.minY) / rows];
	const carry = carriedBy(options, box, oneLine.focuses);
	// Shifted rows stick out by a quarter of a square on either side: all is drawn in to fit.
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
		/** How a place on it comes out: where, which way it goes there and how much room it has. */
		const asDrawn = (at: TVec, to: TVec, share: number) => {
			const { at: spot, across, down } = carriedTo(at);
			const page: TVec = [to[0] * w * fit, to[1] * h];
			const way: TVec = [
				across[0] * page[0] + down[0] * page[1],
				across[1] * page[0] + down[1] * page[1],
			];
			// The room beside it: a square's own, by how much of what's there lies across the line.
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
		// A long run is laid in pieces: of about a square where it's bent, each following the bend, and
		// of a few where what's beside it can be finer.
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

/** Which way a piece of the line goes at a share of the way along it. */
export const wayAt = ({ curve, isStraight }: IPiece, t: number): TVec => {
	const [a, b] = isStraight
		? [curve[0], curve[3]]
		: [Math.max(t - 0.01, 0), Math.min(t + 0.01, 1)].map((share) => pointOnCurve(curve, share));
	const long = distance(a, b) || 1;

	return [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
};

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
