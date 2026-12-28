import { makeGroup } from "#/doc/makers";
import { type TEdge, type TShape } from "#/doc/schema/shape";
import { lightnessOf, mixColors, shade, withAlpha } from "#/lib/color";
import { clamp, degToRad, distance, lerp, lerpVec, mod, type TVec } from "#/lib/math";

import { patternStrokeOf } from "../shared/marks";
import {
	backdropOf,
	cutBy,
	type IPatternMade,
	numberedIds,
	type TPatternOptions,
	throwOfId,
} from "../shared/parts";

import {
	clothShapes,
	gatherLines,
	type ILines,
	type IPiece,
	type ISeam,
	type ISide,
	insideBox,
	insideOf,
	linesShape,
	middleOfOutline,
	noiseOf,
	piecesOf,
	sidesOf,
	THROWS_APART,
	without,
} from "./cloth";
import { type IMotif, motifOf } from "./motifs";

/**
 * Sashiko: a motif in running stitch on cloth, over the whole picture or on patches pieced
 * together and mended (`patternCloth.ts`). What makes it read as sewing rather than as dashes:
 * every line of a motif (`patternMotifs.ts`) takes a whole number of stitches, none runs through
 * a place where lines meet, and where many meet they stop short of one another, so the middle
 * stays open.
 *
 * A stitch is a straight thread, also on a curve, as it is in cloth. They're gathered by color,
 * thousands to a shape.
 */

/** The most stitches laid: past it the motif is made larger, so a tiny one can't stall the page. */
const MOST_STITCHES = 10_000;

/** The most along edges, over and above those: past it theirs are longer. */
const MOST_EDGE_STITCHES = 24_000;

/** How much of a stitch an edge has to leave of it for it to be sewn, and to be sewn as it is. */
const CUT_GONE = 0.5;
const CUT_WHOLE = 0.54;

/** How much wider threads side by side are apart than one is wide. */
const STRAND_STEP = 1.12;

/** How many widths a stitch too short to be a line can have, up to its thread's. */
const WIDTH_STEPS = 6;

/** Eased from 0 to 1, and held there outside. */
const smooth = (t: number) => {
	const at = clamp(t, 0, 1);

	return at * at * (3 - 2 * at);
};

/** How long a run of places is up to each of them. */
const alongOf = (spots: TVec[]) => {
	const along = [0];

	for (let i = 1; i < spots.length; i++) {
		along.push(along[i - 1] + distance(spots[i - 1], spots[i]));
	}

	return along;
};

/** The place `at` along a line, on past its ends as they run where it's further. */
const placeOn = (spots: TVec[], along: number[], at: number): TVec => {
	let i = 1;

	while (i < along.length - 1 && along[i] < at) {
		i++;
	}

	return lerpVec(spots[i - 1], spots[i], (at - along[i - 1]) / (along[i] - along[i - 1]));
};

// ---- The stitches that fit a motif's lines

/**
 * How far from each end of a motif's lines the thread has to stop so that no two of those
 * meeting there touch: `apart` between any two of them, in motif sizes. Few lines need little and
 * a star of twelve much more; lines that leave side by side (two circles where they touch) need
 * the most, so it's found by trying rather than by the angle between them.
 */
const roomAtEnds = (motif: IMotif, apart: number): [number, number][] => {
	const [u, v] = motif.repeat;
	const keyOf = ([x, y]: TVec) => `${Math.round(x * 500)},${Math.round(y * 500)}`;
	interface IEnd {
		spots: TVec[];
		along: number[];
	}
	const byPlace = new Map<string, IEnd[]>();
	const own = motif.lines.map(({ spots }): [IEnd, IEnd] => {
		const back = [...spots].reverse();

		return [
			{ spots, along: alongOf(spots) },
			{ spots: back, along: alongOf(back) },
		];
	});

	for (let i = -2; i <= 2; i++) {
		for (let j = -2; j <= 2; j++) {
			const by: TVec = [u[0] * i + v[0] * j, u[1] * i + v[1] * j];

			for (const { spots, along } of own.flat()) {
				const moved = spots.map((at): TVec => [at[0] + by[0], at[1] + by[1]]);
				const key = keyOf(moved[0]);
				byPlace.set(key, [...(byPlace.get(key) ?? []), { spots: moved, along }]);
			}
		}
	}

	const roomAt = ({ spots, along }: IEnd) => {
		const others = (byPlace.get(keyOf(spots[0])) ?? []).filter(
			(other) => distance(other.spots[1], spots[1]) > 1e-6,
		);
		const isClear = (at: number) => {
			const place = placeOn(spots, along, at);

			return others.every(
				(other) => distance(placeOn(other.spots, other.along, at), place) >= apart,
			);
		};
		let [low, high] = [0, (along.at(-1) as number) * 0.4];

		for (let step = 0; step < 16; step++) {
			const middle = (low + high) / 2;

			if (isClear(middle)) {
				high = middle;
			} else {
				low = middle;
			}
		}

		return high;
	};

	return own.map(([start, end]) => [roomAt(start), roomAt(end)]);
};

/** A motif as pieces are sewn with it: its recipe, and how large it is against the pattern's size. */
interface ISizedMotif {
	motif: IMotif;
	scale: number;
}

/**
 * From one stitch to the next in a motif, as a share of the pattern's size, which is alike however
 * large the motif is; but where each of its lines is one stitch, that's as long as they are.
 */
