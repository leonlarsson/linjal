import { newEffect } from "#/doc/animation/effects";
import type { ISize } from "#/doc/artboard";
import { localBoundsOf } from "#/doc/display/reach";
import { makeEdge, newShape } from "#/doc/makers";
import { PATTERN_COLOR_SETS } from "#/doc/patterns/colors";
import { smoothLineParts } from "#/doc/patterns/shared/parts";
import { GlowSchema, StrokeSchema } from "#/doc/schema/look";
import { PaintSchema, type TGradientStop } from "#/doc/schema/paint";
import { SymmetrySchema, type TShape } from "#/doc/schema/shape";
import { withAlpha } from "#/lib/color";
import { distance, TAU, type TVec } from "#/lib/math";

import { simplifyLine } from "../tools/freehand";

/** What lines on the start page are drawn on: dark, since their light adds up. */
export const DRAWING_GROUND = "#08090d";

/** The sets of colors to draw them in, bright on that ground: the pattern generator's own. */
export const DRAWING_COLOR_SETS = ["Dusk", "Neon", "Sunset", "Deep sea", "Candy", "Ember"].flatMap(
	(name) => PATTERN_COLOR_SETS.find((one) => one.name === name) ?? [],
);

/**
 * Lines drawn on the start page (`ui/home/Easel.tsx`), each repeated round the middle, and the
 * shapes they become in the editor. A line's spots are measured from the middle of the place it's
 * drawn in, in shares of that place's height, so it lies the same in it at any size.
 */
export interface IDrawnLine {
	id: number;
	/** As it was drawn, turned back by as far as its picture had turned by then. */
	spots: TVec[];
	/** Just as it was drawn, for the patterns it becomes. */
	drawnAs: TVec[];
	copyCount: number;
	/** Which way it turns. All that turn one way are one picture. */
	turn: TTurn;
	/** Which of the colors it has: 1 is the first after the ground. */
	tint: number;
}

export type TTurn = 1 | -1;
export const TURNS = [1, -1] as const;

/** How long a whole turn takes, in seconds, which is the loop's length in the editor. */
export const TURN_SECONDS = 24;

const BREATHES = { amount: 0.045, times: 3 };

/** One way breathes out as the other breathes in; neither has begun to at rest. */
const phaseOf = (turn: TTurn) => (turn === 1 ? 0 : 0.5);

/** How far round (in radians) and how large what turns one way is, so many seconds into its turn. */
export const poseAt = (turn: TTurn, seconds: number) => ({
	angle: (turn * TAU * seconds) / TURN_SECONDS,
	scale:
		1 +
		BREATHES.amount * Math.sin(TAU * ((BREATHES.times * seconds) / TURN_SECONDS + phaseOf(turn))),
});

/** A line drawn over a picture that has turned, as it lies in that picture at rest. */
export const spotsAtRest = (spots: TVec[], turn: TTurn, seconds: number): TVec[] => {
	const { angle, scale } = poseAt(turn, seconds);
	const [c, s] = [Math.cos(-angle) / scale, Math.sin(-angle) / scale];

	return spots.map(([x, y]) => [x * c - y * s, x * s + y * c]);
};

/** Every other copy is mirrored where their count is even, so each lies against its own image. */
export const symmetryOf = (copyCount: number) =>
	SymmetrySchema.parse(
		copyCount > 1
			? { kind: "radial", copyCount, isMirrored: copyCount % 2 === 0 }
			: { kind: "none" },
	);

/** The color after the last line's, going round all but the ground. */
export const tintAfter = (tint: number, colors: string[]) => (tint % (colors.length - 1)) + 1;

/** How wide a line is where it's widest, as a share of the height. */
export const LINE_WIDTH = 0.0065;

/** How far from the middle a line's colors have run from the one to the other, in shares of the height. */
export const LINE_REACH = 0.55;

/** A line's colors, from the middle out: from the next one's into its own. */
export const colorsOfLine = (tint: number, colors: string[]): [string, string] => [
	colors[tintAfter(tint, colors)] ?? colors[1],
	colors[tint] ?? colors[1],
];

/** What fills the space a line wraps: faint in the middle, where the copies lie over one another. */
const WASH_ALPHAS = [0.03, 0.17];

