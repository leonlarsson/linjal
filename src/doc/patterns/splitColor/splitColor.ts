import { makeGroup, newShape, rectShape } from "#/doc/makers";
import { type TEdge, type TPoint, type TShape } from "#/doc/schema/shape";
import { lightnessOf } from "#/lib/color";
import { clamp, lerp, TAU, type TVec } from "#/lib/math";

import { ownLinePaint, patternStrokeOf } from "../shared/marks";
import {
	backdropOf,
	type IPatternMade,
	markColorsOf,
	type TPatternOptions,
	throwAt,
	throwOfId,
} from "../shared/parts";

import {
	type ISide,
	type IWound,
	isFlatFigure,
	sidesOf,
	type TPlace,
	type TSplitFigure,
	type TSplitKind,
	woundOf,
} from "./splitFigures";
import { figuresIn, finenessOf, newSplitFigure } from "./splitLook";

/**
 * Split color: a figure drawn by lines alone, once in every color, each a step from the last.
 * Colors add up as light does (or as ink, on a pale ground), so it's white where they all lie and
 * colored only where they part. From one side it can come loose: its lines break into pieces that
 * drift off, and what turns through that side falls apart and comes together again.
 */

/** A line in a figure's own room, or the outline of one cell of a mesh, which comes loose whole. */
interface ILine {
	places: TPlace[];
	isCell?: boolean;
	/** How many of its places it takes for one turn, there and back or once round. */
	perTurn?: number;
	/** Where its places are on the figure itself, where a straight piece cuts through it. */
	onFigure?: TPlace[];
	/** For each place whether it's seen: above 0, and at 0 just where the line goes out of sight. */
	sight?: number[];
}

/** A place on the way from one to another. */
const mixed = (a: TPlace, b: TPlace, share: number): TPlace => [
	lerp(a[0], b[0], share),
	lerp(a[1], b[1], share),
	lerp(a[2], b[2], share),
];

/** Keeps a figure's lines so few that they still move. */
const MOST_ROWS = 260;

/** A strip of a side that a line can go down without leaving it: how far across it is, row by row. */
interface IStrip {
	from: number;
	to: number;
	left: number[];
	right: number[];
}

/** The way lines run laid level, and bent straight, so that any side can be gone through row by row. */
const layingOf = (options: TPatternOptions) => {
	const { lineAngle, lineBend } = options.split;
	const [c, s] = [Math.cos((lineAngle / 360) * TAU), Math.sin((lineAngle / 360) * TAU)];
	const bend = lineBend * 1.6;

	return {
		laid: ([x, y]: TVec): TVec => {
			const across = x * c + y * s;

			return [across, y * c - x * s + bend * across * across];
		},
		back: ([across, down]: TVec): TVec => {
			const y = down - bend * across * across;

			return [across * c - y * s, across * s + y * c];
		},
	};
};

const STEPS_A_ROW = 3;
const FINEST_STEP = 0.012;

