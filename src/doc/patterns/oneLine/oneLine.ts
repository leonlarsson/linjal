import { partOfCurve, type TCurve } from "#/doc/geometry/bezier";
import { newId } from "#/doc/ids";
import { makeGroup, newShapeOf } from "#/doc/makers";
import { type TEdge, type TPoint, type TShape } from "#/doc/schema/shape";
import { contrastOn, mixColors, shade } from "#/lib/color";
import { clamp, degToRad, lerp, lerpVec, mod, TAU, type TVec } from "#/lib/math";

import {
	backdropOf,
	circlesOf,
	cornersOf,
	type IPatternMade,
	markColorsOf,
	middleOf,
	NO_STROKE,
	numberedIds,
	outlinesParts,
	type TPatternOptions,
} from "../shared/parts";

import {
	amountsOf,
	boxOfLine,
	type IOneLine,
	type IPiece,
	lineOf,
	roomAt,
	smoothStep,
	spotAlong,
	wayAt,
} from "./oneLineCourse";

/**
 * One line: a single unbroken line that fills the picture and never crosses itself. Where it
 * lies is worked out in `patternOneLineCourse.ts`; here it's drawn, with whatever runs along its
 * length: color, swells, pulses, and how much of it is there yet.
 */

type TOneLine = TPatternOptions["oneLine"];
type TCompanion = TOneLine["companions"][number];

/** However thick it's asked for, so much of its room stays bare: it never touches itself. */
const FULLEST = 0.95;

/** Added before rounding, so the last digits of a sum never decide which way it goes. */
const A_HAIR = 1e-6;

/** How many steps of color there are from one color to the next, and in a pulse. */
const COLOR_STEPS = 48;
const PULSE_STEPS = 80;
/** How far the line sinks into the ground between pulses at full strength. */
const MOST_DIMMED = 0.74;
/** How much wider it is at one. */
const PULSE_SWELL = 0.3;

/** What the line looks like at a place on it. */
interface ILook {
	color: string;
	width: number;
	/** How bright a pulse is there, in steps. */
	pulse: number;
}

/** Where along the line it's drawn: all of it, part of it, or in dashes. */
type TStretch = [number, number];

/** How much of the line is there: from where to where, as shares of its length. */
export const drawnPartOf = ({ drawnShare, drawShift }: TOneLine): TStretch => {
	const turn = mod(drawShift, 1);

	if (turn < 1e-6 || turn > 1 - 1e-6) {
		return [0, drawnShare];
	}

	// Never quite nothing: at its shortest it's a dot, where the pen would rest.
	return turn < 0.5
		? [drawnShare * Math.min(turn * 2, 1 - A_HAIR), drawnShare]
		: [0, drawnShare * Math.max(turn * 2 - 1, A_HAIR)];
};

/**
 * How much of the bare room beside the line the gaps along it are at most, unless Gap asks for more:
 * what's nearest to a dash or a dot is then always the next one along the line, and it's followed.
 */
const DASH_GAP_SHARE = 0.45;
/** Dots have no direction of their own to lead on by, so they lie closer. */
const DOT_GAP_SHARE = 0.18;

/** The most dashes or dots there are: more than the longest line needs. */
const MOST_DASHES = 20_000;

/** The parts of a stretch its dashes cover, where the line runs finest `width` wide in its `room`. */
const dashesIn = (
	options: TPatternOptions,
	[from, to]: TStretch,
	line: IOneLine,
	width: number,
	room: number,
): { stretches: TStretch[]; isDotted: boolean } => {
	const { lineStyle, lineEnds, lineDashScale, lineGapScale, lineDashOffset } = options;

	if (lineStyle === "solid") {
		return { stretches: [[from, to]], isDotted: false };
	}

	const isDotted = lineStyle === "dotted";
	const beside = Math.max(room - width, 0) * (isDotted ? DOT_GAP_SHARE : DASH_GAP_SHARE);
	// Round and square ends reach half the line's width into the gap from either side.
	const ends = isDotted || lineEnds === "round" || lineEnds === "square" ? width : 0;
	const dash = isDotted ? 0 : width * 4 * lineDashScale;
	const gap = isDotted
		? (width + Math.min(width * 1.5, beside)) * lineGapScale
		: Math.min(width * 3, beside) * lineGapScale + ends;
	// A whole number of them, so a line that comes back round has no odd one where it began.
	const count = clamp(Math.round(line.length / (dash + gap)), 1, MOST_DASHES);
	const step = line.length / count;
	// What's left over by fitting them goes to the dashes, so the gaps stay as wide as they should be.
	const long = isDotted ? 0.01 : Math.max(step - gap, (step * dash) / (dash + gap) / 2);
	const start = mod(lineDashOffset, 1) * step;
	const stretches: TStretch[] = [];

	for (let i = -1; i <= count; i++) {
		const [a, b] = [Math.max(start + i * step, from), Math.min(start + i * step + long, to)];

		if (b - a > (isDotted ? 0.005 : 0.05)) {
			stretches.push([a, b]);
		}
	}

	return { stretches, isDotted };
};