const pitchOf = (
	{ motif, scale }: ISizedMotif,
	{ stitchLength, stitchGap }: TPatternOptions["sashiko"],
) =>
	motif.isOneStitch
		? Math.min(...motif.lines.map(({ spots }) => distance(spots[0], spots[1]))) * scale
		: stitchLength * (1 + stitchGap);

/** How many stitches a line of a motif takes, by the motif's own measure: grown, it keeps them. */
const stitchesOn = (sized: ISizedMotif, length: number, sashiko: TPatternOptions["sashiko"]) =>
	sized.motif.isOneStitch
		? 1
		: Math.max(Math.round((length * sized.scale) / pitchOf(sized, sashiko)), 1);

/** How a pattern is stitched, in px: worked out once and shared by all its pieces. */
interface ISewing {
	size: number;
	/** How wide one thread is, and all of a stitch's threads together. */
	thread: number;
	wide: number;
	/** How long a stitch is that has all the room it wants, and the gap after it. */
	stitch: number;
	gap: number;
}

/** The thickest thread that leaves a stitch longer than all its threads are wide. */
const threadFor = (stitch: number, { strandCount }: TPatternOptions["sashiko"]) =>
	(stitch * 0.62) / (1 + (strandCount - 1) * 0.6);

/** The smallest size that takes no more stitches than there may be. */
const finestSewn = ({ box, sashiko }: TPatternOptions, motifs: ISizedMotif[]) => {
	const area = (box.maxX - box.minX) * (box.maxY - box.minY);
	// How many stitches the closest-sewn motif has to a square of its size.
	const densest = Math.max(
		...motifs.map((sized) => {
			const [u, v] = sized.motif.repeat;
			const count = sized.motif.lines.reduce(
				(sum, { spots }) => sum + stitchesOn(sized, alongOf(spots).at(-1) as number, sashiko),
				0,
			);

			return count / Math.abs(u[0] * v[1] - u[1] * v[0]) / sized.scale ** 2;
		}),
	);

	return Math.sqrt((area * densest * sashiko.strandCount) / MOST_STITCHES);
};

const sewingOf = (options: TPatternOptions, motifs: ISizedMotif[]): ISewing => {
	const { lineWidth, sashiko } = options;
	const size = Math.max(options.size, finestSewn(options, motifs));
	const stitch = size * sashiko.stitchLength;
	// A motif made smaller than the rest makes none but its own thread finer (`finerFor()`).
	const shortest =
		(size *
			Math.min(
				...motifs.map(({ motif, scale }) => pitchOf({ motif, scale: Math.max(scale, 1) }, sashiko)),
			)) /
		(1 + sashiko.stitchGap);
	const thread = Math.min(lineWidth, threadFor(shortest, sashiko));

	return {
		size,
		thread,
		wide: thread * (1 + (sashiko.strandCount - 1) * STRAND_STEP),
		stitch,
		gap: stitch * sashiko.stitchGap,
	};
};

/** The sewing with thread fine enough for a motif so small that its stitches are too short for the rest's. */
const finerFor = (sized: ISizedMotif, sewing: ISewing, sashiko: TPatternOptions["sashiko"]) => {
	const stitch = (sewing.size * pitchOf(sized, sashiko)) / (1 + sashiko.stitchGap);
	const thread = Math.min(sewing.thread, threadFor(stitch, sashiko));

	return thread === sewing.thread
		? sewing
		: { ...sewing, thread, wide: thread * (1 + (sashiko.strandCount - 1) * STRAND_STEP) };
};

/** A motif's line at its size on the page, with where its stitches lie along it. */
interface ILaidLine {
	spots: TVec[];
	along: number[];
	part: number;
	/** Where its first stitch starts and its last one ends. */
	from: number;
	to: number;
	/** How many it takes, how long one is, and from one to the next. */
	count: number;
	stitch: number;
	pitch: number;
	middle: TVec;
	/** How far from its middle any of it is. */
	reach: number;
}

/** A motif's lines at their size, each with the whole number of stitches that fits it. */
const laidLinesOf = (
	sized: ISizedMotif,
	{ size: ownSize, thread, wide }: ISewing,
	{ sashiko }: TPatternOptions,
): ILaidLine[] => {
	const { stitchGap, meetingGap } = sashiko;
	const { motif } = sized;
	const size = ownSize * sized.scale;
	const gap = (pitchOf(sized, sashiko) * ownSize * stitchGap) / (1 + stitchGap);
	const rooms = roomAtEnds(motif, ((wide + thread * 0.35) / size) * Math.max(meetingGap, 0.001));
	// Lines that part very slowly may touch at their tips: a hole that large would show as one.
	const most = (gap * 1.1 + wide * 0.8) * Math.max(meetingGap, 1);

	return motif.lines.map(({ spots: own, part }, i) => {
		const spots = own.map((at): TVec => [at[0] * size, at[1] * size]);
		const along = alongOf(spots);
		const length = along.at(-1) as number;
		const roomOf = (room: number) =>
			clamp(
				Math.max(Math.min(room * size, most) - thread / 2, gap * 0.5 * Math.min(meetingGap, 1)),
				0,
				length * 0.42,
			);
		const [from, to] = [roomOf(rooms[i][0]), length - roomOf(rooms[i][1])];
		const count = stitchesOn(sized, length / size, sashiko);
		const stitch = (to - from) / (count + (count - 1) * stitchGap);
		const middle = placeOn(spots, along, length / 2);

		return {
			spots,
			along,
			part,
			from,
			to,
			count,
			stitch,
			pitch: stitch * (1 + stitchGap),
			middle,
			reach: Math.max(...spots.map((at) => distance(at, middle))),
		};
	});
};

