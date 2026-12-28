import { clamp, lerp, TAU, type TVec } from "#/lib/math";
import { lerp3 } from "#/lib/vector3";

import { type TPattern } from "../patternSchema";
import { throwAt } from "../shared/shares";

import { type ISide, type IWound, type TPlace } from "./splitFigures";

/**
 * Split color: a figure drawn by lines alone, once in every color, each a step from the last.
 * Colors add up as light does, so it's white where they all lie and colored only where they part.
 */

export interface ILine {
	places: TPlace[];
	isCell?: boolean;
	/** How many of its places it takes for one turn, there and back or once round. */
	perTurn?: number;
	onFigure?: TPlace[];
	/** For each place whether it's seen: above 0, and at 0 just where the line goes out of sight. */
	sight?: number[];
}

/** Keeps a figure's lines so few that they still move. */
export const MOST_ROWS = 260;

/** A strip of a side that a line can go down without leaving it: how far across it is, row by row. */
interface IStrip {
	from: number;
	to: number;
	left: number[];
	right: number[];
}

/** The way lines run laid level, and bent straight, so that any side can be gone through row by row. */
const layingOf = (options: TPattern) => {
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

export const linesAcross = (
	side: ISide,
	options: TPattern,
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
export const angular = (lines: ILine[], { angularity, cornerCount }: TPattern["split"]): ILine[] =>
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

					return lerp3(places[from], places[to], i - from);
				};

				return {
					...line,
					onFigure: places,
					places: places.map((place, i) => {
						const from = Math.floor(i / step + 1e-9) * step;
						const to = Math.min(from + step, last);
						const straight = to > from ? lerp3(at(from), at(to), (i - from) / (to - from)) : place;

						return lerp3(place, straight, angularity);
					}),
				};
			});

export const meshOf = ({ loops, placeOf }: ISide, options: TPattern, spacing: number): ILine[] => {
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

const TO_A_CROSSING = 72;

const TO_A_ROUND = 60;

export const linesRound = (
	wound: IWound,
	{ variant, split }: TPattern,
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

				const round = variant === "loops" ? row + 0.13 * Math.sin(row * TAU * 3) : row;

				return leaning(along, round);
			}).filter((_, i) => variant !== "zigzag" || isOpen || i % 8 === 0),
			perTurn: variant === "zigzag" ? undefined : isOpen ? each * 2 : each,
		},
	];
};