/**
 * A line as a shape: smooth, thick in the middle and thin at its ends, glowing, repeated round the
 * middle, with the space it wraps faintly filled.
 */
export const shapeOfLine = (line: IDrawnLine, colors: string[], size: ISize): TShape => {
	const middle: TVec = [size.width / 2, size.height / 2];
	const spots = simplifyLine(line.spots, 0.004).map(
		([x, y]): TVec => [middle[0] + x * size.height, middle[1] + y * size.height],
	);
	const { points, edges } = smoothLineParts(spots, false);
	const closing =
		points.length > 2
			? [{ ...makeEdge(points[points.length - 1].id, points[0].id), isHidden: true }]
			: [];
	const drawn = { points, edges: [...edges, ...closing] };
	// Round the middle, so the colors are the same rings through every copy.
	const { minX, minY, maxX, maxY } = localBoundsOf(drawn);
	const [across, down] = [Math.max(maxX - minX, 1), Math.max(maxY - minY, 1)];
	const fromMiddle = (stops: TGradientStop[]) => ({
		kind: "radial",
		stops,
		gradientCenter: [(middle[0] - minX) / across, (middle[1] - minY) / down],
		gradientRadius: Math.min((LINE_REACH * size.height) / Math.max(across, down), 4),
		span: "shape",
	});
	const [inner, outer] = colorsOfLine(line.tint, colors);

	return newShape({
		name: "Line",
		...drawn,
		origin: middle,
		fill: PaintSchema.parse(
			fromMiddle(
				WASH_ALPHAS.map((alpha, offset) => ({ offset, color: withAlpha(colors[1], alpha) })),
			),
		),
		blend: "screen",
		stroke: StrokeSchema.parse({
			paint: fromMiddle([
				{ offset: 0, color: inner },
				{ offset: 1, color: outer },
			]),
			width: size.height * LINE_WIDTH,
			widthProfile: [
				[0, 0.15],
				[0.4, 1],
				[1, 0.1],
			],
		}),
		glow: GlowSchema.parse({ enabled: true, radius: size.height * 0.012, strength: 0.8 }),
		symmetry: symmetryOf(line.copyCount),
	});
};

/** The same, turning on as it did on the page: at a loop's first moment it's just as it was there. */
export const movingShapeOfLine = (
	line: IDrawnLine,
	colors: string[],
	size: ISize,
	seconds: number,
): TShape => {
	const shape = shapeOfLine(line, colors, size);
	const { angle } = poseAt(line.turn, seconds);

	return {
		...shape,
		// As a whole, its copies with it: a mirror doesn't stay where it was either.
		transform: { ...shape.transform, rotation: (angle * 360) / TAU },
		effects: [
			{ ...newEffect("spin"), amount: line.turn },
			{
				...newEffect("breathe"),
				amount: BREATHES.amount,
				cycleCount: BREATHES.times,
				phase: ((BREATHES.times * seconds) / TURN_SECONDS + phaseOf(line.turn)) % 1,
			},
		],
	};
};

/** A line that's drawn by itself as the start page opens, with the colors it and its visitor's have. */
export interface IFirstLine {
	/** What it looks like, repeated. */
	id: string;
	/** The set of colors it's in, by its name. */
	set: string;
	copyCount: number;
	tint: number;
	spots: TVec[];
}

/** How many spots a first line has: about what a hand leaves behind it in as long. */
const FIRST_SPOTS = 160;

const lineAlong = (at: (share: number) => TVec): TVec[] =>
	Array.from({ length: FIRST_SPOTS }, (_, i) => at(i / (FIRST_SPOTS - 1)));

/** Round an ellipse once and a little on, as a hand closes a loop. */
const loopAt =
	(middle: TVec, reach: TVec, lean: number) =>
	(share: number): TVec => {
		const angle = TAU * share * 1.02;
		const [x, y] = [reach[0] * Math.cos(angle), reach[1] * Math.sin(angle)];
		const [c, s] = [Math.cos(lean), Math.sin(lean)];

		return [middle[0] + x * c - y * s, middle[1] + x * s + y * c];
	};

