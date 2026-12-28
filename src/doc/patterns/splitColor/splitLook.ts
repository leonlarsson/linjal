import { SPLIT_FIGURES, SplitFigureSchema } from "#/doc/patterns/splitColor/splitColorSchema";
import { type IBounds, lerp, seededRandom } from "#/lib/math";

import type { TPatternOptions } from "../shared/parts";

import { isFlatFigure, type TSplitFigure, type TSplitKind, woundOf } from "./splitFigures";

/** What Split color is given: the figures the seed deals, how each stands, and a random look. */

/** How a figure stands by itself, in degrees: turned, seen from above, and leaning. */
const STANCES: Partial<Record<TSplitKind, [turn: number, tilt: number, angle: number]>> = {
	ring: [0, 48, -20],
	knot: [0, 66, 0],
	ball: [0, 32, 18],
	shell: [20, 24, 12],
	spring: [0, 16, 26],
	vase: [0, 18, 0],
	goblet: [0, 20, 0],
	pawn: [0, 16, 0],
	cloth: [24, 42, 0],
	cube: [34, 26, 0],
	gem: [12, 27, 0],
	crystal: [20, 16, 10],
	column: [14, 24, 0],
	pyramid: [24, 18, 0],
};

export const stanceOf = (figure: TSplitKind) => STANCES[figure] ?? [0, 0, 0];

/** Of the seed's own choice, those that are something by themselves whichever way they're drawn. */
const DEALT: TSplitKind[] = [
	"ring",
	"knot",
	"ball",
	"shell",
	"spring",
	"vase",
	"goblet",
	"cloth",
	"cube",
	"gem",
	"crystal",
	"column",
	"heart",
	"donut",
	"star",
	"flower",
	"crescent",
	"person",
];

/** How much of its room each fills, where it's wider than tall or slim. */
const ROOMS: Partial<Record<TSplitKind, number>> = {
	cloth: 1.35,
	knot: 1.08,
	ring: 1.12,
	shell: 1.05,
	spring: 0.95,
	arch: 0.95,
	person: 1.08,
	cube: 0.9,
};

/** How wide each is next to its height, where it's slim: more of those fit beside each other. */
const WIDTHS: Partial<Record<TSplitKind, number>> = {
	person: 0.6,
	vase: 0.7,
	goblet: 0.72,
	pawn: 0.7,
	column: 0.8,
	drop: 0.65,
	crystal: 0.8,
	letter: 0.65,
	cloth: 1.7,
};

/** How much further each of a few is turned than the one before, in degrees. */
const TURNED_ON = 14;

/** What there is to see: somebody's own figures, or those the seed deals. */
export const figuresIn = ({
	split,
	seed,
	box,
}: Pick<TPatternOptions, "split" | "seed"> & { box?: IBounds }): TSplitFigure[] => {
	if (!split.dealsFigures) {
		return split.figures;
	}

	const random = seededRandom(seed * 7717 + 334);
	const pick = DEALT[Math.floor(random() * DEALT.length)];
	const figure = split.subject === "any" ? pick : split.subject;
	const strays = [random(), random(), random()].map((one) => one * 2 - 1);
	const [turn, tilt, angle] = stanceOf(figure);
	const count = split.figureCount;
	const [wide, tall] = box ? [box.maxX - box.minX, box.maxY - box.minY] : [16, 9];
	const isWide = wide >= tall;
	const [long, short] = isWide ? [wide, tall] : [tall, wide];
	const isRound = woundOf({ figure }) !== null;
	// Under each other they need their height, beside each other only their width.
	const slim = isWide ? (WIDTHS[figure] ?? 1) : 1;
	const small = (k: number) => (1 - split.smallerBy) ** k;
	/** How much room so many take beside each other, each as much as it's large. */
	const upTo = (k: number) =>
		Array.from({ length: k }, (_, n) => small(n)).reduce((sum, one) => sum + one, 0) * slim;
	// Beside each other the long way, in as many rows as leave each the most room; going off into
	// the distance, always in one.
	const roomIn = (rows: number) =>
		Math.min((long * 0.93) / upTo(Math.ceil(count / rows)), short / rows) / short;
	const rows = [1, 2, 3]
		.filter((one) => one <= count && (one === 1 || split.smallerBy === 0))
		.reduce((best, one) => (roomIn(one) > roomIn(best) * 1.3 ? one : best), 1);
	const inRow = Math.ceil(count / rows);
	const room = roomIn(rows);
	// As far apart as they're large, so that a few don't stand far from each other.
	const step = (room * short * 1.02) / long;

	return Array.from({ length: count }, (_, i): TSplitFigure => {
		const row = Math.floor(i / inRow);
		const here = Math.min(inRow, count - row * inRow);
		const place = i - row * inRow;
		const along = 0.5 + (upTo(place) + (small(place) * slim) / 2 - upTo(here) / 2) * step;
		const down = (row + 0.5) / rows;
		const share = count > 1 ? i / (count - 1) : 0;
		const isFlat = isFlatFigure(figure);
		const turned = (i - (count - 1) / 2) * TURNED_ON;

		return SplitFigureSchema.parse({
			id: `f${i + 1}`,
			figure,
			x: isWide ? along : down,
			y: isWide ? down : along,
			size: room * (count > 1 ? 0.8 : 0.86) * (ROOMS[figure] ?? 1) * small(place),
			// A few of one are turned a little further each, as if it were seen going round.
			turn:
				figure === "person" ? turned : isFlat ? 0 : turn + strays[0] * (isRound ? 24 : 8) + turned,
			tilt: isFlat ? 0 : tilt + strays[1] * 9,
			angle:
				angle + strays[2] * (isFlat ? 5 : 9) + (isFlat && figure !== "person" ? turned * 0.6 : 0),
			// Small ones want finer lines to be seen by.
			lineScale:
				count > 1 ? Math.sqrt(room) * Math.exp(lerp(1.7, -0.45, share) * split.finerBy) : 1,
			letter: "A",
			pace: 1,
		});
	});
};