/** How bright one lot of pulses is at a share of the line, from 0 to 1: comets, their tails behind. */
const pulseAt = (
	share: number,
	{ count, length, speed }: TOneLine["pulses"][number],
	flowShift: number,
	line: IOneLine,
) => {
	const way = speed < 0 ? 1 - share : share;
	const behind = mod(0.62 + flowShift * Math.abs(speed) - way * count, 1);
	// Its head is round, about as long as the line has room, and never blinks in at once.
	const head = Math.min((line.square * 1.2 * count) / line.length, 0.25);
	const ahead = 1 - behind;

	return ahead < head
		? smoothStep(1 - ahead / head)
		: Math.max(Math.exp((-3.4 * behind) / length) - Math.exp(-3.4 / length), 0);
};

/** The colors along the line, and how wide it is, as a function of where on it. */
const lookOf = (options: TPatternOptions, line: IOneLine) => {
	const { oneLine, colors, lineColor, colorOffset, flowShift } = options;
	const box = boxOfLine(options);
	const { thickness, evenWidth, nib, coloring, colorRuns } = oneLine;
	const marks = lineColor ? [lineColor] : markColorsOf(colors);
	const count = marks.length;
	const ground = colors[0];
	const focuses = amountsOf(options, box);
	const swelling = focuses.filter(({ focus }) => focus.swell !== 0);
	const pulses = oneLine.pulses.filter(({ strength }) => strength > 0);
	const hasPulses = pulses.length > 0;
	const pulseStrength = Math.max(0, ...pulses.map(({ strength }) => strength));
	/** Where lots of them meet, the brightest there shows: a quick one passes through a slow one. */
	const brightestAt = (share: number) =>
		pulses.reduce(
			(most, one) =>
				Math.max(
					most,
					(one.strength / pulseStrength) * pulseAt(share, one, options.flowShift, line),
				),
			0,
		);
	const turn = degToRad(options.angle);
	const along: TVec = [Math.cos(turn), Math.sin(turn)];
	const spans = cornersOf(box).map(([x, y]) => x * along[0] + y * along[1]);
	const [low, high] = [Math.min(...spans), Math.max(...spans)];
	const swells = oneLine.swells
		.filter(({ strength }) => strength > 0)
		.map(({ strength, spacing }) => ({
			strength,
			waves: Math.max(Math.round(line.length / line.square / spacing), 1),
			// As far as the short ones go in a turn of Flow, in whole swells.
			shift: flowShift * Math.max(Math.round(6 / spacing), 1),
		}));
	// The colors run from the first to the last and back again, so there's no jump from the last
	// to the first where they start over or a closed line meets itself; bands take them in turn.
	const isBanded = coloring === "bands";
	const ring = isBanded || count < 3 ? marks : [...marks, ...marks.slice(1, -1).reverse()];
	const around = ring.length;
	const isRound = line.isClosed && oneLine.drawnShare === 1;
	/** How many times round them the whole line goes: half a round is from the first to the last. */
	const reach = isBanded || isRound ? colorRuns : (colorRuns * (count - 1)) / around;
	const known = new Map<string, string>();
	const colorAt = (step: number, pulse: number) => {
		const key = `${step}|${pulse}`;
		const held = known.get(key);

		if (held) {
			return held;
		}

		const at = mod(step / COLOR_STEPS, around);
		const index = Math.floor(at);
		const own =
			isBanded || around === 1
				? ring[index]
				: mixColors(ring[index], ring[(index + 1) % around], at - index);
		// Off its pulses the line sinks towards the ground; at a pulse's head it's all but white.
		const share = pulse / PULSE_STEPS;
		const color = !hasPulses
			? own
			: share < 0.75
				? mixColors(mixColors(own, ground, pulseStrength * MOST_DIMMED), own, share / 0.75)
				: mixColors(own, contrastOn(ground), ((share - 0.75) / 0.25) * pulseStrength * 0.6);
		known.set(key, color);

		return color;
	};
	const base = line.square;
	/** Where its squares are far from square, the line is thinner, or it all but fills the narrow way. */
	const oblong = Math.min(line.roomShare / 0.8, 1);
	/** The width without what runs along it: where companions and dots take theirs from. */
	const plainWidth = (room: number) =>
		oblong * thickness * room ** (1 - evenWidth) * (base * line.finest) ** evenWidth;
	const at: TLookAt = (share, place, room, way) => {
		let round = 0;

		if (count > 1) {
			if (coloring === "length" || coloring === "bands") {
				round = share * reach;
			} else if (coloring === "place") {
				const off = (place[0] * along[0] + place[1] * along[1] - low) / Math.max(high - low, 1e-6);
				round = off * ((colorRuns * (count - 1)) / around);
			} else if (coloring === "focus") {
				const much = Math.max(0, ...focuses.map(({ amountAt }) => amountAt(place)));
				round = much * ((colorRuns * (count - 1)) / around);
			}

			round += colorOffset;
		}

		const raw = mod(round, 1) * around * COLOR_STEPS;
		const step = isBanded
			? Math.floor(raw / COLOR_STEPS + A_HAIR) * COLOR_STEPS
			: Math.round(raw + A_HAIR);
		const pulse = hasPulses ? brightestAt(share) : 0;
		let much = 1;

		for (const { focus, amountAt } of swelling) {
			much *=
				focus.swell > 0
					? 1 + focus.swell * 2 * amountAt(place)
					: 1 + focus.swell * 0.94 * amountAt(place);
		}

		for (const { strength, waves, shift } of swells) {
			const wave = 0.5 + 0.5 * Math.cos(TAU * (share * waves - shift));
			much *= 1 - strength * 0.92 * (1 - wave);
		}

		if (nib > 0) {
			// The width of a flat pen's stroke: its whole edge across the way it's held, a corner along it.
			const [onto, by] = [
				way[0] * along[0] + way[1] * along[1],
				way[1] * along[0] - way[0] * along[1],
			];
			much *= Math.hypot(by, onto * (1 - nib * 0.92));
		}

		const plain = plainWidth(room) * much;
		// A little wider at a pulse, and a little thinner between them.
		const wide = hasPulses
			? plain * (1 + pulseStrength * PULSE_SWELL * (1.5 * pulse - 0.5))
			: plain;
		const pulseStep = Math.round(pulse * PULSE_STEPS);

		return {
			color: colorAt(step % (around * COLOR_STEPS), pulseStep),
			pulse: pulseStep,
			width: Math.max(Math.min(wide, room * line.roomShare * FULLEST), 0.1),
		};
	};
	/** How far along the line its look stays the same, near enough: how finely it's asked for. */
	const runs = Math.max(reach, 1 / around) * around * COLOR_STEPS;
	const isPlaced = (coloring === "place" || coloring === "focus") && count > 1;
	const finest = Math.max(base * 0.3, 3);
	const step = Math.min(
		count > 1 && (coloring === "length" || coloring === "bands")
			? coloring === "bands"
				? finest * 1.5
				: Math.max(line.length / runs, finest)
			: Number.POSITIVE_INFINITY,
		hasPulses || isPlaced || swelling.length > 0 ? finest : Number.POSITIVE_INFINITY,
		...oneLine.swells
			.filter(({ strength }) => strength > 0)
			.map(({ spacing }) => Math.max((spacing * base) / 24, finest)),
	);
	const isManyColored =
		hasPulses ||
		(count > 1 && coloring !== "single" && (coloring !== "focus" || focuses.length > 0));

	return { at, step, plainWidth, isManyColored };
};