/** A laid side cut into strips: it parts where a row of it falls in two, as either side of a hole. */
const stripsOf = (loops: TVec[][], spacing: number): IStrip[] => {
	let top = Number.POSITIVE_INFINITY;
	let foot = Number.NEGATIVE_INFINITY;

	for (const loop of loops) {
		for (const [, y] of loop) {
			top = Math.min(top, y);
			foot = Math.max(foot, y);
		}
	}

	const step = clamp(spacing / STEPS_A_ROW, FINEST_STEP / 2, FINEST_STEP);
	const count = Math.max(4, Math.ceil((foot - top) / step));
	const done: IStrip[] = [];
	let open: IStrip[] = [];

	for (let i = 0; i <= count; i++) {
		const y = lerp(top + 1e-6, foot - 1e-6, i / count);
		const crossed: number[] = [];

		for (const loop of loops) {
			for (let k = 0; k < loop.length; k++) {
				const [a, b] = [loop[k], loop[(k + 1) % loop.length]];

				if (a[1] > y !== b[1] > y) {
					crossed.push(a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
				}
			}
		}

		crossed.sort((a, b) => a - b);
		const spans = crossed.flatMap((x, k): TVec[] =>
			k % 2 === 0 && k + 1 < crossed.length ? [[x, crossed[k + 1]]] : [],
		);
		const touches = (strip: IStrip, [left, right]: TVec) =>
			strip.left[strip.left.length - 1] < right && strip.right[strip.right.length - 1] > left;
		const next = spans.map((span): IStrip => {
			const before = open.filter((strip) => touches(strip, span));
			const goesOn =
				before.length === 1 && spans.filter((other) => touches(before[0], other)).length === 1;

			if (goesOn) {
				return before[0];
			}

			return { from: y, to: y, left: [], right: [] };
		});
		done.push(...open.filter((strip) => !next.includes(strip)));
		next.forEach((strip, k) => {
			strip.to = y;
			strip.left.push(spans[k][0]);
			strip.right.push(spans[k][1]);
		});
		open = next;
	}

	return [...done, ...open].filter((strip) => strip.left.length > 1);
};

const acrossAt = ({ from, to, left, right }: IStrip, y: number): TVec => {
	const at = clamp((y - from) / (to - from), 0, 1) * (left.length - 1);
	const i = Math.min(Math.floor(at), left.length - 2);

	return [lerp(left[i], left[i + 1], at - i), lerp(right[i], right[i + 1], at - i)];
};

/** How far down each row is when lines crowd towards one end, from 0 to 1, and back again. */
const crowdingOf = (crowding: number) => {
	const power = 1 + Math.abs(crowding) * 1.8;

	return {
		downAt: (row: number) =>
			crowding < 0 ? clamp(row, 0, 1) ** power : 1 - (1 - clamp(row, 0, 1)) ** power,
		rowAt: (down: number) =>
			crowding < 0 ? clamp(down, 0, 1) ** (1 / power) : 1 - (1 - clamp(down, 0, 1)) ** (1 / power),
	};
};

/** Straight lines are cut this fine, as shares of a figure, so that they can bend and come loose. */
const PIECE = 0.05;
/** The places a line that turns softly has between one end of its way and the other. */
const TO_A_TURN = 14;

const linesAcross = (
	side: ISide,
	options: TPatternOptions,
	spacing: number,
	seed: number,
): ILine[] => {
	const { split, variant } = options;
	const { laid, back } = layingOf(options);
	const loops = side.loops.map((loop) =>
		loop.flatMap((from, i) => {
			const to = loop[(i + 1) % loop.length];
			const count = Math.max(1, Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / 0.04));

			return Array.from({ length: count }, (_, k) =>
				laid([lerp(from[0], to[0], k / count), lerp(from[1], to[1], k / count)]),
			);
		}),
	);
	const heights = loops.flatMap((loop) => loop.map(([, y]) => y));
	const top = heights.reduce((least, y) => Math.min(least, y), Number.POSITIVE_INFINITY);
	const tall = heights.reduce((most, y) => Math.max(most, y), Number.NEGATIVE_INFINITY) - top;
	const rows = tall / spacing;
	const { downAt, rowAt } = crowdingOf(split.crowding);
	const placeAt = (x: number, y: number) => side.placeOf(back([x, y]));

	return stripsOf(loops, spacing).flatMap((strip, which): ILine[] => {
		const first = rowAt((strip.from - top) / tall) * rows;
		const last = rowAt((strip.to - top) / tall) * rows;

		if (variant === "hatching") {
			const from = Math.ceil(first - 0.5);

			return Array.from({ length: Math.max(0, Math.ceil(last - 0.5) - from) }, (_, i) => {
				const y = top + downAt((from + i + 0.5) / rows) * tall;
				const [left, right] = acrossAt(strip, y);
				// A thin limb frays by less, or it would be lost among its own ends.
				const stray = split.raggedness * Math.min(0.2, (right - left) * 0.6);
				const start = left - throwAt(from + i, which * 2, seed) * stray;
				const end = right + throwAt(from + i, which * 2 + 1, seed) * stray;
				const count = Math.max(1, Math.ceil((end - start) / PIECE));

				return {
					places: Array.from({ length: count + 1 }, (_, k) =>
						placeAt(lerp(start, end, k / count), y),
					),
					// A stroke is half a turn: it only goes there.
					perTurn: count * 2,
				};
			});
		}

		const isSharp = variant === "zigzag";
		const count = Math.max(2, Math.ceil((last - first) * TO_A_TURN));

		return [
			{
				places: Array.from({ length: count + 1 }, (_, i) => {
					const row = lerp(first, last, i / count);
					const y = top + downAt(row / rows) * tall;
					const [left, right] = acrossAt(strip, y);
					const gone = row % 2;
					const share = isSharp
						? gone < 1
							? gone
							: 2 - gone
						: 0.5 - 0.5 * Math.cos(row * Math.PI);
					const loop = variant === "loops" ? Math.sin(row * Math.PI) * spacing * 1.5 : 0;

					return placeAt(lerp(left, right, share), y + loop);
				}),
				perTurn: isSharp ? undefined : (count / (last - first)) * 2,
			},
		];
	});
};