// ---- What moves: stitches come out and go in again, and take their next color

/** How much of the way across the front takes to pull a stitch out, or sew it. */
const PULL = 0.05;
/** How much of the way across a change of color takes, one thread out and the next in. */
const CHANGE = 0.06;

/** When a change that runs across the picture comes to a place, from 0 to 1, each line a little its own. */
const orderIn =
	({ box }: TPatternOptions) =>
	(at: TVec, thrown: number) => {
		const wide = box.maxX - box.minX;
		const tall = (box.maxY - box.minY) * 0.35;
		const across =
			(at[0] - box.minX + ((at[1] - box.minY) * tall) / (box.maxY - box.minY)) / (wide + tall);

		return clamp(across, 0, 1) * 0.94 + thrown * 0.06;
	};

/**
 * What `flowShift` leaves of a stitch, as shares of it: a front goes across that pulls the
 * stitches out, from their starts, and one behind it that sews them in again.
 */
const sewnIn = ({ flowShift, sashiko: { unpickedShare } }: TPatternOptions) => {
	const flow = mod(flowShift, 1);
	const front = flow * (1 + unpickedShare + PULL * 2);

	return (order: number): [number, number] => {
		const since = front - order;

		if (flow === 0 || since <= 0 || since >= unpickedShare + PULL) {
			return [0, 1];
		}

		if (since < PULL) {
			return [smooth(since / PULL), 1];
		}

		return since <= unpickedShare ? [1, 1] : [0, smooth((since - unpickedShare) / PULL)];
	};
};

/** What a stitch is sewn in, and how much of it is there while it changes color. */
interface IThreadLook {
	color: string;
	/** Its color's place among them, between two for one mixed of both. */
	place: number;
	left: number;
}

/**
 * The color of each stitch: by what the threads are colored by, and turned by `colorOffset`,
 * where each in its order is taken out and sewn again in the next color that reads on its cloth.
 * The cloth keeps its own.
 */
const threadLooksIn = (options: TPatternOptions) => {
	const { box, colors, colorOffset, lineColor, sashiko } = options;
	const turned = mod(colorOffset, 1);
	const placeOf = (piece: IPiece, part: number, at: TVec) => {
		switch (sashiko.threadColoring) {
			case "patch":
				return piece.index;
			case "motif":
				return piece.motifPlace;
			case "line":
				return part;
			case "blend": {
				const [across, down] = [
					(at[0] - box.minX) / (box.maxX - box.minX),
					(at[1] - box.minY) / (box.maxY - box.minY),
				];
				// In six steps from each to the next, as thread dyed along its length runs.
				const steps = (piece.threads.length - 1) * 6;

				return Math.round(clamp(across * 0.62 + down * 0.38, 0, 1) * steps) / 6;
			}
			default:
				return 0;
		}
	};

	/** `threadOffset` is how many colors on from the piece's own the thread is. */
	return (piece: IPiece, part: number, at: TVec, order: number, threadOffset = 0): IThreadLook => {
		if (lineColor) {
			return { color: lineColor, place: 1, left: 1 };
		}

		const { threads } = piece;
		const place = placeOf(piece, part, at) + threadOffset;
		const isTurning = turned > 0 && threads.length > 1;
		// A whole turn takes every thread once through its colors, a sweep across to each.
		const sweeps = isTurning ? turned * threads.length : 0;
		const since = (sweeps % 1) * (1 + CHANGE * 2) - CHANGE - order;
		const now = place + Math.floor(sweeps) + (isTurning && since > 0 ? 1 : 0);
		const threadAt = (step: number) => threads[mod(step, threads.length)];
		const [on, between] = [threadAt(Math.floor(now)), now - Math.floor(now)];

		return {
			color:
				between === 0
					? colors[on]
					: mixColors(colors[on], colors[threadAt(Math.floor(now) + 1)], between),
			place: on + between,
			left: isTurning ? smooth(Math.abs(since) / CHANGE) : 1,
		};
	};
};

// ---- Sewing

/** One stitch as it's asked for, before what cuts it off. */
interface IStitch {
	from: TVec;
	to: TVec;
	/** How long it would be uncut. */
	whole: number;
	/** What keeps it on its piece, and how high that lies: it's hidden by the mends above it. */
	sides: ISide[];
	layer: number;
	look: IThreadLook;
	/** How thick its thread is. */
	thread: number;
	/** The stretch of it that's in the cloth. */
	sewn: [number, number];
	/** Its own throws, each by a number of its own. */
	throwOf: (what: number) => number;
}

/** The stitches of one color, in one thickness. */
interface IThread {
	color: string;
	place: number;
	thread: number;
	lines: ILines;
}