/** However fast its width changes, a run of it is no shorter, in px. */
const THINNEST_RUN = 0.8;

/** And however fast a pulse comes and goes, a step of its light is no shorter, in px. */
const SHORTEST_STEP = 2.5;

/** How far a line's width may be off between two of its points without showing, in px. */
const widthSlack = (width: number) => clamp(width * 0.02, 0.03, 0.12);

/** A stretch of a piece of the line drawn as one edge: one color, and a width that runs straight. */
interface IRun {
	piece: IPiece;
	/** Where on its piece it is, from 0 to 1. */
	from: number;
	to: number;
	color: string;
	widths: [number, number];
}

/** A piece from one place on it to another as runs, cut where its color or width asks for it. */
const runsOf = (
	piece: IPiece,
	[start, end]: TStretch,
	{ length }: IOneLine,
	lookAt: TLookAt,
	step: number,
): IRun[] => {
	const lookIn = (t: number) =>
		lookAt(
			(piece.from + t * piece.length) / length,
			lerpVec(piece.places[0], piece.places[1], t),
			roomAt(piece, t),
			wayAt(piece, t),
		);
	const runs: IRun[] = [];
	const lay = (a: number, b: number, atA: ILook, atB: ILook) => {
		const middle = (a + b) / 2;
		const own = lookIn(middle);
		const long = (b - a) * piece.length;
		const off = Math.abs(own.width - (atA.width + atB.width) / 2);
		const isJump = Math.abs(atA.pulse - atB.pulse) > 2 && long > SHORTEST_STEP;

		if (isJump || (off > widthSlack(own.width) && long > THINNEST_RUN)) {
			lay(a, middle, atA, own);
			lay(middle, b, own, atB);

			return;
		}

		const last = runs[runs.length - 1];

		if (last?.color === own.color) {
			const straight = lerp(last.widths[0], atB.width, (last.to - last.from) / (b - last.from));

			if (Math.abs(straight - atA.width) < widthSlack(straight) / 4) {
				last.to = b;
				last.widths[1] = atB.width;

				return;
			}
		}

		runs.push({ piece, from: a, to: b, color: own.color, widths: [atA.width, atB.width] });
	};
	const parts = Math.max(
		Math.ceil(((end - start) * piece.length) / step - A_HAIR),
		piece.startsSharp ? 2 : 1,
	);
	let atStart = lookIn(start);

	for (let part = 0; part < parts; part++) {
		const b = lerp(start, end, (part + 1) / parts);
		const atEnd = lookIn(b);
		lay(lerp(start, end, part / parts), b, atStart, atEnd);
		atStart = atEnd;
	}

	return runs;
};