/** Lines whose turns go over to so many straight pieces, by as much as they're to be angular. */
const angular = (lines: ILine[], { angularity, cornerCount }: TPatternOptions["split"]): ILine[] =>
	angularity === 0
		? lines
		: lines.map((line) => {
				if (!line.perTurn) {
					return line;
				}

				const { places } = line;
				const last = places.length - 1;
				const step = line.perTurn / cornerCount;
				const at = (i: number): TPlace => {
					const from = Math.min(Math.floor(i), last);
					const to = Math.min(from + 1, last);

					return mixed(places[from], places[to], i - from);
				};

				return {
					...line,
					onFigure: places,
					places: places.map((place, i) => {
						const from = Math.floor(i / step + 1e-9) * step;
						const to = Math.min(from + step, last);
						const straight = to > from ? mixed(at(from), at(to), (i - from) / (to - from)) : place;

						return mixed(place, straight, angularity);
					}),
				};
			});

/** A side in cells, those whose middles are on it. */
const meshOf = ({ loops, placeOf }: ISide, options: TPatternOptions, spacing: number): ILine[] => {
	const { laid, back } = layingOf(options);
	const lying = loops.map((loop) => loop.map(laid));
	const [xs, ys] = [0, 1].map((k) => lying.flatMap((loop) => loop.map((at) => at[k])));
	const [left, top] = [Math.min(...xs), Math.min(...ys)];
	const [wide, tall] = [Math.max(...xs) - left, Math.max(...ys) - top];
	const columns = Math.max(1, Math.round(wide / spacing));
	const rows = Math.max(1, Math.round(tall / spacing));
	const isOn = ([x, y]: TVec) =>
		lying.reduce(
			(within, loop) =>
				loop.reduce((is, a, k) => {
					const b = loop[(k + 1) % loop.length];

					return a[1] > y !== b[1] > y && x < a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0])
						? !is
						: is;
				}, within),
			false,
		);
	const cells: ILine[] = [];

	for (let row = 0; row < rows; row++) {
		for (let column = 0; column < columns; column++) {
			const at = (u: number, v: number): TVec => [
				left + ((column + u) / columns) * wide,
				top + ((row + v) / rows) * tall,
			];

			if (isOn(at(0.5, 0.5))) {
				const corners = [at(0, 0), at(1, 0), at(1, 1), at(0, 1)];
				cells.push({ places: corners.map((corner) => placeOf(back(corner))), isCell: true });
			}
		}
	}

	return cells;
};

/** Points along a line once across a cloth, which is as wide as the picture and waves on the way. */
const TO_A_CROSSING = 72;
/** The places a line has once round a round figure. */
const TO_A_ROUND = 60;