/** What the pattern is sewn with: takes stitches, and gives what they came to by color. */
const sewer = (options: TPatternOptions, sewing: ISewing, pieces: IPiece[]) => {
	const { box, lineEnds, sashiko } = options;
	const byLook = new Map<string, IThread>();
	const idOf = numberedIds("s");
	// Mends a little larger than they are, so what's sewn under one stops before it.
	const mends = pieces
		.filter((piece) => piece.isMend)
		.map(({ outline, layer }) => {
			const middle = middleOfOutline(outline);

			return {
				layer,
				sides: sidesOf(outline, () => -(sewing.thread * 0.9 + sewing.gap * 0.25)),
				middle,
				reach: Math.max(...outline.map((at) => distance(at, middle))) + sewing.stitch,
			};
		});

	/** The mends over each layer of the cloth. */
	const over = sashiko.mends.map((_, i) => mends.filter((mend) => mend.layer > i));

	/** The stretches of a line on one layer that no mend lies over. */
	const pastMends = (from: TVec, to: TVec, kept: [number, number], layer: number) => {
		let stretches = [kept];

		for (const { sides, middle, reach } of over[layer] ?? []) {
			if (distance(from, middle) > reach + distance(from, to)) {
				continue;
			}

			const covered = insideOf(from, to, sides);
			stretches = covered ? without(stretches, covered) : stretches;
		}

		return stretches;
	};

	const draw = (
		from: TVec,
		to: TVec,
		{
			whole,
			look: { color, place },
			thread,
			throwOf,
		}: Pick<IStitch, "whole" | "look" | "thread" | "throwOf">,
	) => {
		const length = distance(from, to);

		if (length < thread * 0.8) {
			return;
		}

		const along: TVec = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
		// Shorter than the thread is wide it's a dot, in a few sizes, so they stay few shapes.
		const isDot = length < thread;
		const width = isDot
			? (thread * Math.round((length / thread) * WIDTH_STEPS)) / WIDTH_STEPS
			: null;
		// Its round ends are part of its length.
		const end = Math.min(lineEnds === "flat" ? 0 : thread / 2, length / 2 - 0.01);
		const key = `${color} ${thread}`;
		const sewn = byLook.get(key) ?? { color, place, thread, lines: gatherLines(idOf) };
		byLook.set(key, sewn);
		const { lines } = sewn;
		const strays = sashiko.wobble * whole * 0.3;

		for (let strand = 0; strand < sashiko.strandCount; strand++) {
			const side = (strand - (sashiko.strandCount - 1) / 2) * thread * STRAND_STEP;
			// Threads beside the first lie by it, not quite as it does.
			const offAt = (what: number) =>
				side +
				(throwOf(what) - 0.5) * strays +
				(strand === 0 ? 0 : (throwOf(what + strand * 10) - 0.5) * strays * 0.35);
			const [offA, offB] = [offAt(1), offAt(2)];
			const seen = insideBox(
				[from[0] + along[0] * end - along[1] * offA, from[1] + along[1] * end + along[0] * offA],
				[to[0] - along[0] * end - along[1] * offB, to[1] - along[1] * end + along[0] * offB],
				box,
			);

			if (!seen) {
				continue;
			}

			const [a, b] = seen;
			const bow = (throwOf(3 + strand * 10) - 0.5) * sashiko.slack * (length - thread) * 0.55;
			const isCut = distance(a, b) < length - end * 2 - 0.01;

			if (isDot || isCut || Math.abs(bow) < 0.05) {
				lines.add(a, b, { width });
				continue;
			}

			const third: TVec = [(b[0] - a[0]) / 3, (b[1] - a[1]) / 3];
			const out: TVec = [-along[1] * bow, along[0] * bow];
			lines.add(a, b, {
				handleA: [third[0] + out[0], third[1] + out[1]],
				handleB: [-third[0] + out[0], -third[1] + out[1]],
			});
		}
	};

	const sew = (stitch: IStitch) => {
		const { from, to, whole, sides, layer, look, sewn } = stitch;
		const kept = insideOf(from, to, sides);

		if (!kept) {
			return;
		}

		const length = distance(from, to);

		for (const [low, high] of pastMends(from, to, kept, layer)) {
			const share = ((high - low) * length) / whole;
			// Cut by an edge, a stitch is never a crumb: it goes, quickly, before it's as short as that.
			const cut = high - low < 0.999 ? clamp((share - CUT_GONE) / (CUT_WHOLE - CUT_GONE), 0, 1) : 1;
			const left = Math.min(cut, look.left);
			const middle = (low + high) / 2;
			const [start, end] = [lerp(middle, low, left), lerp(middle, high, left)];
			draw(
				lerpVec(from, to, lerp(start, end, sewn[0])),
				lerpVec(from, to, lerp(start, end, sewn[1])),
				stitch,
			);
		}
	};
	/** In the order of the colors, whichever was sewn first, so it holds as threads come and go. */
	const threads = () =>
		[...byLook.values()].sort((a, b) => a.place - b.place || b.thread - a.thread);

	return { sew, pastMends, threads };
};

type TSewer = ReturnType<typeof sewer>;

/** What every piece's sewing goes by. */
interface IWork {
	options: TPatternOptions;
	sewing: ISewing;
	sewer: TSewer;
	orderOf: ReturnType<typeof orderIn>;
	sewnOf: ReturnType<typeof sewnIn>;
	lookOf: ReturnType<typeof threadLooksIn>;
	/** The motifs' own lines, as marked on the cloth before it was sewn. */
	marked: ILines;
}