/**
 * What a line does at a corner that isn't rounded: the color stays, or there would be a cut in it,
 * and a width that's another past it (a broad pen's) is reached within the corner.
 */
const turnSharply = (before: IRun, runs: IRun[]) => {
	const [first] = runs;
	const [wide, own] = [before.widths[1], first.widths[0]];
	first.color = before.color;

	if (Math.abs(own - wide) > widthSlack(wide)) {
		const share = Math.min(wide / 2 / ((first.to - first.from) * first.piece.length), 0.5);
		const cut = lerp(first.from, first.to, share);
		const width = lerp(own, first.widths[1], share);
		runs.splice(
			0,
			1,
			{ ...first, to: cut, widths: [wide, width] },
			{ ...first, from: cut, widths: [width, first.widths[1]] },
		);
	}
};

/** The runs of each stretch of a line that has any, end to end. A dash is all the color it starts in. */
const laidIn = (
	line: IOneLine,
	stretches: TStretch[],
	lookAt: TLookAt,
	step: number,
	isDashed: boolean,
): IRun[][] => {
	const { pieces } = line;
	let index = 0;
	const found = stretches.map(([from, to]) => {
		while (index > 0 && pieces[index].from > from) {
			index--;
		}

		while (index < pieces.length - 1 && pieces[index].from + pieces[index].length <= from) {
			index++;
		}

		const laid: IRun[] = [];

		for (let i = index; i < pieces.length && pieces[i].from < to; i++) {
			const piece = pieces[i];
			const [start, end] = [
				clamp((from - piece.from) / piece.length, 0, 1),
				clamp((to - piece.from) / piece.length, 0, 1),
			];

			if (end - start <= 1e-9) {
				continue;
			}

			const runs = runsOf(piece, [start, end], line, lookAt, step);

			if (laid.length > 0 && piece.startsSharp) {
				turnSharply(laid[laid.length - 1], runs);
			}

			laid.push(...runs);
		}

		if (laid.length > 0 && laid[0].piece.startsSharp && isWholeRing(line, laid)) {
			const color = laid[0].color;
			const closing = laid.splice(0, 1);
			turnSharply(laid[laid.length - 1], closing);
			laid.unshift(...closing.map((run) => ({ ...run, color })));
		}

		return isDashed ? laid.map((run) => ({ ...run, color: laid[0].color })) : laid;
	});

	return found.filter((laid) => laid.length > 0);
};