/** Round and round a small circle while going round a larger one. */
const curlsAt =
	(middle: TVec, reach: number, curl: number, times: number) =>
	(share: number): TVec => {
		const angle = TAU * share;

		return [
			middle[0] + reach * Math.cos(angle) + curl * Math.cos(times * angle),
			middle[1] + reach * Math.sin(angle) + curl * Math.sin(times * angle),
		];
	};

/** Out from the middle and back, once for each reach. */
const petalsAt = (petals: { reach: number; from: number; sweep: number }[]) => (share: number) => {
	const at = Math.min(Math.floor(share * petals.length), petals.length - 1);
	const { reach, from, sweep } = petals[at];
	const along = share * petals.length - at;
	const [radius, angle] = [0.05 + reach * Math.sin(Math.PI * along), from + sweep * along];

	return [radius * Math.cos(angle), radius * Math.sin(angle)] as TVec;
};

/**
 * The lines one of which is drawn as the page opens, picked by eye from many: each is one line as
 * a hand could draw it, and is only seen to be something once it's repeated.
 */
export const FIRST_LINES: IFirstLine[] = [
	{
		id: "lace",
		...{ set: "Dusk", copyCount: 12, tint: 2 },
		spots: lineAlong(curlsAt([0, 0], 0.3, 0.16, -4)),
	},
	{
		id: "star flower",
		...{ set: "Neon", copyCount: 12, tint: 2 },
		spots: lineAlong(loopAt([0.33, 0.08], [0.42, 0.15], 0.9)),
	},
	{
		id: "lily",
		...{ set: "Candy", copyCount: 12, tint: 3 },
		spots: lineAlong(
			petalsAt([
				{ reach: 0.7, from: -0.35, sweep: 1.1 },
				{ reach: 0.4, from: 0.75, sweep: 0.9 },
			]),
		),
	},
	{
		id: "water lily",
		...{ set: "Deep sea", copyCount: 12, tint: 3 },
		spots: lineAlong(loopAt([0.36, 0.05], [0.37, 0.2], 0)),
	},
	{
		id: "chrysanthemum",
		...{ set: "Ember", copyCount: 12, tint: 3 },
		spots: lineAlong(curlsAt([0.3, 0.06], 0.2, 0.1, 4)),
	},
];

/** How far from the middle a ready line may reach, in shares of the height: it breathes and glows past that. */
const FITS = 0.43;
/** What the colors along the right edge take of the place, in px. */
const EDGE = 56;

/** A ready line as large as shows whole in a place, its copies too, clear of the colors beside it. */
export const fittedTo = (spots: TVec[], { width, height }: ISize): TVec[] => {
	const reach = Math.max(...spots.map((spot) => Math.hypot(...spot)));
	const scale = Math.min(FITS, Math.max(width / 2 - EDGE, 40) / height) / reach;

	return spots.map(([x, y]) => [x * scale, y * scale]);
};

/**
 * When a hand is at each spot of a line, as shares of the time it takes: it sets out and arrives
 * slowly, and slows where the line turns (by the cube root of how sharply, as hands do).
 */
export const handTimes = (spots: TVec[]): number[] => {
	const lengths = spots.map((spot, i) => (i === 0 ? 0 : distance(spots[i - 1], spot)));
	const whole = lengths.reduce((sum, one) => sum + one, 0);

	if (whole === 0) {
		return spots.map((_, i) => (spots.length > 1 ? i / (spots.length - 1) : 1));
	}

	let [along, passed] = [0, 0];
	const times = spots.map((spot, i) => {
		along += lengths[i];
		const [before, after] = [spots[i - 1], spots[i + 1]];
		let bend = 0;

		if (before && after) {
			const [a, b] = [
				Math.atan2(spot[1] - before[1], spot[0] - before[0]),
				Math.atan2(after[1] - spot[1], after[0] - spot[0]),
			];
			const turned = Math.abs(((b - a + 3 * Math.PI) % TAU) - Math.PI);
			bend = (turned * whole) / Math.max(lengths[i], whole / spots.length / 4);
		}

		const share = along / whole;
		const atEnds = 1 + 2.2 * Math.exp(-share / 0.05) + 2.2 * Math.exp(-(1 - share) / 0.05);
		passed += lengths[i] * (0.6 + Math.cbrt(bend) / 2) * atEnds;

		return passed;
	});

	return times.map((time) => time / passed);
};