/** Whether a line lies along the picture's own edge, `by` in from it. */
const isAlongEdge = (from: TVec, to: TVec, box: TPatternOptions["box"], by: number) => {
	const isOn = (axis: 0 | 1, edge: number) =>
		Math.abs(from[axis] - edge) < 0.01 && Math.abs(to[axis] - edge) < 0.01;

	return (
		isOn(0, box.minX + by) ||
		isOn(0, box.maxX - by) ||
		isOn(1, box.minY + by) ||
		isOn(1, box.maxY - by)
	);
};

const isOpen = (from: TVec, to: TVec, box: TPatternOptions["box"]) => isAlongEdge(from, to, box, 0);

type THem = TPatternOptions["sashiko"]["hems"][number];
type TSeam = TPatternOptions["sashiko"]["seams"][number];

/** How far in from the picture's edge a hem's rows are, and where what's sewn inside them starts. */
const hemRowsOf = (
	{ rowCount, inset, spacing }: THem,
	{ size, stitch, wide }: ISewing,
): { rows: number[]; inside: number } => {
	const step = stitch * 0.6 + wide * 1.4;
	const rows = Array.from(
		{ length: rowCount },
		(_, row) => (row * spacing + 0.8) * step + inset * size,
	);
	const inside = ((rows.length - 1) * spacing + 1 + 0.35) * step + inset * size;

	return { rows, inside: rows.length > 0 ? inside : 0 };
};

/** Where the motifs start inside every hem there is. */
const insideHems = ({ sashiko }: TPatternOptions, sewing: ISewing) =>
	Math.max(0, ...sashiko.hems.map((hem) => hemRowsOf(hem, sewing).inside));

/** Marks a line on the cloth to sew along, as far as it's on the piece and in the picture. */
const mark = (
	from: TVec,
	to: TVec,
	piece: IPiece,
	sides: ISide[],
	{ options: { box }, sewer: { pastMends }, marked }: IWork,
) => {
	const kept = insideOf(from, to, sides);

	for (const [low, high] of kept ? pastMends(from, to, kept, piece.layer) : []) {
		const seen = insideBox(lerpVec(from, to, low), lerpVec(from, to, high), box);

		if (seen) {
			marked.add(...seen);
		}
	}
};

/** A motif ready to sew: its lines at their size, and the sewing that goes with it. */
interface ILaidMotif extends ISizedMotif {
	lines: ILaidLine[];
	sewing: ISewing;
}

/** How far in from a piece's edges its motif stops, so that it's clear of every seam. */
const roomInsideSeams = ({ sashiko }: TPatternOptions, { size, stitch, gap, thread }: ISewing) => {
	const rooms = sashiko.seams.flatMap(({ style, inset, stitchScale }) => {
		const long = stitch * stitchScale;

		switch (style) {
			case "running":
				return stitch * 0.95 + thread + inset * size;
			case "whip":
				return long * 0.75 + thread * 0.6;
			case "cross":
				return long * 0.65 + thread * 0.6;
			default:
				return [];
		}
	});

	return rooms.length > 0 ? Math.max(...rooms) : thread * 0.7 + gap * 0.3;
};

/** Sews a piece's motif over it, from its middle out. */
const sewMotif = (
	piece: IPiece,
	{ motif, scale, lines, sewing }: ILaidMotif,
	isPieced: boolean,
	work: IWork,
) => {
	const {
		options,
		sewer: { sew },
		orderOf,
		sewnOf,
		lookOf,
	} = work;
	const { box, angle, lineDashOffset, sashiko, seed } = options;
	const { size, stitch, thread } = sewing;
	const march = mod(lineDashOffset, 1);
	const roomInside = roomInsideSeams(options, work.sewing);
	const hem = insideHems(options, work.sewing);
	const sides = sidesOf(piece.outline, (from, to) =>
		!piece.isMend && isOpen(from, to, box) ? hem || -size * 2 : isPieced ? roomInside : -size * 2,
	);
	const middle = middleOfOutline(piece.outline);
	const turn = degToRad(angle + piece.motifTurn);
	const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
	const step = size * scale;
	const [u, v] = motif.repeat.map((at): TVec => [at[0] * step, at[1] * step]);
	// Which repeats can reach the piece, from its corners turned back.
	const whole = u[0] * v[1] - u[1] * v[0];
	const corners = piece.outline.map((at): TVec => {
		const [dx, dy] = [at[0] - middle[0], at[1] - middle[1]];
		const [x, y] = [dx * cos + dy * sin, dy * cos - dx * sin];

		return [(x * v[1] - y * v[0]) / whole, (y * u[0] - x * u[1]) / whole];
	});
	const reachOf = (axis: 0 | 1) => [
		Math.floor(Math.min(...corners.map((at) => at[axis]))) - 2,
		Math.ceil(Math.max(...corners.map((at) => at[axis]))) + 2,
	];
	const [[lowI, highI], [lowJ, highJ]] = [reachOf(0), reachOf(1)];
	const isNear = (at: TVec, reach: number) =>
		sides.every(
			({ on, inward, room }) =>
				(at[0] - on[0]) * inward[0] + (at[1] - on[1]) * inward[1] > room - reach,
		);

	const sewLine = (one: ILaidLine, onPage: (at: TVec) => TVec, row: number, own: number) => {
		const lineMiddle = onPage(one.middle);

		if (!isNear(lineMiddle, one.reach + stitch)) {
			return;
		}

		if (sashiko.chalkStrength > 0) {
			// A curve in half as many pieces is as good for so fine a line.
			const spots = one.spots.filter((_, i) => i % 2 === 0 || i === one.spots.length - 1);
			spots.slice(1).forEach((spot, i) => {
				mark(onPage(spots[i]), onPage(spot), piece, sides, work);
			});
		}

		const lineThrow = noiseOf(seed, row, own, 71);

		for (let slot = march > 0 ? -1 : 0; slot < one.count; slot++) {
			// Moved on by a whole stitch it looks as the next one did, so a loop has no seam.
			const throwOf = (what: number) => {
				const now = noiseOf(seed ^ (what * 7919), row, own, slot);

				return march === 0
					? now
					: lerp(now, noiseOf(seed ^ (what * 7919), row, own, slot + 1), smooth(march));
			};
			const start = one.from + (slot + march) * one.pitch;
			const uneven = sashiko.lengthVariation * one.stitch * 0.42;
			const low = Math.max(start + (throwOf(4) - 0.5) * uneven, one.from);
			const high = Math.min(start + one.stitch + (throwOf(5) - 0.5) * uneven, one.to);

			if (high <= low) {
				continue;
			}

			const from = onPage(placeOn(one.spots, one.along, low));
			const to = onPage(placeOn(one.spots, one.along, high));
			const order = orderOf([(from[0] + to[0]) / 2, (from[1] + to[1]) / 2], lineThrow);
			sew({
				from,
				to,
				whole: one.stitch,
				sides,
				layer: piece.layer,
				thread,
				look: lookOf(piece, one.part, lineMiddle, order),
				sewn: sewnOf(order),
				throwOf,
			});
		}
	};

	for (let i = lowI; i <= highI; i++) {
		for (let j = lowJ; j <= highJ; j++) {
			const [left, top] = [u[0] * i + v[0] * j, u[1] * i + v[1] * j];
			const onPage = (at: TVec): TVec => {
				const [x, y] = [at[0] + left, at[1] + top];

				return [middle[0] + x * cos - y * sin, middle[1] + x * sin + y * cos];
			};
			const row = Math.imul(i, 4099) ^ Math.imul(j, 65537);
			lines.forEach((one, which) => {
				sewLine(one, onPage, row, Math.imul(piece.index, 1009) + which);
			});
		}
	}
};