/** Whether runs are all of a closed line: it has no ends then, and comes back to its first point. */
const isWholeRing = ({ isClosed, length }: IOneLine, runs: IRun[]) => {
	const [first, last] = [runs[0], runs[runs.length - 1]];

	return (
		isClosed &&
		first.piece.from + first.from * first.piece.length <= 0 &&
		last.piece.from + last.to * last.piece.length >= length - 1e-6
	);
};

/**
 * The same stretch of line with its changes of color moved to where the runs given have none, and
 * a little narrower. Two flat ends side by side leave a hairline of what's under them: with this
 * under the line, that's a color of the line's own.
 */
const underRuns = (laid: IRun[], isRing: boolean): IRun[] => {
	const colors: IRun[][] = [];

	for (const run of laid) {
		const last = colors[colors.length - 1];

		if (last && last[0].color === run.color) {
			last.push(run);
		} else {
			colors.push([run]);
		}
	}

	const longOf = ({ piece, from, to }: IRun) => (to - from) * piece.length;
	const inside = (width: number) => width - Math.min(1, width * 0.1);

	return colors.flatMap((runs, index) => {
		const cut = runs.reduce((best, run) => (longOf(run) > longOf(best) + A_HAIR ? run : best));
		// Every other color reaches out to the middle of the two beside it, and a ring's last one
		// over the place where it closes.
		const beside = isRing && index === 0 ? colors[colors.length - 1] : colors[index - 1];
		const [before, after] = [beside, colors[index + 1]].map((one) => one?.[0].color);
		let isPast = false;

		return runs.flatMap((run) => {
			const laidAs = (from: number, to: number, isAfter: boolean): IRun => {
				const widthAt = (t: number) =>
					inside(lerp(run.widths[0], run.widths[1], (t - run.from) / (run.to - run.from)));
				const own = index % 2 === 1 ? run.color : isAfter ? after : before;

				return { ...run, from, to, color: own ?? run.color, widths: [widthAt(from), widthAt(to)] };
			};

			if (run !== cut || index % 2 === 1) {
				return [laidAs(run.from, run.to, isPast)];
			}

			isPast = true;
			const middle = (run.from + run.to) / 2;

			return [laidAs(run.from, middle, false), laidAs(middle, run.to, true)];
		});
	});
};

/** Points and edges of runs laid end to end, each edge of one color, each point as wide as it is there. */
const drawnParts = (line: IOneLine, stretches: IRun[][]) => {
	const idOf = numberedIds("l");
	const points: (TPoint & { width: number })[] = [];
	const edges: TEdge[] = [];
	const pointAt = ([x, y]: TVec, width: number) => {
		const id = idOf();
		points.push({ id, x: x + 0, y: y + 0, isDot: false, cornerRadius: null, width });

		return id;
	};
	const handle = (from: TVec, to: TVec): TVec => [to[0] - from[0] + 0, to[1] - from[1] + 0];

	for (const runs of stretches) {
		const [first, isRing] = [runs[0], isWholeRing(line, runs)];
		const partOf = ({ piece, from, to }: IRun) =>
			piece.isStraight ? straightPart(piece.curve, from, to) : partOfCurve(piece.curve, from, to);
		const start = pointAt(partOf(first)[0], first.widths[0]);
		let here = start;
		runs.forEach((run, index) => {
			const curve = partOf(run);
			const { isStraight } = run.piece;
			const isEnd = isRing && index === runs.length - 1;
			const next = isEnd ? start : pointAt(curve[3], run.widths[1]);
			edges.push({
				id: idOf(),
				a: here,
				b: next,
				handleA: isStraight ? null : handle(curve[0], curve[1]),
				handleB: isStraight ? null : handle(curve[3], curve[2]),
				color: run.color,
				width: null,
				isHidden: false,
			});
			here = next;
		});
	}

	return { points, edges };
};