const linesRound = (
	wound: IWound,
	{ variant, split }: TPatternOptions,
	spacing: number,
	seed: number,
): ILine[] => {
	const { placeOf, isOpen, isRing, length, slenderness } = wound;
	const exactly = Math.min(length / spacing, MOST_ROWS * 1.4);
	const rows = isRing ? Math.max(3, Math.round(exactly)) : Math.max(2, exactly);
	const { downAt } = crowdingOf(isRing ? 0 : split.crowding);
	// Lines lean along it: a bend leaves a line no longer straight round.
	const lean = split.lineBend * 0.35;
	const at = (along: number, round: number) => placeOf(clamp(along, 0, 1), round);
	const leaning = (along: number, round: number) =>
		isRing
			? placeOf(along + Math.sin(round * TAU) * lean * 0.2, round)
			: at(along + Math.sin(round * TAU) * lean * 0.3 * Math.sin(along * Math.PI), round);

	if (variant === "mesh") {
		const long = Math.max(3, Math.round(rows * 0.55));
		const wide = Math.max(4, Math.round(long / slenderness));

		return Array.from({ length: long * wide }, (_, i) => {
			const [row, column] = [Math.floor(i / wide), i % wide];
			const corner = (u: number, v: number) =>
				leaning(downAt((row + u) / long), (column + v) / wide);

			return { places: [corner(0, 0), corner(1, 0), corner(1, 1), corner(0, 1)], isCell: true };
		});
	}

	if (variant === "hatching") {
		const fine = isOpen ? TO_A_CROSSING : TO_A_ROUND;

		return Array.from({ length: Math.floor(rows) }, (_, row) => {
			const along = downAt((row + 0.5) / rows);
			const [one, other] = [throwAt(row, 1, seed), throwAt(row, 2, seed)];
			const from = isOpen ? -one * split.raggedness * 0.2 : one;
			const to = isOpen ? 1 + other * split.raggedness * 0.2 : one + 1 - other * split.raggedness;

			return {
				places: Array.from({ length: fine + 1 }, (_, i) =>
					leaning(along, lerp(from, to, i / fine)),
				),
				perTurn: isOpen ? fine * 2 : fine,
			};
		});
	}

	const each = isOpen ? TO_A_CROSSING : TO_A_ROUND;
	const count = Math.ceil(rows * each);

	return [
		{
			places: Array.from({ length: count + 1 }, (_, i) => {
				const row = (i / count) * rows;
				const along = downAt(row / rows);

				if (isOpen) {
					const gone = row % 2;
					const there = gone < 1 ? gone : 2 - gone;

					return at(along, variant === "zigzag" ? there : 0.5 - 0.5 * Math.cos(row * Math.PI));
				}

				// A zigzag goes round in straight lines, and loops hurry and wait on their way.
				const round = variant === "loops" ? row + 0.13 * Math.sin(row * TAU * 3) : row;

				return leaning(along, round);
			}).filter((_, i) => variant !== "zigzag" || isOpen || i % 8 === 0),
			perTurn: variant === "zigzag" ? undefined : isOpen ? each * 2 : each,
		},
	];
};

/** How far a flat figure swings to either side as it turns, in degrees. */
const SWING = 50;
/**
 * Those that are the same from every side: turned, they'd look as if they stood still, so they nod
 * and sway as they go, by so many degrees. A ring, for the same reason, tumbles right over.
 */
const NODDING: TSplitKind[] = ["ball", "vase", "goblet", "pawn"];
const NOD = 24;

/** From a figure's own room to the page, and whether a side is seen from here. */
const viewOf = (
	figure: TSplitFigure,
	{ box, flowShift: flow, split }: TPatternOptions,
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
		// A round one shows it by its tilt alone.
		-figure.tilt - nod - lag * 0.6,
		figure.angle + sway / 2,
	].map((degrees) => (degrees / 360) * TAU);
	const [[ct, st], [cl, sl], [ca, sa]] = [turn, tilt, angle].map((one) => [
		Math.cos(one),
		Math.sin(one),
	]);
	/** Wrung round its own height, and swelling and thinning along it, in waves that run as it flows. */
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
		/** Where a place is on the page, and how near it is to us, in the figure's own measure. */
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

