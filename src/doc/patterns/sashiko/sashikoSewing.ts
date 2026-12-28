import { mixColors } from "#/lib/color";
import { clamp, distance, lerp, lerpVec, mod, smooth, type TVec } from "#/lib/math";

import { type TPattern } from "../patternSchema";
import { numberedIds } from "../shared/outlinesShape";

import { gatherLines, type ILines } from "./clothLines";
import {
	type ISide,
	insideBox,
	insideOf,
	middleOfOutline,
	sidesOf,
	without,
} from "./clothOutlines";
import { type IPiece } from "./clothPieces";
import { type IMotif } from "./motifs";

/**
 * Sashiko: a motif in running stitch on cloth.
 * Every line takes a whole number of stitches, and none runs through a place where lines meet.
 * That's what makes it read as sewing rather than as dashes.
 */

/** The most stitches laid: past it the motif is made larger, so a tiny one can't stall the page. */
const MOST_STITCHES = 10_000;

export const MOST_EDGE_STITCHES = 24_000;

const CUT_GONE = 0.5;

const CUT_WHOLE = 0.54;

/** How much wider threads side by side are apart than one is wide. */
const STRAND_STEP = 1.12;

const WIDTH_STEPS = 6;

const alongOf = (spots: TVec[]) => {
	const along = [0];

	for (let i = 1; i < spots.length; i++) {
		along.push(along[i - 1] + distance(spots[i - 1], spots[i]));
	}

	return along;
};

/** The place `at` along a line, on past its ends as they run where it's further. */
export const placeOn = (spots: TVec[], along: number[], at: number): TVec => {
	let i = 1;

	while (i < along.length - 1 && along[i] < at) {
		i++;
	}

	return lerpVec(spots[i - 1], spots[i], (at - along[i - 1]) / (along[i] - along[i - 1]));
};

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

export interface ISizedMotif {
	motif: IMotif;
	scale: number;
}

/**
 * From one stitch to the next in a motif, as a share of the pattern's size.
 * But where each of its lines is one stitch, that's as long as they are.
 */
const pitchOf = (
	{ motif, scale }: ISizedMotif,
	{ stitchLength, stitchGap }: TPattern["sashiko"],
) =>
	motif.isOneStitch
		? Math.min(...motif.lines.map(({ spots }) => distance(spots[0], spots[1]))) * scale
		: stitchLength * (1 + stitchGap);

/** How many stitches a line of a motif takes, by the motif's own measure: grown, it keeps them. */
const stitchesOn = (sized: ISizedMotif, length: number, sashiko: TPattern["sashiko"]) =>
	sized.motif.isOneStitch
		? 1
		: Math.max(Math.round((length * sized.scale) / pitchOf(sized, sashiko)), 1);

/** How a pattern is stitched, in px: worked out once and shared by all its pieces. */
export interface ISewing {
	size: number;
	thread: number;
	wide: number;
	/** How long a stitch is that has all the room it wants, and the gap after it. */
	stitch: number;
	gap: number;
}

/** The thickest thread that leaves a stitch longer than all its threads are wide. */
export const threadFor = (stitch: number, { strandCount }: TPattern["sashiko"]) =>
	(stitch * 0.62) / (1 + (strandCount - 1) * 0.6);

/** The smallest size that takes no more stitches than there may be. */
export const finestSewn = ({ box, sashiko }: TPattern, motifs: ISizedMotif[]) => {
	const area = (box.maxX - box.minX) * (box.maxY - box.minY);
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

export const sewingOf = (options: TPattern, motifs: ISizedMotif[]): ISewing => {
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
export const finerFor = (sized: ISizedMotif, sewing: ISewing, sashiko: TPattern["sashiko"]) => {
	const stitch = (sewing.size * pitchOf(sized, sashiko)) / (1 + sashiko.stitchGap);
	const thread = Math.min(sewing.thread, threadFor(stitch, sashiko));

	return thread === sewing.thread
		? sewing
		: { ...sewing, thread, wide: thread * (1 + (sashiko.strandCount - 1) * STRAND_STEP) };
};

export interface ILaidLine {
	spots: TVec[];
	along: number[];
	part: number;
	from: number;
	to: number;
	count: number;
	stitch: number;
	pitch: number;
	middle: TVec;
	reach: number;
}

export const laidLinesOf = (
	sized: ISizedMotif,
	{ size: ownSize, thread, wide }: ISewing,
	{ sashiko }: TPattern,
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

const PULL = 0.05;

const CHANGE = 0.06;

/** When a change that runs across the picture comes to a place, from 0 to 1, each line a little its own. */
export const orderIn =
	({ box }: TPattern) =>
	(at: TVec, thrown: number) => {
		const wide = box.maxX - box.minX;
		const tall = (box.maxY - box.minY) * 0.35;
		const across =
			(at[0] - box.minX + ((at[1] - box.minY) * tall) / (box.maxY - box.minY)) / (wide + tall);

		return clamp(across, 0, 1) * 0.94 + thrown * 0.06;
	};

/** What `flowShift` leaves of a stitch. */
export const sewnIn = ({ flowShift, sashiko: { unpickedShare } }: TPattern) => {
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

interface IThreadLook {
	color: string;
	place: number;
	left: number;
}

/**
 * The color of each stitch: by what the threads are colored by, and turned by `colorOffset`.
 * The cloth keeps its own.
 */
export const threadLooksIn = (options: TPattern) => {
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
	thread: number;
	sewn: [number, number];
	throwOf: (what: number) => number;
}

export interface IThread {
	color: string;
	place: number;
	thread: number;
	lines: ILines;
}

export const sewer = (options: TPattern, sewing: ISewing, pieces: IPiece[]) => {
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

export type TSewer = ReturnType<typeof sewer>;

export const mark = (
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

export interface IWork {
	options: TPattern;
	sewing: ISewing;
	sewer: TSewer;
	orderOf: ReturnType<typeof orderIn>;
	sewnOf: ReturnType<typeof sewnIn>;
	lookOf: ReturnType<typeof threadLooksIn>;
	/** The motifs' own lines, as marked on the cloth before it was sewn. */
	marked: ILines;
}