type TDrawn = ReturnType<typeof drawnParts>;

type TLookAt = (share: number, place: TVec, room: number, way: TVec) => ILook;

const straightPart = (curve: TCurve, from: number, to: number): TCurve => {
	const [a, b] = [lerpVec(curve[0], curve[3], from), lerpVec(curve[0], curve[3], to)];

	return [a, a, b, b];
};

type TCap = TShape["stroke"]["cap"];

/** A line as a shape: its color and width said once for all of it where it has only one of either. */
const lineShape = (
	options: TPatternOptions,
	name: string,
	cap: TCap,
	{ points, edges }: TDrawn,
	by = 0,
) => {
	const color = edges[0]?.color ?? "#000000";
	const isOneColor = edges.every((edge) => edge.color === color);
	const widest = points.reduce((most, point) => Math.max(most, point.width), 0) || 1;
	const width = Math.round(widest * 1e4) / 1e4;
	const isEven = points.every((point) => width - point.width < 0.02);

	return newShapeOf({
		name,
		points: points.map(({ width: own, ...point }) => ({
			...point,
			x: point.x + by,
			y: point.y + by,
			...(!isEven && { widthShare: Math.round((own / widest) * 1e5) / 1e5 }),
		})),
		edges: isOneColor ? edges.map((edge) => ({ ...edge, color: null })) : edges,
		origin: middleOf(options.box),
		fill: null,
		stroke: {
			enabled: edges.length > 0,
			paint: { kind: "solid", color },
			width,
			cap,
			join: options.oneLine.roundness === 0 ? "miter" : "round",
			dashLength: 0,
			dashGap: 0,
			dashOffset: 0,
			trimStart: 0,
			trimEnd: 1,
			widthProfile: [],
		},
	} as Partial<TShape>);
};

/** What a companion is called in the layer list, and the color it takes from the pattern's. */
const COMPANIONS = {
	inline: { name: "Inline", colorOf: ([ground]: string[], _: string) => ground },
	casing: { name: "Casing", colorOf: (_: string[], mark: string) => mark },
	shadow: { name: "Shadow", colorOf: ([ground]: string[], _: string) => shade(ground, -0.28) },
	track: { name: "Track", colorOf: (_: string[], mark: string) => mark },
};