/** How fine the picture of how near a figure is at each place is, along its longer side. */
const NEARNESS_SIDE = 240;
/** The patches a round figure is laid in there, round it and for each time it's as long as tall. */
const PATCHES_ROUND = 48;
const PATCHES_ALONG = 90;
/** How far under its own surface a line may seem to lie and still be seen, as a share of a figure. */
const SKIN = 0.005;

/**
 * Whether a place of a round figure is seen or lies behind some of it: above 0 where it's seen, and
 * 0 where it goes out of sight, so that a line can be cut just there.
 */
const sightOf = (wound: IWound, { seenAt }: TView): ((place: TPlace) => number) => {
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

const smooth = (t: number) => {
	const at = clamp(t, 0, 1);

	return at * at * (3 - 2 * at);
};

/** A line on the page, and whether its last place joins its first. */
interface IDrawn {
	spots: TVec[];
	isClosed: boolean;
	sight?: number[];
}

/**
 * The stretches of lines that are seen. It's done last, once pieces have come loose, so that one
 * going round the edge of a figure is cut shorter bit by bit and is the same piece all the while.
 */
const seenOf = (lines: IDrawn[]): IDrawn[] =>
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
 * A figure's lines on the page, with what has come loose of them in pieces. They're cut where they
 * always are along a line, whichever way the figure is turned, so each piece keeps its own way of
 * going; how loose one is goes by where on the page it is.
 */
const loosened = (
	lines: ILine[],
	view: TView,
	options: TPatternOptions,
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
	/** Where a piece has gone: along the way out, aside with those near it, and round. */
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

/** Lines cut into level slices, each slid aside by some: what crosses a cut ends and begins there. */
const slid = (
	lines: IDrawn[],
	{ middle, size }: TView,
	{ split: { slipDistance, slipCount } }: TPatternOptions,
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
			// A cell goes whole with the slice its middle is in.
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
const closestOf = (figure: TSplitFigure) =>
	Math.max(1, (woundOf(figure)?.length ?? 0) / 1.4) / MOST_ROWS;

/** The line spacing under which no figure gets any finer. */
export const finestSplitSize = (options: TPatternOptions) =>
	Math.min(
		...figuresIn(options).map(
			(figure) =>
				(viewOf(figure, options, 0).size * closestOf(figure)) /
				(figure.lineScale * finenessOf(figure.figure)),
		),
	);

/** Every figure's lines, with where its middle is and how large it is. */
const drawnFigures = (options: TPatternOptions, lag = 0) => {
	const { seed, size, split, variant } = options;

	return figuresIn(options).map((figure) => {
		const view = viewOf(figure, options, lag);
		const own = Math.imul(seed + 7, 0x9e3779b1) ^ Math.floor(throwOfId(figure.id) * 0x7fffffff);
		const spacing = Math.max(
			(size * figure.lineScale * finenessOf(figure.figure)) / view.size,
			closestOf(figure),
		);
		const wound = woundOf(figure);
		const lines = wound
			? linesRound(wound, options, spacing, own)
			: sidesOf(figure).flatMap((side, i) =>
					view.isSeen(side)
						? variant === "mesh"
							? meshOf(side, options, spacing * 1.8)
							: linesAcross(side, options, spacing, own + i * 101)
						: [],
				);
		const angled = angular(lines, split);
		const sight = wound && !split.showsFarSide ? sightOf(wound, view) : null;
		const sighted = sight
			? angled.map((line) => ({ ...line, sight: (line.onFigure ?? line.places).map(sight) }))
			: angled;
		const drawn = seenOf(loosened(sighted, view, options, spacing, own));

		return { view, lines: slid(drawn, view, options, own) };
	});
};

/** Whether colors mix as light here: on a dark ground, unless somebody has said. */
export const mixesAsLight = ({ split, colors }: Pick<TPatternOptions, "split" | "colors">) =>
	split.mixing === "auto" ? lightnessOf(colors[0]) < 0.55 : split.mixing === "light";

const NO_HANDLES = {
	handleA: null,
	handleB: null,
	color: null,
	width: null,
	isHidden: false,
} as const;

export const splitColor = (options: TPatternOptions): IPatternMade => {
	const { box, colors, split } = options;
	const group = makeGroup("Split color");
	// A cloth and what has come loose run on past the picture.
	const inside = makeGroup("Colors", { parentId: group.id, isClipped: true });
	const lights = markColorsOf(colors);
	const together = split.turnLag === 0 ? drawnFigures(options) : null;
	const shorter = Math.min(box.maxX - box.minX, box.maxY - box.minY);
	const way = (split.angle / 360) * TAU;
	const between = lights.length > 1 ? (split.distance * shorter) / (lights.length - 1) : 0;
	const isLight = mixesAsLight(options);
	// One color has none to mix with, and unmixed it can be printed on any paper.
	const isAlone = lights.length === 1 && !isLight && lightnessOf(colors[0]) > 0.999;
	const shapes = lights.map((color, k): TShape => {
		const off = k - (lights.length - 1) / 2;
		const figures = together ?? drawnFigures(options, off * split.turnLag);
		const turn = (off * split.twist * TAU) / 360;
		const [c, s] = [Math.cos(turn), Math.sin(turn)];
		const [stepX, stepY] = [Math.cos(way) * between * off, Math.sin(way) * between * off];
		const points: TPoint[] = [];
		const edges: TEdge[] = [];

		for (const { view, lines } of figures) {
			const [mx, my] = view.middle;

			for (const { spots, isClosed } of lines) {
				const first = points.length;

				for (const [x, y] of spots) {
					const [px, py] = [x - mx, y - my];
					// With a fan they lie together at one side and part towards the other.
					const share = clamp((px * Math.cos(way) + py * Math.sin(way)) / view.size + 0.5, 0, 1.4);
					const apart = lerp(1, share * 2, split.fan);
					points.push({
						id: `p${points.length.toString(36)}`,
						x: mx + px * c - py * s + stepX * apart,
						y: my + px * s + py * c + stepY * apart,
						isDot: false,
						cornerRadius: null,
					});
				}

				const count = spots.length;

				for (let i = 0; i < (isClosed ? count : count - 1); i++) {
					edges.push({
						id: `e${edges.length.toString(36)}`,
						a: points[first + i].id,
						b: points[first + ((i + 1) % count)].id,
						...NO_HANDLES,
					});
				}
			}
		}

		return {
			...newShape({
				name: `Color ${k + 1}`,
				groupId: inside.id,
				fill: null,
				blend: isAlone ? "normal" : isLight ? "add" : "multiply",
				stroke: patternStrokeOf(options, ownLinePaint(options, { kind: "solid", color })),
			}),
			points,
			edges,
		};
	});
	const edge = rectShape(box.minX, box.minY, box.maxX - box.minX, box.maxY - box.minY, {
		name: "Edge",
		groupId: inside.id,
		fill: null,
		stroke: { enabled: false },
	} as unknown as Partial<TShape>);

	return { shapes: [backdropOf(options, group.id), edge, ...shapes], groups: [group, inside] };
};

/** A figure as it stands, small and in few lines, for a row of the panel: a path about 1 tall. */
export const sketchOfFigure = (options: TPatternOptions, figure: TSplitKind) => {
	const small = {
		...options,
		box: { minX: -0.5, minY: -0.5, maxX: 0.5, maxY: 0.5 },
		size: 0.13,
		variant: "scribble",
		flowShift: 0,
		split: {
			...options.split,
			dealsFigures: false,
			figures: [{ ...newSplitFigure("f1", figure), size: 1 }],
			looseShare: 0,
			lineBend: 0,
			crowding: 0,
			angularity: 0,
			wring: 0,
			rippleDepth: 0,
			slipDistance: 0,
		},
	};

	return drawnFigures(small)
		.flatMap(({ lines }) => lines)
		.map(
			({ spots }) => `M${spots.map((at) => at.map((one) => one.toFixed(3)).join(" ")).join("L")}`,
		)
		.join("");
};