/** A line along an edge to sew along, or over where two pieces meet, by one of the lists of those. */
interface IEdgeLine {
	from: TVec;
	to: TVec;
	style: TSeam["style"];
	own: Pick<THem | TSeam, "stitchScale" | "threadOffset">;
	/** Which it is among its piece's, as its throws go by. */
	which: number;
}

/** How far on the lines are numbered of each hem or seam after the first, by its id. */
const LINES_APART = THROWS_APART * 10;

const ringOf = (corners: TVec[]) =>
	corners.map((from, i): [TVec, TVec] => [from, corners[(i + 1) % corners.length]]);

/** The lines `by` in from a piece's edges, or as far in as the hems where that's the picture's own. */
const linesInside = (piece: IPiece, by: number, { options, sewing }: IWork) => {
	const { box } = options;
	const { outline, isMend } = piece;
	const hem = insideHems(options, sewing);
	const inset = ringOf(outline).reduce((left, [from, to]) => {
		const isAtEdge = !isMend && isOpen(from, to, box);

		if (isAtEdge && hem === 0) {
			return left;
		}

		const [{ on, inward }] = sidesOf([from, to, middleOfOutline(outline)], () => 0);
		const room = isAtEdge ? hem : by;

		return cutBy(
			left,
			[on[0] + inward[0] * room, on[1] + inward[1] * room],
			[-inward[0], -inward[1]],
		);
	}, outline);

	return ringOf(inset).filter(([from, to]) => isMend || !isAlongEdge(from, to, box, hem));
};

/** How far in from a seam it's sewn down in running stitch. */
const besideSeam = ({ size, stitch, thread }: ISewing, inset = 0) =>
	stitch * 0.42 + thread * 0.5 + inset * size;

/** What a piece has of the rows round the picture's own edge, each a ring that turns the corners. */
const hemLinesOf = (piece: IPiece, isPieced: boolean, work: IWork): IEdgeLine[] => {
	const { options, sewing } = work;
	const { box, sashiko } = options;
	const hems = sashiko.hems.filter((hem) => hem.rowCount > 0);

	if (piece.isMend || hems.length === 0) {
		return [];
	}

	const sides = sidesOf(piece.outline, () => 0);
	// Numbered on from the lines a running seam has here, whatever its seams are sewn in.
	const first = isPieced ? linesInside(piece, besideSeam(sewing), work).length : 0;

	return hems.flatMap((hem) => {
		const lines = hemRowsOf(hem, sewing).rows.flatMap((by) => {
			const [left, top, right, bottom] = [
				box.minX + by,
				box.minY + by,
				box.maxX - by,
				box.maxY - by,
			];

			if (right <= left || bottom <= top) {
				return [];
			}

			return ringOf([
				[left, top],
				[right, top],
				[right, bottom],
				[left, bottom],
			]).flatMap(([from, to]) => {
				const kept = insideOf(from, to, sides);

				return kept ? [{ from: lerpVec(from, to, kept[0]), to: lerpVec(from, to, kept[1]) }] : [];
			});
		});
		const which = first + throwOfId(hem.id) * LINES_APART;

		return lines.map((line, i) => ({ ...line, style: "running", own: hem, which: which + i }));
	});
};