export const oneLineIn = (options: TPatternOptions): IPatternMade => {
	const { colors, oneLine, lineEnds, lineStyle, lineOpacity } = options;
	const group = makeGroup("One line");
	const groups = [group];
	const line = lineOf(options);
	const look = lookOf(options, line);
	const [from, to] = drawnPartOf(oneLine).map((share) => share * line.length) as TStretch;
	/** Shapes that fade as one: alone by its own opacity, several in a group with it. */
	const fadedAsOne = (name: string, shapes: TShape[], opacity: number): TShape[] => {
		if (opacity === 1 || shapes.length === 1) {
			return shapes.map((shape) => ({ ...shape, opacity }));
		}

		const inner = makeGroup(name, { parentId: group.id, opacity });
		groups.push(inner);

		return shapes.map((shape) => ({ ...shape, groupId: inner.id }));
	};
	/** A line and what's at its two ends: the cap asked for, where it's cut flat, or a dot. */
	const withEnds = (
		shape: TShape,
		cap: TCap,
		[start, end]: TStretch,
		lookAt: TLookAt,
		{ by = 0, dots = [] }: { by?: number; dots?: TOneLine["endDots"] } = {},
	): TShape[] => {
		const isRing = line.isClosed && start <= 0 && end >= line.length;
		const isCut = cap !== shape.stroke.cap;

		if (isRing || !shape.stroke.enabled) {
			return [shape];
		}

		const ends = [start, end].flatMap((far, index) => {
			const own = index === 0 ? "start" : "end";
			const dotSize = dots
				.filter(({ at }) => at === "both" || at === own)
				.reduce((most, { size }) => Math.max(most, size), 0);

			if (!isCut && dotSize === 0) {
				return [];
			}

			const { at, out, room, place, share } = spotAlong(line, far);
			const { color, width } = lookAt(share, place, room, out);
			const [middle, half]: [TVec, number] = [[at[0] + by, at[1] + by], width / 2];
			const isSquare = isCut && cap === "square" && room * FULLEST * dotSize <= width;
			// Out from the end of the line, which it starts a hair inside of.
			const [fx, fy] =
				index === 0 ? [-out[0] * half, -out[1] * half] : [out[0] * half, out[1] * half];
			const cornerOf = (on: number, side: number): TVec => [
				middle[0] + fx * on - fy * side,
				middle[1] + fy * on + fx * side,
			];

			return newShapeOf({
				name: index === 0 ? "Start" : "End",
				...(isSquare
					? outlinesParts([
							[cornerOf(-0.1, -1), cornerOf(1, -1), cornerOf(1, 1), cornerOf(-0.1, 1)],
						])
					: circlesOf([
							{ at: middle, radius: Math.max(isCut ? half : 0, (room * FULLEST * dotSize) / 2) },
						])),
				origin: middleOf(options.box),
				fill: { kind: "solid", color },
				stroke: NO_STROKE,
			} as Partial<TShape>);
		});

		return [shape, ...ends];
	};

	const finest = line.square * line.finest;
	const narrowest = finest * line.roomShare;
	const { stretches, isDotted } = dashesIn(
		options,
		[from, to],
		line,
		Math.min(look.plainWidth(finest), narrowest * FULLEST),
		narrowest,
	);
	// Dashes are flat and lines round unless something else is asked for; a dot is always round.
	const cap: TCap =
		isDotted || lineEnds === "round" || (lineEnds === "auto" && lineStyle === "solid")
			? "round"
			: lineEnds === "square"
				? "square"
				: "butt";
	const isDashed = lineStyle !== "solid";
	const laid = laidIn(line, stretches, look.at, look.step, isDashed);
	// Where its color changes on its way it's cut flat, and its ends are put on after: round ends
	// lying over each other all along it would show as beads.
	const isJoined = look.isManyColored && !isDashed;
	const drawn = lineShape(options, "Line", isJoined ? "butt" : cap, drawnParts(line, laid));
	// A shape has one glow, so the line carries the last, and each before it lies under the line on
	// a line of its own just like it.
	const glowing = oneLine.glows
		.filter(({ strength, reach }) => strength > 0 && reach > 0)
		.map(
			({ strength, reach }, index, { length }): TShape => ({
				...drawn,
				...(index < length - 1 && { id: newId(), name: "Glow" }),
				glow: { enabled: true, color: null, radius: reach, strength },
			}),
		);
	const glowsUnder = glowing.slice(0, -1);
	const lit = glowing.at(-1) ?? drawn;
	const beneath = isJoined
		? drawnParts(
				line,
				laid.map((runs) => underRuns(runs, isWholeRing(line, runs))),
			)
		: null;
	const lines = fadedAsOne(
		"Line",
		[
			...glowsUnder,
			...(beneath ? [lineShape(options, "Under the line", "butt", beneath)] : []),
			...withEnds(lit, cap, [from, to], look.at, { dots: oneLine.endDots }),
		],
		lineOpacity,
	);

	const mark = options.lineColor ?? markColorsOf(colors)[0];
	const companionOf = ({ style, width, strength }: TCompanion): TShape[] => {
		if (strength === 0) {
			return [];
		}

		const { name, colorOf } = COMPANIONS[style];
		const color = colorOf(colors, mark);
		const lookAt: TLookAt = (share, place, room, way) => {
			const own = look.at(share, place, room, way).width;
			const wide =
				style === "casing" ? own + (room - own) * width : style === "shadow" ? own : own * width;

			return { color, width: Math.max(wide, 0.1), pulse: 0 };
		};
		const stretch: TStretch = style === "track" ? [0, line.length] : [from, to];
		const by = style === "shadow" ? line.square * width * 0.5 : 0;
		const parts = drawnParts(line, laidIn(line, [stretch], lookAt, look.step, false));
		const shape = lineShape(options, name, "round", parts, by);

		return fadedAsOne(name, withEnds(shape, "round", stretch, lookAt, { by }), strength);
	};
	const under = oneLine.companions.filter(({ style }) => style !== "inline").flatMap(companionOf);
	const over = oneLine.companions.filter(({ style }) => style === "inline").flatMap(companionOf);

	return {
		shapes: [backdropOf(options, group.id), ...under, ...lines, ...over].map((shape) =>
			shape.groupId ? shape : { ...shape, groupId: group.id },
		),
		groups,
	};
};