/** Those with narrow parts or small sides are drawn in finer lines, or there'd be too few to see them by. */
const FINENESS: Partial<Record<TSplitKind, number>> = {
	letter: 0.62,
	person: 0.6,
	arch: 0.72,
	flower: 0.72,
	star: 0.78,
	donut: 0.85,
	pawn: 0.75,
	goblet: 0.8,
	gem: 0.75,
	crystal: 0.8,
};

export const finenessOf = (figure: TSplitKind) => FINENESS[figure] ?? 1;

/** One more figure, standing as its kind does. */
export const newSplitFigure = (id: string, what?: string): TSplitFigure => {
	const figure = SPLIT_FIGURES.find((one) => one === what) ?? "ring";
	const [turn, tilt, angle] = stanceOf(figure);

	return SplitFigureSchema.parse({ id, figure, size: 0.5, turn, tilt, angle });
};

/** The styles as often as each is thrown. */
const THROWN_STYLES = [
	"scribble",
	"scribble",
	"scribble",
	"hatching",
	"hatching",
	"mesh",
	"mesh",
	"zigzag",
	"loops",
];

/** A random one's style, colors and lines, and how many figures there are. */
export const splitColorLook = <T extends Omit<TPatternOptions, "box">>(
	thrown: T,
	sets: { colors: string[] }[],
	random: () => number,
): T => {
	const [style, isOwn, dealt, bold, many, finer, count] = Array.from({ length: 7 }, random);
	const variant = THROWN_STYLES[Math.floor(style * THROWN_STYLES.length)];
	const isRow = many < 0.24;

	return {
		...thrown,
		variant,
		colors: isOwn < 0.9 ? sets[Math.floor(dealt * sets.length)].colors : thrown.colors,
		lineWidth: Math.max(Math.round(thrown.size * (0.14 + bold * 0.12) * 2) / 2, 1.5),
		lineStyle: "solid",
		lineOpacity: 1,
		split: {
			...thrown.split,
			figureCount: isRow ? 2 + Math.floor(count * 3) : 1,
			finerBy: isRow && finer < 0.7 ? 0.8 : 0,
			smallerBy: isRow && finer < 0.35 ? 0.16 : 0,
		},
	};
};

/** Each figure a Split color can draw, by name. */
export const SPLIT_FIGURE_NAMES: Record<TSplitKind, string> = {
	ring: "Ring",
	knot: "Knot",
	ball: "Ball",
	shell: "Shell",
	spring: "Spring",
	vase: "Vase",
	goblet: "Goblet",
	pawn: "Pawn",
	cloth: "Cloth",
	cube: "Cube",
	gem: "Gem",
	crystal: "Crystal",
	column: "Column",
	pyramid: "Pyramid",
	disc: "Disc",
	donut: "Donut",
	crescent: "Crescent",
	heart: "Heart",
	star: "Star",
	flower: "Flower",
	drop: "Drop",
	arch: "Arch",
	person: "Person",
	letter: "Letter",
};

export const SPLIT_ADDS = SPLIT_FIGURES.map((value) => ({
	value,
	label: SPLIT_FIGURE_NAMES[value],
}));