/** The lines a piece's edges are sewn down along: just inside its own, or right on its seams. */
const seamLinesOf = (piece: IPiece, place: number, cuts: ISeam[], work: IWork): IEdgeLine[] => {
	const { options, sewing } = work;

	return options.sashiko.seams.flatMap((seam) => {
		const { id, style, inset } = seam;

		if (style === "none") {
			return [];
		}

		const lines =
			style === "running"
				? linesInside(piece, besideSeam(sewing, inset), work)
				: piece.isMend
					? ringOf(piece.outline)
					: cuts
							.filter((cut) => cut.piece === place)
							.map(({ from, to }): [TVec, TVec] => [from, to]);
		const which = throwOfId(id) * LINES_APART;

		return lines.map(([from, to], i) => ({ from, to, style, own: seam, which: which + i }));
	});
};

/** How long an edge's stitches are, and how far it is from one to the next. */
const edgeStitchOf = ({ style, own }: IEdgeLine, { stitch, gap, wide }: ISewing, longer = 1) => {
	const long = stitch * own.stitchScale * longer;

	return {
		stitch: long,
		gap: gap * longer,
		pitch: style === "running" ? long + gap * longer : Math.max(long * 0.95, wide * 2.4),
	};
};

/** How much longer the stitches along the edges are made so that there are never too many. */
const longerFor = (lines: IEdgeLine[], sewing: ISewing, { sashiko }: TPatternOptions) => {
	const count = lines.reduce((sum, line) => {
		const each = line.style === "cross" ? 2 : 1;

		return sum + (distance(line.from, line.to) / edgeStitchOf(line, sewing).pitch) * each;
	}, 0);

	return Math.max((count * sashiko.strandCount) / MOST_EDGE_STITCHES, 1);
};

/** Sews along a piece's edges in stitches of their own length, out from the middle of each, so it's alike at both ends. */
const sewEdges = (piece: IPiece, lines: IEdgeLine[], longer: number, work: IWork) => {
	const {
		options,
		sewing,
		sewer: { sew },
		orderOf,
		sewnOf,
		lookOf,
	} = work;
	const { sashiko, seed } = options;

	for (const line of lines) {
		const { from: start, to: finish, style, own, which } = line;
		const { stitch, gap, pitch } = edgeStitchOf(line, sewing, longer);
		const length = distance(start, finish);

		if (length < stitch) {
			continue;
		}

		const isOverSeam = style !== "running";
		const along: TVec = [(finish[0] - start[0]) / length, (finish[1] - start[1]) / length];
		const room = (isOverSeam ? stitch : gap) * 0.5;
		const sides: ISide[] = [
			{ on: start, inward: along, room },
			{ on: finish, inward: [-along[0], -along[1]], room },
		];

		if (sashiko.chalkStrength > 0 && !isOverSeam) {
			mark(start, finish, piece, [], work);
		}

		// Shorter than the rest, they're in thread fine enough for it.
		const thread =
			own.stitchScale < 1 ? Math.min(sewing.thread, threadFor(stitch, sashiko)) : sewing.thread;
		const most = Math.ceil(length / 2 / pitch);

		for (let slot = -most; slot < most; slot++) {
			const throwOf = (what: number) =>
				noiseOf(seed ^ (what * 7919), slot, 90_000 + piece.index, which);
			const middle = lerpVec(start, finish, 0.5 + ((slot + 0.5) * pitch) / length);
			const order = orderOf(middle, 0.5);
			const uneven = 1 + (throwOf(4) - 0.5) * 0.4 * sashiko.lengthVariation;
			// Along the edge, or over the seam: aslant one way, or both ways for a cross.
			const ways: TVec[] = !isOverSeam
				? [[0.5, 0]]
				: style === "whip"
					? [[0.08, 0.46]]
					: [
							[0.36, 0.44],
							[-0.36, 0.44],
						];

			for (const [on, over] of ways) {
				const half: TVec = [
					(along[0] * on - along[1] * over) * stitch * uneven,
					(along[1] * on + along[0] * over) * stitch * uneven,
				];
				const from: TVec = [middle[0] - half[0], middle[1] - half[1]];
				const to: TVec = [middle[0] + half[0], middle[1] + half[1]];
				sew({
					from,
					to,
					whole: distance(from, to),
					sides,
					layer: piece.layer,
					thread,
					look: lookOf(piece, 0, middle, order, own.threadOffset),
					sewn: sewnOf(order),
					throwOf,
				});
			}
		}
	}
};

// ---- What it's all drawn as

/** A stitch without its bow, where that's less than would be seen: dashes along a curve take long to draw. */
const unbent = (edge: TEdge, least: number): TEdge => {
	const { handleA: a, handleB: b } = edge;

	return a && b && Math.hypot(a[0] + b[0], a[1] + b[1]) / 2 < least
		? { ...edge, handleA: null, handleB: null }
		: edge;
};

/** The threads as shapes: their shadow on the cloth, themselves by color, and their twist. */
const threadShapes = (
	threads: IThread[],
	{ thread: usual }: ISewing,
	options: TPatternOptions,
	groupId: string,
): TShape[] => {
	const { box, lineOpacity, sashiko } = options;
	const strokeOf = (color: string, thread: number) =>
		patternStrokeOf(
			{ ...options, lineStyle: "solid", lineWidth: thread, lineDashOffset: 0 },
			{ kind: "solid", color },
		);
	const shadowOf = (thread: number): TShape[] => {
		const above = threads.filter((one) => one.thread === thread);
		const shadow = {
			points: above.flatMap(({ lines }) =>
				lines.points.map((at) => ({
					...at,
					x: Math.min(at.x + thread * 0.16, box.maxX),
					y: Math.min(at.y + thread * 0.34, box.maxY),
				})),
			),
			edges: above.flatMap(({ lines }) => lines.edges),
		};

		return sashiko.relief > 0 && shadow.edges.length > 0
			? [
					linesShape("Thread shadow", groupId, shadow, box, {
						...strokeOf(withAlpha("#000000", 0.42 * sashiko.relief), thread),
						width: thread * 1.15,
					}),
				]
			: [];
	};
	// The turns of the thread, as fine ribs across it, where it's thick enough for them to show.
	const twistOf = (thread: number) => sashiko.relief * lineOpacity * smooth((thread - 1.4) / 0.8);
	const nameOf = (what: string, { place, thread }: IThread) =>
		`${thread < usual ? "Fine " : ""}${thread < usual ? what.toLowerCase() : what} ${Math.round((place + 1) * 100) / 100}`;
	const thicknesses = [...new Set(threads.map((one) => one.thread))].sort((a, b) => b - a);

	return [
		...thicknesses.flatMap(shadowOf),
		...threads.map((one) =>
			linesShape(nameOf("Thread", one), groupId, one.lines, box, strokeOf(one.color, one.thread)),
		),
		...threads.flatMap((one) => {
			const { color, thread } = one;
			const { points, edges } = one.lines;
			const twist = twistOf(thread);

			if (twist <= 0) {
				return [];
			}

			const strength = (lightnessOf(color) > 0.8 ? 0.5 : 0.75) * twist;
			const ribbed = edges.filter((edge) => edge.width === null);
			const lines = { points, edges: ribbed.map((edge) => unbent(edge, thread * 0.1)) };

			return [
				linesShape(nameOf("Twist", one), groupId, lines, box, {
					...strokeOf(withAlpha(shade(color, -0.3), strength), thread),
					width: thread * 0.84,
					cap: "butt",
					dashLength: thread * 0.14,
					dashGap: thread * 0.4,
				}),
			];
		}),
	];
};

/** How a piece's motif is asked for: one recipe at one size is laid out once for all it's on. */
const sizedKeyOf = ({ motif, motifScale }: IPiece) => `${motif} ${motifScale}`;

/** Each motif the pieces are sewn with, at each of the sizes it's asked for. */
const sizedMotifsOf = (pieces: IPiece[], seed: number) =>
	new Map(
		pieces.map((piece): [string, ISizedMotif] => [
			sizedKeyOf(piece),
			{ motif: motifOf(piece.motif, seed), scale: piece.motifScale },
		]),
	);

/** The smallest size that still makes the motifs smaller in this box. */
export const finestSashiko = (options: TPatternOptions) =>
	finestSewn(options, [...sizedMotifsOf(piecesOf(options).pieces, options.seed).values()]);

export const sashikoIn = (options: TPatternOptions): IPatternMade => {
	const { box, colors, sashiko, seed } = options;
	const group = makeGroup("Sashiko");
	const { pieces, seams } = piecesOf(options);
	const isPieced = pieces.length > 1;
	const sized = sizedMotifsOf(pieces, seed);
	const sewing = sewingOf(options, [...sized.values()]);
	const laid = new Map(
		[...sized].map(([key, one]): [string, ILaidMotif] => {
			const own = finerFor(one, sewing, sashiko);

			return [key, { ...one, lines: laidLinesOf(one, own, options), sewing: own }];
		}),
	);
	const work: IWork = {
		options,
		sewing,
		sewer: sewer(options, sewing, pieces),
		orderOf: orderIn(options),
		sewnOf: sewnIn(options),
		lookOf: threadLooksIn(options),
		marked: gatherLines(numberedIds("m")),
	};
	const edges = pieces.map((piece, place) => [
		...(isPieced ? seamLinesOf(piece, place, seams, work) : []),
		...hemLinesOf(piece, isPieced, work),
	]);
	const longer = longerFor(edges.flat(), sewing, options);
	pieces.forEach((piece, place) => {
		const motif = laid.get(sizedKeyOf(piece));

		if (motif) {
			sewMotif(piece, motif, isPieced, work);
		}

		sewEdges(piece, edges[place], longer, work);
	});
	const chalk = lightnessOf(colors[0]) < 0.6 ? "#ffffff" : "#4a5568";

	return {
		shapes: [
			backdropOf(options, group.id),
			...clothShapes(options, pieces, sewing, group.id),
			...(work.marked.edges.length > 0
				? [
						linesShape("Marked lines", group.id, work.marked, box, {
							enabled: true,
							paint: { kind: "solid", color: withAlpha(chalk, 0.55 * sashiko.chalkStrength) },
							width: Math.max(sewing.thread * 0.32, 0.5),
							cap: "round",
						}),
					]
				: []),
			...threadShapes(work.sewer.threads(), sewing, options, group.id),
		],
		groups: [group],
	};
};
