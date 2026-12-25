import { mixColors, parseColor } from "#/lib/color";
import { clamp, lerp, seededRandom, TAU, type TVec } from "#/lib/math";

import { makeGroup, newShapeOf } from "./makers";
import {
	bandLoop,
	boxLoop,
	cellLoops,
	circleLoop,
	cutBoxLoop,
	type ILoop,
	iconOf,
	inverted,
	lettersOf,
	loopOf,
	placed,
	ringLoops,
	roundBoxLoop,
	type TLetteringFont,
} from "./patternIcons";
import { patternStrokeOf } from "./patternMarks";
import {
	backdropOf,
	type IPatternMade,
	largestAlike,
	middleOf,
	NO_STROKE,
	numberedIds,
	type TPatternOptions,
	throwOfId,
} from "./patternParts";
import type { TDotShape, TEdge, TPoint, TShape } from "./schema";
import { surfaceKeyOf } from "./topology";

/**
 * Nu Industrial: the marks a machine is covered in. Icons, codes, gauges, hatching, lettering
 * and small print, all on one grid, in flat colours. Everything is drawn from the seed: no icon
 * or code is anyone's, and no words are but the few a machine would say.
 *
 * What's drawn is gathered by how high it lies and its colour (`makeSheet()`), so a sheet of
 * hundreds of marks is a dozen or two of shapes.
 */

/** The most cells a sheet is laid out in; smaller ones are drawn as small as this allows. */
const MOST_PLACES = 520;
/** The finest a Poster is laid out, as a share of its shorter side. */
const FINEST_POSTER = 0.03;

interface IRect {
	x: number;
	y: number;
	width: number;
	height: number;
}

/**
 * What lies on what: fields and tapes, the marks everything lines up with, plates on those, then
 * what's printed on them and what's printed on that. Of one level, what comes first by colour
 * lies lowest, so what can lie on something of another colour needs a level of its own.
 */
type TLevel = 0 | 0.25 | 0.5 | 1 | 2 | 3 | 4;

/** Gathers what's drawn, by level and colour, and makes the shapes of it. */
const makeSheet = () => {
	const fills = new Map<string, ILoop[]>();
	const lines = new Map<string, { spots: TVec[]; isClosed: boolean }[]>();
	const dots = new Map<string, TVec[]>();
	const addTo = <T>(map: Map<string, T[]>, key: string, items: T[]) => {
		const known = map.get(key);
		if (known) {
			for (const item of items) {
				known.push(item);
			}
		} else {
			map.set(key, [...items]);
		}
	};
	const sizeKey = (size: number) => size.toFixed(2);
	return {
		fill: (level: TLevel, color: string, loops: ILoop[]) =>
			addTo(fills, `${level}|${color}`, loops),
		/** Lines of one width, straight from place to place. */
		line: (level: TLevel, color: string, width: number, runs: TVec[][], isClosed = false) =>
			addTo(
				lines,
				`${level}|${color}|${sizeKey(width)}`,
				runs.map((spots) => ({ spots, isClosed })),
			),
		dot: (level: TLevel, color: string, shape: TDotShape, size: number, places: TVec[]) =>
			addTo(dots, `${level}|${color}|${shape}|${sizeKey(size)}`, places),
		/** The shapes of it all, the lowest first. */
		shapes: (groupId: string, origin: TVec): TShape[] => {
			const idOf = numberedIds("c");
			const pointOf = ([x, y]: TVec): TPoint => ({
				id: idOf(),
				// Never a minus zero, which a file gives back as another number.
				x: x + 0,
				y: y + 0,
				isDot: false,
				cornerRadius: null,
			});
			const edgeOf = (a: TPoint, b: TPoint, out?: TVec, into?: TVec): TEdge => ({
				id: idOf(),
				a: a.id,
				b: b.id,
				handleA: out ? [out[0] + 0, out[1] + 0] : null,
				handleB: into ? [into[0] + 0, into[1] + 0] : null,
				color: null,
				width: null,
				isHidden: false,
			});
			const made: { level: number; order: number; shape: TShape }[] = [];
			for (const [key, loops] of fills) {
				const [level, color] = key.split("|");
				const points: TPoint[] = [];
				const edges: TEdge[] = [];
				const surfaces: TShape["surfaces"] = {};
				for (const { nodes, isHole } of loops) {
					const corners = nodes.map(({ at }) => pointOf(at));
					const sides = corners.map((point, i) => {
						const next = (i + 1) % corners.length;
						return edgeOf(point, corners[next], nodes[i].out, nodes[next].into);
					});
					for (const point of corners) {
						points.push(point);
					}
					for (const side of sides) {
						edges.push(side);
					}
					if (isHole) {
						surfaces[surfaceKeyOf(sides.map((side) => side.id))] = null;
					}
				}
				made.push({
					level: Number(level),
					order: 0,
					shape: newShapeOf({
						name: Number(level) === 0 || Number(level) === 0.5 ? "Plates" : "Marks",
						groupId,
						points,
						edges,
						surfaces,
						origin,
						fill: { kind: "solid", color },
						stroke: NO_STROKE,
					} as unknown as Partial<TShape>),
				});
			}
			for (const [key, runs] of lines) {
				const [level, color, width] = key.split("|");
				const points: TPoint[] = [];
				const edges: TEdge[] = [];
				for (const { spots, isClosed } of runs) {
					const corners = spots.map(pointOf);
					corners.forEach((point, i) => {
						points.push(point);
						if (i > 0) {
							edges.push(edgeOf(corners[i - 1], point));
						}
					});
					if (isClosed) {
						edges.push(edgeOf(corners[corners.length - 1], corners[0]));
					}
				}
				made.push({
					level: Number(level),
					order: 1,
					shape: newShapeOf({
						name: "Lines",
						groupId,
						points,
						edges,
						origin,
						fill: null,
						stroke: {
							enabled: true,
							width: Number(width),
							cap: "butt",
							join: "miter",
							paint: { kind: "solid", color },
						},
					} as unknown as Partial<TShape>),
				});
			}
			for (const [key, places] of dots) {
				const [level, color, shape, size] = key.split("|");
				made.push({
					level: Number(level),
					order: 2,
					shape: newShapeOf({
						name: "Dots",
						groupId,
						points: places.map(pointOf),
						edges: [],
						origin,
						fill: null,
						stroke: NO_STROKE,
						dots: {
							enabled: true,
							placement: "everyPoint",
							shape,
							size: clamp(Number(size), 0.5, 200),
							color,
						},
					} as unknown as Partial<TShape>),
				});
			}
			return made
				.sort((one, other) => one.level - other.level || one.order - other.order)
				.map(({ shape }) => shape);
		},
	};
};

type TSheet = ReturnType<typeof makeSheet>;

const doOverlap = (one: IRect, other: IRect) =>
	one.x < other.x + other.width &&
	other.x < one.x + one.width &&
	one.y < other.y + other.height &&
	other.y < one.y + one.height;

/** How light a colour looks, for telling whether one can be read on another. */
const lightOf = (color: string) => {
	const { r, g, b } = parseColor(color);
	const linear = (value: number) =>
		value / 255 <= 0.04 ? value / 3294 : ((value / 255 + 0.055) / 1.055) ** 2.4;
	return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
};

const contrastOf = (one: string, other: string) => {
	const [a, b] = [lightOf(one) + 0.05, lightOf(other) + 0.05];
	return Math.max(a, b) / Math.min(a, b);
};

/** The colour that reads best on another, and the others that can be read on it at all. */
const inksOn = (ground: string, colors: string[]) => {
	const others = colors.filter((color) => color !== ground);
	if (others.length === 0) {
		return { ink: ground, accents: [ground] };
	}
	const ink = others.reduce((best, color) =>
		contrastOf(color, ground) > contrastOf(best, ground) ? color : best,
	);
	const accents = others.filter((color) => color !== ink && contrastOf(color, ground) > 1.7);
	return { ink, accents: accents.length > 0 ? accents : [ink] };
};

/**
 * One of a list by a share of the way through it, or the next after it that fits. Something that
 * stops fitting then changes only what had it, where dealing from those that fit changes them all.
 */
const dealtOf = <T>(list: readonly T[], share: number, fits: (one: T) => boolean) => {
	const first = Math.min(Math.floor(share * list.length), list.length - 1);
	return list.map((_, i) => list[(first + i) % list.length]).find(fits);
};

/** The ink for what lies across several grounds: the colour whose worst contrast with them is best. */
const inkAcross = (grounds: string[], colors: string[]) => {
	const worst = (color: string) => Math.min(...grounds.map((one) => contrastOf(color, one)));
	const ink = colors.reduce((best, color) => (worst(color) > worst(best) ? color : best));
	return { ink, worst: worst(ink) };
};

type TSort = "icon" | "code" | "gauge" | "texture" | "lettering";

/** What a mark is drawn with. */
interface IPen {
	sheet: TSheet;
	random: () => number;
	/** An eighth of a cell, which every detail is measured in. */
	unit: number;
	level: TLevel;
	ground: string;
	ink: string;
	accent: string;
	/** How far round the loop its motion is, from 0 to under 1; at 0 it's still. */
	flow: number;
	nuIndustrial: TPatternOptions["nuIndustrial"];
}

const pick = <T>(random: () => number, list: readonly T[]) =>
	list[Math.min(Math.floor(random() * list.length), list.length - 1)];

/** The words a machine is printed with. */
const WORDS = [
	"VENT",
	"LOCK",
	"INLET",
	"OUTLET",
	"VALVE",
	"PORT",
	"CORE",
	"CHECK",
	"HOLD",
	"SEAL",
	"INTAKE",
	"COOLANT",
	"UNIT",
	"SERVICE",
	"RELEASE",
	"STERILE",
	"FRAGILE",
	"PRESSURE",
	"HATCH",
	"RESET",
];
const LETTERS = "ABCDEFGHJKLMNPRSTUVWXYZ";

const digitsOf = (random: () => number, count: number) =>
	Array.from({ length: count }, () => Math.floor(random() * 10)).join("");

/** Numbers that say something else to some, never shown as a code. */
const isLoaded = (text: string) => /88|14|18|69|666|420/.test(text.replace(/\D/g, ""));

/** What's thrown until it's a code that says nothing. */
const plainOf = (made: () => string) => {
	for (let tries = 0; tries < 12; tries++) {
		const text = made();
		if (!isLoaded(text)) {
			return text;
		}
	}
	return "07";
};

const codeOf = (random: () => number) => plainOf(() => anyCodeOf(random));

const anyCodeOf = (random: () => number) => {
	const letter = pick(random, LETTERS.split(""));
	return pick(random, [
		`${letter}-${digitsOf(random, 2)}`,
		`${letter}${digitsOf(random, 1)}/${digitsOf(random, 2)}`,
		`${digitsOf(random, 2)}.${digitsOf(random, 1)}`,
		`${digitsOf(random, 3)}-${letter}`,
	]);
};

interface ILettering {
	font?: TLetteringFont;
	/** How tall a capital is. */
	tall: number;
	/** How much wider than drawn. */
	stretch?: number;
	spacing?: number;
	/** Which way it runs: across, or up the side. */
	isUpright?: boolean;
	color?: string;
	level?: TLevel;
}

/** Sets words with their top left at a place; gives how long they came out. */
const write = (
	{ sheet, ink, level }: IPen,
	text: string,
	x: number,
	y: number,
	{ font = "mono", tall, stretch = 1, spacing = 0, isUpright, ...rest }: ILettering,
) => {
	const { loops, width } = lettersOf(text, font, spacing);
	const long = width * tall * stretch;
	sheet.fill(
		rest.level ?? level,
		rest.color ?? ink,
		placed(
			loops,
			isUpright
				? { x: x + tall, y: y + long, scale: [tall * stretch, tall], turn: -TAU / 4 }
				: { x, y: y + tall, scale: [tall * stretch, tall] },
		),
	);
	return long;
};

/** How tall words must be to be no longer than there's room for. */
const tallToFit = (text: string, font: TLetteringFont, long: number, most: number, stretch = 1) =>
	Math.min(most, long / Math.max(lettersOf(text, font).width * stretch, 0.1));

/** The part of a slanted stripe inside a box: `from` to `to` along its top, leaning by its height. */
const slantedIn = (rect: IRect, from: number, to: number): TVec[] => {
	const { x, y, width, height } = rect;
	// Its corners, then cut by the box's sides: the stripe leans left as it goes down.
	const corners: TVec[] = [
		[from, y],
		[to, y],
		[to - height, y + height],
		[from - height, y + height],
	];
	const cut = (outline: TVec[], edge: number, isLeft: boolean) =>
		outline.flatMap((a, i): TVec[] => {
			const b = outline[(i + 1) % outline.length];
			const isIn = ([at]: TVec) => (isLeft ? at >= edge : at <= edge);
			const kept: TVec[] = isIn(a) ? [a] : [];
			if (isIn(a) !== isIn(b) && a[0] !== edge && b[0] !== edge) {
				kept.push([edge, a[1] + ((b[1] - a[1]) * (edge - a[0])) / (b[0] - a[0])]);
			}
			return kept;
		});
	return cut(cut(corners, x, true), x + width, false);
};

/**
 * Slanted stripes across a box, `share` of each step filled. They run on by as many whole steps
 * a loop as come nearest to `pace`, so fine ones go as fast as coarse ones.
 */
const hatchLoops = (
	rect: IRect,
	step: number,
	share: number,
	flow: number,
	pace: number,
): ILoop[] => {
	const loops: ILoop[] = [];
	const on = (flow * Math.max(Math.round(pace / step), 1)) % 1;
	for (let at = -step; at < rect.width + rect.height + step; at += step) {
		const from = rect.x + at + on * step;
		const outline = slantedIn(rect, from, from + step * share);
		if (outline.length > 2) {
			loops.push(loopOf(outline));
		}
	}
	return loops;
};

type TMark = (pen: IPen, rect: IRect) => void;

const squareIn = ({ x, y, width, height }: IRect, share = 1) => {
	const side = Math.min(width, height) * share;
	return { x: x + width / 2, y: y + height / 2, half: side / 2 };
};

/** An icon in the middle of its room, in the sheet's style. */
const iconMark: TMark = (pen, rect) => {
	const { sheet, random, level, ink, accent, nuIndustrial, flow, unit } = pen;
	const { x, y, half } = squareIn(rect);
	const loops = iconOf(Math.floor(random() * 1e6), flow, nuIndustrial.iconSet);
	const [style, isAccent] = [random(), random() < 0.3];
	const color = isAccent ? accent : ink;
	const wanted =
		nuIndustrial.iconStyle === "mixed"
			? style < 0.62
				? "solid"
				: style < 0.88
					? "plate"
					: "outline"
			: nuIndustrial.iconStyle;
	if (wanted === "plate") {
		const plate =
			style < 0.75
				? cutBoxLoop(x - half, y - half, half * 2, half * 2, half * 0.3, [
						false,
						true,
						false,
						false,
					])
				: circleLoop([x, y], half);
		sheet.fill(level, color, [
			plate,
			...inverted(placed(loops, { x, y, scale: half * (style < 0.75 ? 0.66 : 0.58) })),
		]);
		return;
	}
	const at = placed(loops, { x, y, scale: half * (wanted === "outline" ? 0.94 : 1) });
	if (wanted === "outline") {
		sheet.line(
			level,
			color,
			Math.max(unit * 0.14, 0.75),
			at.map(({ nodes }) => flattened(nodes)),
			true,
		);
		return;
	}
	sheet.fill(level, color, at);
};

/** A loop's curves as short straight sides, for lines. */
const flattened = (nodes: ILoop["nodes"]): TVec[] =>
	nodes.flatMap(({ at, out }, i): TVec[] => {
		const { at: to, into } = nodes[(i + 1) % nodes.length];
		if (!out && !into) {
			return [at];
		}
		const [c1, c2] = [
			[at[0] + (out?.[0] ?? 0), at[1] + (out?.[1] ?? 0)],
			[to[0] + (into?.[0] ?? 0), to[1] + (into?.[1] ?? 0)],
		];
		return Array.from({ length: 8 }, (_, step): TVec => {
			const t = step / 8;
			const u = 1 - t;
			return [0, 1].map(
				(axis) =>
					u ** 3 * at[axis] +
					3 * u * u * t * c1[axis] +
					3 * u * t * t * c2[axis] +
					t ** 3 * to[axis],
			) as TVec;
		});
	});

/** Bars of different widths, with their number under them. */
const barcode: TMark = (pen, rect) => {
	const { sheet, random, level, ink, unit, flow, accent } = pen;
	const thin = Math.max(unit * 0.16, 1);
	const isTall = rect.height > rect.width * 1.3;
	const [long, across] = isTall ? [rect.height, rect.width] : [rect.width, rect.height];
	const digits = unit * 0.5;
	const tall = Math.min(across - digits * 1.8, long * 0.7);
	const loops: ILoop[] = [];
	for (let at = 0; at < long; ) {
		const wide = Math.min(pick(random, [1, 1, 2, 3]) * thin, long - at);
		loops.push(
			isTall ? boxLoop(rect.x, rect.y + at, tall, wide) : boxLoop(rect.x + at, rect.y, wide, tall),
		);
		at += wide + pick(random, [1, 1, 2, 3]) * thin;
	}
	sheet.fill(level, ink, loops);
	const count = Math.min(Math.floor(long / (digits * 0.95)), 14);
	const number = digitsOf(random, Math.max(count, 1));
	if (isTall) {
		write(pen, number, rect.x + tall + digits * 0.7, rect.y, { tall: digits, isUpright: true });
	} else {
		write(pen, number, rect.x, rect.y + tall + digits * 0.7, { tall: digits });
	}
	const start = random();
	if (start < 0.5) {
		// The reader's light, there and back.
		const at = (1 - Math.abs(((flow + start) % 1) * 2 - 1)) * (long - thin * 2);
		sheet.fill((level + 1) as TLevel, accent, [
			isTall
				? boxLoop(rect.x - unit * 0.4, rect.y + at, tall + unit * 0.8, thin * 2)
				: boxLoop(rect.x + at, rect.y - unit * 0.4, thin * 2, tall + unit * 0.8),
		]);
	}
};

/** A square of cells some machine can read. */
const matrix: TMark = (pen, rect) => {
	const { sheet, random, level, ink, unit } = pen;
	const { half } = squareIn(rect);
	const count = clamp(Math.round((half * 2) / (unit * 0.55)), 7, 18);
	const cells = Array.from({ length: count * count }, () => random() < 0.5);
	// Solid along two sides and every other cell along the others, so it reads as one block.
	const isFilled = (column: number, row: number) =>
		column === 0 || row === count - 1
			? true
			: row === 0
				? column % 2 === 0
				: column === count - 1
					? row % 2 === 1
					: cells[row * count + column];
	sheet.fill(level, ink, cellLoops(isFilled, count, count, rect.x, rect.y, (half * 2) / count));
};

/** Columns of numbers in pairs or threes. */
const readout: TMark = (pen, rect) => {
	const { random, unit, flow } = pen;
	const tall = unit * 0.52;
	const step = tall * 1.75;
	const rows = clamp(Math.floor(rect.height / step), 1, 7);
	const isHex = random() < 0.5;
	const group = isHex ? 2 : 3;
	const wide = tall * 0.83 * (group + 1);
	const columns = clamp(Math.floor((rect.width + tall * 0.8) / wide), 1, 8);
	for (let row = 0; row < rows; row++) {
		const filled = row === rows - 1 && rows > 1 ? Math.ceil(random() * columns) : columns;
		const groups = Array.from({ length: filled }, () => {
			const at = random();
			// Some count on as the loop goes, and are back where they were at its end.
			const now = at + (at < 0.4 ? Math.floor(flow * 12) / 12 : 0);
			const value = Math.floor((now % 1) * (isHex ? 256 : 1000));
			return value
				.toString(isHex ? 16 : 10)
				.toUpperCase()
				.padStart(group, "0");
		});
		write(pen, groups.join(" "), rect.x, rect.y + row * step, { tall });
	}
};

/** A rule with its steps marked, and where it stands. */
const ruler: TMark = (pen, rect) => {
	const { sheet, random, level, ink, accent, unit, flow } = pen;
	const isTall = rect.height > rect.width;
	const long = isTall ? rect.height : rect.width;
	const step = unit * 0.5;
	const count = Math.floor(long / step);
	const thin = Math.max(unit * 0.1, 0.75);
	const box = (along: number, across: number, wide: number, tall: number) =>
		isTall
			? boxLoop(rect.x + across, rect.y + along, tall, wide)
			: boxLoop(rect.x + along, rect.y + across, wide, tall);
	const first = Math.floor(random() * 9);
	const loops: ILoop[] = [];
	for (let i = 0; i <= count; i++) {
		const tall = i % 10 === 0 ? 1.5 : i % 5 === 0 ? 1 : 0.55;
		loops.push(box(i * step, 0, thin, unit * tall));
		if (i % 10 === 0 && (i + 3) * step < long) {
			const text = `${first + i / 10}`.padStart(2, "0");
			const tall = unit * 0.5;
			if (isTall) {
				write(pen, text, rect.x + unit * 1.8, rect.y + i * step, { tall });
			} else {
				write(pen, text, rect.x + i * step + unit * 0.3, rect.y + unit * 1.1, { tall });
			}
		}
	}
	sheet.fill(level, ink, loops);
	const at = random();
	const stands = clamp(at + (Math.sin(TAU * (flow + at)) - Math.sin(TAU * at)) * 0.3, 0, 1);
	sheet.fill(level, accent, [
		placed(
			[
				loopOf([
					[0, 0],
					[0.5, 0.9],
					[-0.5, 0.9],
				]),
			],
			isTall
				? {
						x: rect.x + unit * 2.9,
						y: rect.y + stands * count * step,
						scale: unit * 0.8,
						turn: -TAU / 4,
					}
				: { x: rect.x + stands * count * step, y: rect.y + unit * 1.9, scale: unit * 0.8 },
		)[0],
	]);
};

/** A dial: steps round it, an arc as far as it reads, a hand. */
const dial: TMark = (pen, rect) => {
	const { sheet, random, level, ink, accent, flow } = pen;
	const { x, y, half } = squareIn(rect);
	const [from, sweep] = pick(random, [
		[TAU * 0.375, TAU * 0.75],
		[TAU * 0.5, TAU * 0.5],
		[-TAU * 0.25, TAU],
	]);
	const ticks = pick(random, [24, 36, 48]);
	const isRound = sweep === TAU;
	const loops = Array.from({ length: isRound ? ticks : ticks + 1 }, (_, i) => {
		const isLong = i % (ticks / 12) === 0;
		return placed(
			[
				boxLoop(
					isLong ? 0.8 : 0.89,
					isLong ? -0.012 : -0.007,
					isLong ? 0.2 : 0.11,
					isLong ? 0.024 : 0.014,
				),
			],
			{ x, y, scale: half, turn: from + (sweep * i) / ticks },
		)[0];
	});
	const start = random() * 0.8 + 0.1;
	const reads = isRound
		? start + flow
		: clamp(start + (Math.sin(TAU * (flow + start)) - Math.sin(TAU * start)) * 0.3, 0.02, 0.98);
	const lit = isRound ? start : reads;
	sheet.fill(level, ink, loops);
	sheet.fill(level, accent, [bandLoop([x, y], half * 0.72, half * 0.56, from, from + sweep * lit)]);
	const turn = from + sweep * reads;
	sheet.fill(level, ink, [
		...placed(
			[
				loopOf([
					[0.17, -0.035],
					[0.5, -0.012],
					[0.5, 0.012],
					[0.17, 0.035],
				]),
			],
			{ x, y, scale: half, turn },
		),
		...ringLoops([x, y], half * 0.14, half * 0.06),
	]);
};

/** Bars that show how much of each there is. */
const levels: TMark = (pen, rect) => {
	const { sheet, random, level, ink, accent, unit, flow } = pen;
	const isTall = rect.height > rect.width * 1.2;
	const [long, across] = isTall ? [rect.height, rect.width] : [rect.width, rect.height];
	const rows = clamp(Math.floor(across / (unit * 1.1)), 1, 6);
	const step = across / rows;
	const parts = clamp(Math.floor(long / (unit * 0.6)), 4, 32);
	const wide = long / parts;
	for (let row = 0; row < rows; row++) {
		const [start, isHot] = [random(), random() < 0.25];
		const full = clamp(
			0.15 + start * 0.8 + (Math.sin(TAU * (flow + start)) - Math.sin(TAU * start)) * 0.2,
			0.05,
			1,
		);
		const lit = Math.round(full * parts);
		const tall = Math.min(step * 0.55, unit * 0.9);
		sheet.fill(
			level,
			isHot ? accent : ink,
			Array.from({ length: parts }, (_, i) => {
				// What isn't lit is a mark to say where it would be.
				const high = i < lit ? tall : tall * 0.2;
				const [along, off] = [i * wide, row * step + tall - high];
				return isTall
					? boxLoop(rect.x + off, rect.y + long - along - wide * 0.7, high, wide * 0.7)
					: boxLoop(rect.x + along, rect.y + off, wide * 0.7, high);
			}),
		);
	}
};

const hatch: TMark = ({ sheet, random, level, ink, accent, unit, flow }, rect) => {
	const step = unit * pick(random, [0.5, 0.5, 0.8, 2]);
	sheet.fill(level, random() < 0.3 ? accent : ink, hatchLoops(rect, step, 0.5, flow, unit * 8));
};

const checker: TMark = ({ sheet, random, level, ink, unit }, rect) => {
	const side = unit * pick(random, [0.35, 0.5, 1]);
	const columns = Math.max(Math.floor(rect.width / side), 1);
	const rows = Math.max(Math.floor(Math.min(rect.height, rect.width) / side), 1);
	sheet.fill(
		level,
		ink,
		Array.from({ length: columns * rows }, (_, i) => i).flatMap((i) => {
			const [column, row] = [i % columns, Math.floor(i / columns)];
			// A hair smaller than its square, so corners that meet don't join.
			return (column + row) % 2 === 0
				? [boxLoop(rect.x + column * side, rect.y + row * side, side * 0.995, side * 0.995)]
				: [];
		}),
	);
};

/** Specks that shrink from one side to the other. */
const ramp: TMark = ({ sheet, random, level, ink, accent, unit, flow }, rect) => {
	const step = unit * pick(random, [0.5, 0.65, 0.9]);
	const columns = Math.max(Math.floor(rect.width / step), 1);
	const rows = Math.max(Math.floor(rect.height / step), 1);
	const [shape, way] = [
		pick(random, ["square", "circle", "cross"] as const),
		pick(random, [0, 1, 2]),
	];
	const color = random() < 0.35 ? accent : ink;
	const STEPS = 7;
	const bySize = Array.from({ length: STEPS }, () => [] as TVec[]);
	for (let row = 0; row < rows; row++) {
		for (let column = 0; column < columns; column++) {
			const [u, v] = [(column + 0.5) / columns, (row + 0.5) / rows];
			const share = [u, 1 - v, Math.min(Math.hypot(u * 2 - 1, v * 2 - 1), 1)][way];
			// There and back once a loop, from where it is at rest.
			const tone = 1 - Math.abs(((share / 2 + flow) % 1) * 2 - 1);
			const size = Math.min(Math.floor((1 - tone) * STEPS), STEPS - 1);
			bySize[size].push([rect.x + (column + 0.5) * step, rect.y + (row + 0.5) * step]);
		}
	}
	bySize.forEach((places, i) => {
		if (places.length > 0) {
			sheet.dot(level, color, shape, step * lerp(0.14, 0.9, i / (STEPS - 1)), places);
		}
	});
};

/** Grooves side by side that all step aside at the same place. */
const ribs: TMark = ({ sheet, random, level, ink, accent, unit }, rect) => {
	const step = unit * pick(random, [0.5, 0.75]);
	const isTall = rect.height > rect.width;
	const [long, across] = isTall ? [rect.height, rect.width] : [rect.width, rect.height];
	const jog = Math.min(across * 0.35, long * 0.3);
	const count = Math.max(Math.floor((across - jog) / step), 1);
	const at = long * (0.2 + random() * 0.3);
	const back = at + jog + (long - at - jog * 2) * (0.3 + random() * 0.5);
	const [isBack, isFlipped] = [random() < 0.6 && back + jog < long, random() < 0.5];
	const lean = Math.tan(TAU / 16);
	const runs = Array.from({ length: count + 1 }, (_, i): TVec[] => {
		const [y, late] = [i * step, i * step * lean];
		const spots: TVec[] = [
			[0, y],
			[at - late, y],
			[at - late + jog, y + jog],
			...(isBack
				? ([
						[back + late, y + jog],
						[back + late + jog, y],
						[long, y],
					] as TVec[])
				: ([[long, y + jog]] as TVec[])),
		];
		return spots.map(([a, b]): TVec => {
			const off = isFlipped ? across - b : b;
			return isTall ? [rect.x + off, rect.y + a] : [rect.x + a, rect.y + off];
		});
	});
	sheet.line(level, random() < 0.4 ? accent : ink, Math.max(step * 0.4, 0.6), runs);
};

/** A code in letters as large as fit. */
const code: TMark = (pen, rect) => {
	const { random, unit, accent, ink } = pen;
	const text = codeOf(random);
	const isUpright = rect.height > rect.width * 1.4;
	const [long, across] = isUpright ? [rect.height, rect.width] : [rect.width, rect.height];
	const [font, stretch] = pick(random, [
		["grotesk", 1],
		["grotesk", 1.35],
		["poster", 1],
	] as const);
	const tall = tallToFit(text, font, long, across * 0.9, stretch);
	write(pen, text, rect.x, rect.y, { font, tall, stretch, isUpright });
	if (!isUpright && across - tall > unit * 1.4) {
		const small = unit * 0.5;
		write(pen, pick(random, WORDS), rect.x, rect.y + tall + unit * 0.7, { tall: small });
		pen.sheet.fill(pen.level, random() < 0.5 ? accent : ink, [
			boxLoop(rect.x + long * 0.55, rect.y + tall + unit * 0.7, long * 0.45, small),
		]);
	}
};

/** A word with what it's about under it, in small print. */
const label: TMark = (pen, rect) => {
	const { random, unit } = pen;
	const word = pick(random, WORDS);
	const isUpright = rect.height > rect.width * 1.4;
	const [long, across] = isUpright ? [rect.height, rect.width] : [rect.width, rect.height];
	const tall = tallToFit(word, "grotesk", long, Math.min(across * 0.45, unit * 2.6));
	write(pen, word, rect.x, rect.y, { font: "grotesk", tall, isUpright });
	const small = unit * 0.45;
	const room = Math.floor((across - tall - unit * 0.6) / (small * 1.7));
	for (let i = 0; i < Math.min(room, 3); i++) {
		const text = `${pick(random, WORDS)} ${digitsOf(random, 3)}/${codeOf(random)}`;
		const off = tall + unit * 0.6 + i * small * 1.7;
		const fit = Math.max(Math.floor(long / (small * 0.83)), 1);
		write(
			pen,
			text.slice(0, fit).trim(),
			rect.x + (isUpright ? off : 0),
			rect.y + (isUpright ? 0 : off),
			{
				tall: small,
				isUpright,
			},
		);
	}
};

/** Arrows one after another; as the loop goes, each lights in turn. */
const arrows: TMark = ({ sheet, random, level, ink, accent, flow }, rect) => {
	const isTall = rect.height > rect.width;
	const [long, across] = isTall ? [rect.height, rect.width] : [rect.width, rect.height];
	// Three at least, so they show a way rather than stand as a mark.
	const tall = Math.min(across, long / 2.5);
	const step = tall * 0.62;
	const count = Math.max(Math.floor((long - tall * 0.5) / step), 3);
	const turn = isTall ? pick(random, [TAU / 4, -TAU / 4]) : pick(random, [0, TAU / 2]);
	const [x, y] = [rect.x + rect.width / 2, rect.y + rect.height / 2];
	// None is lit at rest, and then each in turn, twice a loop.
	const lit = (Math.floor(flow * (count + 1) * 2) % (count + 1)) - 1;
	for (let i = 0; i < count; i++) {
		const at = (i - (count - 1) / 2) * (step / tall) * 2;
		sheet.fill(
			level,
			i === lit ? accent : ink,
			placed(
				[
					loopOf([
						[at - 0.6, -1],
						[at, -1],
						[at + 0.6, 0],
						[at, 1],
						[at - 0.6, 1],
						[at, 0],
					]),
				],
				{ x, y, scale: tall / 2, turn },
			),
		);
	}
};

interface IMarkKind {
	id: string;
	sort: TSort;
	mark: TMark;
	/** How many times as long as wide its room may be. */
	shortest: number;
	longest: number;
}

const MARKS: IMarkKind[] = [
	{ id: "icon", sort: "icon", mark: iconMark, shortest: 1, longest: 1.2 },
	{ id: "barcode", sort: "code", mark: barcode, shortest: 1.4, longest: 8 },
	{ id: "matrix", sort: "code", mark: matrix, shortest: 1, longest: 1.5 },
	{ id: "readout", sort: "code", mark: readout, shortest: 1, longest: 6 },
	{ id: "ruler", sort: "gauge", mark: ruler, shortest: 2, longest: 99 },
	{ id: "dial", sort: "gauge", mark: dial, shortest: 1, longest: 1.2 },
	{ id: "levels", sort: "gauge", mark: levels, shortest: 1, longest: 8 },
	{ id: "hatch", sort: "texture", mark: hatch, shortest: 1, longest: 99 },
	{ id: "checker", sort: "texture", mark: checker, shortest: 1, longest: 99 },
	{ id: "ramp", sort: "texture", mark: ramp, shortest: 1, longest: 8 },
	{ id: "ribs", sort: "texture", mark: ribs, shortest: 1, longest: 99 },
	{ id: "code", sort: "lettering", mark: code, shortest: 1, longest: 6 },
	{ id: "label", sort: "lettering", mark: label, shortest: 1.4, longest: 6 },
	{ id: "arrows", sort: "lettering", mark: arrows, shortest: 1.4, longest: 99 },
];

const shareOf = (nuIndustrial: TPatternOptions["nuIndustrial"], sort: TSort) =>
	({
		icon: nuIndustrial.iconShare,
		code: nuIndustrial.codeShare,
		gauge: nuIndustrial.gaugeShare,
		texture: nuIndustrial.textureShare,
		lettering: nuIndustrial.letteringShare,
	})[sort];

/**
 * Marks in the order they'd be dealt: each draws a time to wait, shorter the larger its sort's
 * share, so a share turned up only ever brings its own sort forward and the rest keep their order.
 */
const inTurn = (
	random: () => number,
	nuIndustrial: TPatternOptions["nuIndustrial"],
	marks: IMarkKind[],
) =>
	marks
		.map((one) => {
			const wait = -Math.log(1 - random());
			// Icons are one mark where the other sorts have three or four.
			const share = shareOf(nuIndustrial, one.sort) * (one.sort === "icon" ? 3 : 1);
			return { one, wait: share > 0 ? wait / share : Number.POSITIVE_INFINITY };
		})
		.filter(({ wait }) => Number.isFinite(wait))
		.sort((a, b) => a.wait - b.wait)
		.map(({ one }) => one);

/**
 * The marks a sheet has at all: as many different ones as asked for, given out to the sorts by
 * their shares one at a time, so a sort turned up is sure to be there. The seed says which marks
 * of a sort come first, and which sort of two alike.
 */
const marksOf = ({ seed, nuIndustrial }: TPatternOptions) => {
	const random = seededRandom(seed * 3571 + 19);
	const waiting = MARKS.map((one) => ({ one, at: random() }))
		.sort((a, b) => a.at - b.at)
		.map(({ one }) => one);
	const taken: IMarkKind[] = [];
	while (taken.length < nuIndustrial.markKinds) {
		let next = -1;
		let most = 0;
		for (const [i, one] of waiting.entries()) {
			const already = taken.filter(({ sort }) => sort === one.sort).length;
			const claim = shareOf(nuIndustrial, one.sort) / (already + 1);
			if (claim > most) {
				[next, most] = [i, claim];
			}
		}
		if (next < 0) {
			break;
		}
		taken.push(...waiting.splice(next, 1));
	}
	return taken;
};

/** Draws one of the sheet's marks in its room, or in as much of that as suits it. */
const drawMark = (pen: IPen, rect: IRect, marks: IMarkKind[]) => {
	const { random, nuIndustrial } = pen;
	const isTall = rect.height > rect.width;
	const [long, across] = isTall ? [rect.height, rect.width] : [rect.width, rect.height];
	const lasting = long / across;
	const turns = inTurn(random, nuIndustrial, marks);
	const chosen =
		turns.find((one) => lasting >= one.shortest * 0.98 && lasting <= one.longest) ??
		turns.find((one) => lasting > one.longest) ??
		turns[0];
	if (!chosen) {
		return;
	}
	const most = across * chosen.longest;
	const least = long / chosen.shortest;
	const [longer, wider] = [Math.min(long, most), Math.min(across, least)];
	chosen.mark(pen, {
		...rect,
		width: isTall ? wider : longer,
		height: isTall ? longer : wider,
	});
};

const inset = ({ x, y, width, height }: IRect, by: number): IRect => ({
	x: x + by,
	y: y + by,
	width: Math.max(width - by * 2, 1),
	height: Math.max(height - by * 2, 1),
});

interface IPlace {
	column: number;
	row: number;
	wide: number;
	tall: number;
}

/** The smallest cell of a sheet this large. */
const finestCell = (width: number, height: number) =>
	Math.max(Math.sqrt((width * height) / MOST_PLACES), 8);

/** The smallest size that still changes a sheet, or a Poster, in this box. */
export const finestNuIndustrial = ({ box, variant }: TPatternOptions) => {
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	return variant === "poster"
		? Math.min(width, height) * FINEST_POSTER
		: Math.floor(largestAlike(box, finestCell(width, height)));
};

/** The sheet's grid: how large a cell is, how many there are, and which are taken. */
const gridOf = ({ box, size }: TPatternOptions) => {
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const wanted = Math.max(size, finestCell(width, height));
	const columns = Math.max(Math.round(width / wanted), 1);
	const rows = Math.max(Math.round(height / wanted), 1);
	const [across, down] = [width / columns, height / rows];
	const taken = new Uint8Array(columns * rows);
	return {
		columns,
		rows,
		cell: Math.min(across, down),
		isFree: ({ column, row, wide, tall }: IPlace) => {
			if (column < 0 || row < 0 || column + wide > columns || row + tall > rows) {
				return false;
			}
			for (let y = row; y < row + tall; y++) {
				for (let x = column; x < column + wide; x++) {
					if (taken[y * columns + x]) {
						return false;
					}
				}
			}
			return true;
		},
		take: ({ column, row, wide, tall }: IPlace) => {
			for (let y = Math.max(row, 0); y < Math.min(row + tall, rows); y++) {
				for (let x = Math.max(column, 0); x < Math.min(column + wide, columns); x++) {
					taken[y * columns + x] = 1;
				}
			}
		},
		rectOf: ({ column, row, wide, tall }: IPlace): IRect => ({
			x: box.minX + column * across,
			y: box.minY + row * down,
			width: wide * across,
			height: tall * down,
		}),
	};
};

type TGrid = ReturnType<typeof gridOf>;

const plateLoop = (
	{ x, y, width, height }: IRect,
	{ cornerStyle, cornerSize }: TPatternOptions["nuIndustrial"],
	cell: number,
	which: boolean[],
) => {
	const corner = cornerSize * cell;
	if (cornerStyle === "round" && corner > 0) {
		return roundBoxLoop(x, y, width, height, corner);
	}
	return cornerStyle === "cut"
		? cutBoxLoop(x, y, width, height, corner, which)
		: boxLoop(x, y, width, height);
};

/** The grounds a place lies across. */
const groundsOf = (rect: IRect, groundAt: (x: number, y: number) => string) => {
	const steps = [0.01, 0.25, 0.5, 0.75, 0.99];
	return [
		...new Set(
			steps.flatMap((u) =>
				steps.map((v) => groundAt(rect.x + rect.width * u, rect.y + rect.height * v)),
			),
		),
	];
};

/** Corners round a mark and a line out to what it's called, as on a drawing of a part. */
const drawCallouts = (pen: IPen, rect: IRect, box: TPatternOptions["box"]) => {
	const { sheet, random, unit, ink, accent, level, flow } = pen;
	const thin = Math.max(unit * 0.09, 0.75);
	const reach = unit * 1.4;
	const { x, y, width, height } = rect;
	const [right, bottom] = [x + width, y + height];
	const corner = (at: TVec, across: number, down: number): TVec[] => [
		[at[0] + across * reach, at[1]],
		at,
		[at[0], at[1] + down * reach],
	];
	sheet.line(level, ink, thin, [
		corner([x, y], 1, 1),
		corner([right, y], -1, 1),
		corner([right, bottom], -1, -1),
		corner([x, bottom], 1, -1),
	]);
	const tall = unit * 0.6;
	const [name, code] = [pick(random, WORDS), codeOf(random)];
	const [left, top] = [Math.max(x, box.minX + unit), Math.max(y, box.minY + unit)];
	write(pen, `${name} ${code}`, left + unit * 0.7, top + unit * 0.7, { tall });
	const steps = 24;
	const low = Math.min(bottom, box.maxY - unit) - unit * 0.7;
	sheet.fill(
		level,
		ink,
		Array.from({ length: steps + 1 }, (_, i) => {
			const high = i % 6 === 0 ? unit * 0.7 : unit * 0.35;
			return boxLoop(x + width * 0.3 + (width * 0.4 * i) / steps, low - high, thin, high);
		}),
	);
	// What the scale reads, which goes along it and back with Flow.
	const reading = 0.25 + ((1 - Math.cos(TAU * flow)) / 2) * 0.5;
	const pointer = unit * 0.4;
	sheet.fill(4, accent, [
		boxLoop(
			x + width * (0.3 + 0.4 * reading) - pointer / 2,
			low - unit * 0.7 - pointer * 1.4,
			pointer,
			pointer,
		),
	]);
	// Out from somewhere on it to the side with the most room.
	const [u, v] = [0.62 + random() * 0.16, 0.24 + random() * 0.2];
	const from: TVec = [x + width * u, y + height * v];
	const isRight = box.maxX - right > x - box.minX;
	const end = isRight ? Math.min(right + unit * 5, box.maxX - unit * 5) : x - unit * 2;
	if (isRight && end > right) {
		const bend: TVec = [from[0] + (from[1] - (y + unit * 3)), y + unit * 3];
		sheet.line(4, accent, thin * 1.4, [[from, bend, [end, bend[1]]]]);
		sheet.fill(4, accent, [
			circleLoop(from, unit * 0.35),
			boxLoop(end, bend[1] - unit * 0.35, unit * 0.7, unit * 0.7),
		]);
		write(pen, codeOf(random), end + unit * 1.1, bend[1] - tall / 2, { tall });
	}
};

/** The square a mark drawn large fills. */
const roomOfHero = (
	{ x, y, size }: TPatternOptions["nuIndustrial"]["heroes"][number],
	box: TPatternOptions["box"],
): IRect => {
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const side = Math.min(width, height) * size;
	return {
		x: box.minX + width * x - side / 2,
		y: box.minY + height * y - side / 2,
		width: side,
		height: side,
	};
};

/** The marks drawn large, in their order. What lies under each is left empty, whole cells of it. */
const drawHeroes = (
	options: TPatternOptions,
	grid: TGrid,
	penOn: (random: () => number, ground: string, level: TLevel) => IPen,
	groundAt: (x: number, y: number) => string,
) => {
	const { box, nuIndustrial, seed } = options;
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const one = grid.rectOf({ column: 0, row: 0, wide: 1, tall: 1 });
	for (const hero of nuIndustrial.heroes) {
		const { subject, size } = hero;
		if (subject === "none") {
			continue;
		}
		// Its own throw goes by its id, so one taken away leaves the others as they were.
		const random = seededRandom(throwOfId(hero.id) ^ (seed * 6151 + hero.take * 7927 + 41));
		const half = (Math.min(width, height) * size) / 2;
		const [x, y] = [box.minX + width * hero.x, box.minY + height * hero.y];
		const grounds = groundsOf(roomOfHero(hero, box), groundAt);
		const { ink } = inkAcross(grounds, options.colors);
		const own = penOn(random, groundAt(x, y), 3);
		// Its accent is another colour than its ink, where there's one that reads on every ground.
		const others = options.colors.filter(
			(color) => color !== ink && inkAcross(grounds, [color]).worst > 1.7,
		);
		const pen = { ...own, ink, accent: own.accent === ink ? (others[0] ?? ink) : own.accent };
		const { sheet, level, accent, ground, flow, unit } = pen;
		const turn = (hero.turn / 360) * TAU;
		/** Loops drawn round 0, 0 at its size, put where it is. */
		const put = (color: string, loops: ILoop[], on: TLevel = level) =>
			sheet.fill(on, color, placed(loops, { x, y, scale: half, turn }));
		const spot = ([u, v]: TVec): TVec => [
			x + (u * Math.cos(turn) - v * Math.sin(turn)) * half,
			y + (u * Math.sin(turn) + v * Math.cos(turn)) * half,
		];
		let [across, down] = [half, half];
		switch (subject) {
			case "number": {
				const text = random() < 0.5 ? plainOf(() => digitsOf(random, 2)) : codeOf(random);
				const font = pick(random, ["grotesk", "poster", "poster"] as const);
				const { loops, width: long } = lettersOf(text, font);
				const tall = Math.min(1.7, (width * 0.92) / long / half);
				put(ink, placed(loops, { x: (-long * tall) / 2, y: tall / 2, scale: tall }));
				[across, down] = [(half * long * tall) / 2 + unit, (half * tall) / 2 + unit];
				break;
			}
			case "dial": {
				const rings = 7;
				for (let ring = 0; ring < rings; ring++) {
					const outer = 1 - ring * 0.125;
					const deep = pick(random, [0.02, 0.05, 0.08]);
					const parts = pick(random, [1, 2, 3, 4, 12, 36, 72]);
					const full = pick(random, [0.3, 0.55, 0.8, 0.95]);
					const pace = pick(random, [1, -1, 0, 2, -2]);
					const start = random() * TAU + flow * TAU * pace;
					const step = TAU / parts;
					put(
						random() < 0.25 ? accent : ink,
						Array.from({ length: parts }, (_, part) =>
							bandLoop(
								[0, 0],
								outer,
								outer - deep,
								start + part * step,
								start + (part + full) * step,
							),
						),
					);
				}
				put(ink, [circleLoop([0, 0], 0.07)]);
				break;
			}
			case "ribs": {
				// Grooves one inside the next round a cut corner, the same on both sides.
				const count = 13;
				const step = 1 / (count + 1);
				const cut = 0.35 + random() * 0.4;
				const slot = 0.06 + random() * 0.12;
				const isOpen = random() < 0.5;
				const runs = Array.from({ length: count }, (_, groove): TVec[][] => {
					const off = groove * step * 0.9;
					const a = 1 - off;
					const c = clamp(cut - off * 0.586, 0, a - slot);
					const side: TVec[] = [
						[slot, -a],
						[a - c, -a],
						[a, -a + c],
						...(isOpen
							? ([[a, 1]] as TVec[])
							: ([
									[a, a - c],
									[a - c, a],
									[slot, a],
								] as TVec[])),
					];
					return [1, -1].map((way) => side.map(([u, v]): TVec => spot([u * way, v])));
				}).flat();
				sheet.line(level, ink, half * step * 0.45, runs);
				put(accent, [
					cutBoxLoop(-slot * 0.5, -1, slot, 0.7, slot * 0.4),
					circleLoop([0, 0.02], slot * 0.8),
				]);
				break;
			}
			case "burst": {
				// Blades round a middle, each a step longer or shorter than the last.
				const count = pick(random, [36, 48, 72]);
				const waves = pick(random, [2, 3, 4, 6]);
				const step = TAU / count;
				const [inner, deep] = [0.24 + random() * 0.2, 0.25 + random() * 0.3];
				const isHot = pick(random, [6, 9, 12]);
				for (const isLit of [false, true]) {
					put(
						isLit ? accent : ink,
						Array.from({ length: count }, (_, i) => i)
							.filter((i) => (i % isHot === 0) === isLit)
							.map((i) => {
								const wave = Math.cos(TAU * ((i / count) * waves - flow));
								return bandLoop(
									[0, 0],
									1 - (deep * (1 - wave)) / 2,
									inner,
									step * i,
									step * (i + 0.5),
								);
							}),
					);
				}
				put(ink, ringLoops([0, 0], inner * 0.8, inner * 0.55));
				break;
			}
			default:
				put(ink, iconOf(Math.floor(random() * 1e6), flow, nuIndustrial.iconSet));
		}
		const rect = { x: x - across, y: y - down, width: across * 2, height: down * 2 };
		// Only where it's all on one ground: the cuts are drawn in it, and would show on another.
		if (hero.grooveDepth > 0 && grounds.length === 1) {
			// Wider from one end to the other.
			const count = 26;
			const step = rect.height / count;
			for (let i = 0; i < count; i++) {
				const at = i + flow;
				// Each comes in from nothing and is gone again as it leaves, so none blinks.
				const deep = (at / count) * Math.min(count - at, 1) * hero.grooveDepth * 0.9;
				if (deep * step > 0.3) {
					sheet.line(4, ground, deep * step, [
						[
							[rect.x - 1, rect.y + at * step],
							[rect.x + rect.width + 1, rect.y + at * step],
						],
					]);
				}
			}
		}
		const around = inset(rect, -unit);
		if (hero.hasCallouts) {
			drawCallouts(pen, around, box);
		}
		const [left, top] = [
			Math.floor((around.x - box.minX) / one.width),
			Math.floor((around.y - box.minY) / one.height),
		];
		grid.take({
			column: left,
			row: top,
			wide: Math.ceil((around.x + around.width - box.minX) / one.width) - left,
			tall: Math.ceil((around.y + around.height - box.minY) / one.height) - top,
		});
	}
};

/** The grids of marks everything lines up with. */
const drawGrids = (
	{ nuIndustrial, box }: TPatternOptions,
	grid: TGrid,
	sheet: TSheet,
	groundAt: (x: number, y: number) => string,
	colors: string[],
	level: TLevel,
) => {
	const { cell, columns, rows } = grid;
	// The marks along the edges are cut there: nothing here is behind a mask.
	const across = (x: number) => clamp(x, box.minX, box.maxX);
	const down = (y: number) => clamp(y, box.minY, box.maxY);
	for (const { style, step, size, strength } of nuIndustrial.grids) {
		if (style === "none" || strength === 0) {
			continue;
		}
		const reach = (cell * size * step) / 2;
		const thin = Math.max(cell * 0.012, 0.75);
		for (let row = 0; row <= rows; row += step) {
			for (let column = 0; column <= columns; column += step) {
				const {
					x,
					y,
					width: cellWidth,
					height: cellHeight,
				} = grid.rectOf({ column, row, wide: 1, tall: 1 });
				const ground = groundAt(
					clamp(x, box.minX + 1, box.maxX - 1),
					clamp(y, box.minY + 1, box.maxY - 1),
				);
				const color = mixColors(ground, inksOn(ground, colors).ink, strength);
				if (style === "squares") {
					const side = cell * size * 0.5;
					const [left, top] = [across(x - side / 2), down(y - side / 2)];
					sheet.fill(level, color, [
						boxLoop(left, top, across(x + side / 2) - left, down(y + side / 2) - top),
					]);
				} else if (style === "corners") {
					const { width, height } = grid.rectOf({
						column,
						row,
						wide: Math.min(step, columns - column),
						tall: Math.min(step, rows - row),
					});
					const [a, b] = [x + cell * 0.06, y + cell * 0.06];
					const [c, d] = [x + width - cell * 0.06, y + height - cell * 0.06];
					if (row < rows && column < columns) {
						sheet.line(level, color, thin, [
							[
								[a, b + reach],
								[a, b],
								[a + reach, b],
							],
							[
								[c - reach, d],
								[c, d],
								[c, d - reach],
							],
						]);
					}
				} else {
					const [wide, tall] =
						style === "lines"
							? // Each a hair past halfway to the next, so there's no gap between them.
								[(cellWidth * step) / 2 + thin, (cellHeight * step) / 2 + thin]
							: [reach, reach];
					sheet.line(level, color, thin, [
						[
							[across(x - wide), y],
							[across(x + wide), y],
						],
						[
							[x, down(y - tall)],
							[x, down(y + tall)],
						],
					]);
				}
			}
		}
	}
};

/** Small print along the top of a plate, and its number in the corner. */
const printSmall = (pen: IPen, rect: IRect) => {
	const { random, unit } = pen;
	const tall = unit * 0.45;
	const text = `${codeOf(random)}`;
	write(pen, text, rect.x, rect.y, { tall });
	const number = digitsOf(random, 2);
	const long = lettersOf(number, "mono").width * tall;
	if (rect.width > unit * 6) {
		write(pen, number, rect.x + rect.width - long, rect.y, { tall });
	}
};

/** The compositions a poster is thrown among. */
const COMPOSITIONS = [
	"corner",
	"band",
	"crop",
	"split",
	"row",
	"block",
	"middle",
	"stripe",
] as const;

/** Where a poster's few things are: as asked for, or as its seed has it. */
export const compositionOf = ({ composition }: TPatternOptions["nuIndustrial"], seed: number) =>
	composition === "auto" ? pick(seededRandom(seed * 6007 + 41), COMPOSITIONS) : composition;

/**
 * A poster: flat fields and next to nothing on them. Where things go is composed, not thrown:
 * everything hangs from one margin or stands on a third, there's one large thing at most, and
 * one touch of a third colour.
 */
const layPoster = (
	{ box, colors, nuIndustrial, seed, size }: TPatternOptions,
	sheet: TSheet,
	flow: number,
	layPlate: (place: IRect, color: string, random: () => number, level?: TLevel) => void,
	groundAt: (x: number, y: number) => string,
) => {
	const random = seededRandom(seed * 8191 + 77);
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const short = Math.min(width, height);
	const isPortrait = height > width;
	const base = clamp(size, short * FINEST_POSTER, short * 0.35);
	const edge = Math.max(short * 0.065, base * 0.35);
	const [left, top] = [box.minX + edge, box.minY + edge];
	const [right, bottom] = [box.maxX - edge, box.maxY - edge];
	const composition = compositionOf(nuIndustrial, seed);
	const [ground, ...rest] = colors;
	const { ink: main } = inksOn(ground, colors);
	// The field's colour: one that something can be read on beside the ground.
	const field =
		dealtOf(rest, random(), (color) => inkAcross([ground, color], colors).worst > 1.6) ?? main;
	/** The field's colour is only spent where there's a field, else it's left for the touch. */
	let hasField = false;
	const lay = (place: IRect, own?: () => number) => {
		hasField = true;
		layPlate(place, field, own ?? (() => 1), own ? undefined : 0);
	};
	const hasIcons = nuIndustrial.iconShare > 0;
	const hasText = nuIndustrial.letteringShare > 0;
	const penAt = (x: number, y: number, own = random): IPen => {
		const on = groundAt(x, y);
		const { ink, accents } = inksOn(on, colors);
		return {
			sheet,
			random: own,
			unit: base / 8,
			level: 2,
			ground: on,
			ink,
			accent: accents[0],
			flow,
			nuIndustrial,
		};
	};
	const word = pick(random, WORDS);
	const number = codeOf(random);
	const [small, middling] = [base * 0.11, base * 0.42];
	const iconSeed = () => Math.floor(random() * 1e6);
	const icon = (x: number, y: number, side: number, seedOf = iconSeed(), color?: string) => {
		if (hasIcons) {
			const pen = penAt(clamp(x, box.minX, box.maxX), clamp(y, box.minY, box.maxY));
			sheet.fill(
				2,
				color ?? pen.ink,
				placed(iconOf(seedOf, flow, nuIndustrial.iconSet), {
					x: x + side / 2,
					y: y + side / 2,
					scale: side / 2,
				}),
			);
		}
	};
	/** Lines of small print from a place, set to the right of it or back from it. */
	const lines = (texts: string[], x: number, y: number, isFromRight = false) => {
		texts.forEach((text, i) => {
			if (hasText) {
				const long = lettersOf(text, "mono", 0.08).width * small;
				write(
					penAt(x + (isFromRight ? -1 : 1), y),
					text,
					isFromRight ? x - long : x,
					y + i * small * 1.9,
					{
						tall: small,
						spacing: 0.08,
					},
				);
			}
		});
	};
	const heading = (text: string, x: number, y: number, tall: number, font: TLetteringFont) =>
		hasText ? write(penAt(x + 1, y + 1), text, x, y, { tall, font }) : 0;
	const lineOf = () => `${pick(random, WORDS)} ${codeOf(random)}`;
	const wide = (tall: number, text: string, font: TLetteringFont) =>
		lettersOf(text, font).width * tall;

	/** Which end of the right margin is left for what else there is. */
	let isLowRight = true;
	switch (composition) {
		case "corner": {
			const isLow = random() < 0.7;
			isLowRight = isLow;
			const tall = middling;
			const y = isLow ? bottom - tall - small * 4.6 : top + base * 1.15;
			icon(left, y - base * 1.15, base * 0.9);
			heading(word, left, y, tall, "grotesk");
			lines([lineOf(), lineOf()], left, y + tall + small * 1.7);
			lines([number], right, isLow ? top : bottom - small, true);
			break;
		}
		case "band": {
			const isSide = !isPortrait && random() < 0.3;
			const deep = short * (0.16 + random() * 0.2);
			const place = isSide
				? { x: box.minX, y: box.minY, width: deep, height }
				: { x: box.minX, y: box.maxY - deep, width, height: deep };
			lay(place);
			const inner = inset(place, edge * 0.55);
			const text = random() < 0.6 ? word : number;
			if (isSide) {
				if (hasText) {
					const tall = tallToFit(text, "poster", inner.height, inner.width);
					write(
						penAt(inner.x, inner.y),
						text,
						inner.x,
						inner.y + inner.height - wide(tall, text, "poster"),
						{
							font: "poster",
							tall,
							isUpright: true,
						},
					);
				}
				icon(right - base * 0.7, top, base * 0.7);
			} else {
				const tall = tallToFit(text, "poster", inner.width * 0.7, inner.height);
				const long = heading(text, inner.x, inner.y, tall, "poster");
				lines([lineOf(), number], inner.x + long + base * 0.25, inner.y + small * 0.2);
				icon(right - base * 0.7, top, base * 0.7);
			}
			break;
		}
		case "crop": {
			// Something far too large, run off the edge.
			const isIcon = hasIcons && (!hasText || random() < 0.55);
			const side = short * (1.15 + random() * 0.55);
			if (isIcon) {
				icon(box.maxX - side * 0.72, box.minY + height / 2 - side * (0.38 + random() * 0.24), side);
			} else {
				const text = plainOf(() => digitsOf(random, 2));
				const long = wide(side * 0.92, text, "poster");
				heading(text, box.maxX - long * 0.86, box.maxY - side * 0.8, side * 0.92, "poster");
			}
			lines([lineOf(), number], left, top);
			break;
		}
		case "split": {
			const share = pick(random, [1 / 3, 0.382, 0.5, 0.618]);
			const place = isPortrait
				? { x: box.minX, y: box.minY + height * (1 - share), width, height: height * share }
				: { x: box.minX + width * (1 - share), y: box.minY, width: width * share, height };
			lay(place);
			const side = Math.min(place.width, place.height) * 0.42;
			icon(place.x + (place.width - side) / 2, place.y + (place.height - side) / 2, side);
			const y = isPortrait ? top : bottom - middling - small * 2.7;
			heading(word, left, y, middling, "grotesk");
			lines([number], left, y + middling + small * 1.7);
			break;
		}
		case "row": {
			const count = 3 + Math.floor(random() * 4);
			const side = base * 0.55;
			for (let i = 0; i < count; i++) {
				icon(left + i * side * 1.5, bottom - side, side);
			}
			heading(word, left, top, middling, "grotesk");
			lines([lineOf(), number], left, top + middling + small * 1.7);
			break;
		}
		case "block": {
			// One plate on the sixths of the sheet.
			const [across, down] = [width / 6, height / 6];
			const place = {
				x: box.minX + across * (1 + Math.floor(random() * 2.99)),
				y: box.minY + down * (1 + Math.floor(random() * 2)),
				width: across * (isPortrait ? 3 : 2),
				height: down * (isPortrait ? 2 : 3),
			};
			place.x = Math.min(place.x, box.maxX - place.width - across * 0.5);
			lay(place, random);
			const inner = inset(place, base * 0.22);
			const tall = tallToFit(word, "grotesk", inner.width, middling);
			heading(word, inner.x, inner.y, tall, "grotesk");
			lines([number], inner.x, inner.y + inner.height - small);
			const side = Math.min(inner.width, inner.height) * 0.42;
			icon(inner.x + inner.width - side, inner.y + inner.height - side, side);
			lines([lineOf()], place.x, place.y + place.height + small * 1.6);
			break;
		}
		case "middle": {
			const side = short * (0.16 + random() * 0.16);
			const [x, y] = [box.minX + width / 2, box.minY + height / 2];
			icon(x - side / 2, y - side / 2, side);
			const text = `${word} ${number}`;
			const long = lettersOf(text, "mono", 0.08).width * small;
			lines([text], x - long / 2, hasIcons ? bottom - small : y - small / 2);
			break;
		}
		default: {
			// One bar right across, and something small standing on it.
			const deep = base * (0.12 + random() * 0.3);
			const y = box.minY + height * pick(random, [0.382, 0.618, 2 / 3]);
			const isHatched = random() < 0.5;
			if (isHatched) {
				hasField = true;
				sheet.fill(
					2,
					field === ground ? main : field,
					hatchLoops({ x: box.minX, y, width, height: deep }, deep * 1.2, 0.5, flow, base),
				);
			} else {
				lay({ x: box.minX, y, width, height: deep });
			}
			const side = base * 0.75;
			icon(left, y - side - base * 0.2, side);
			lines([`${word} ${number}`, lineOf()], left, y + deep + small * 1.7);
			break;
		}
	}
	// The one touch of another colour, and what else there's to be: little by little, at the edges.
	const { accents } = inksOn(ground, colors);
	const touch = accents.find((color) => !hasField || color !== field) ?? main;
	// The touch is always there, and goes up the margin and back with Flow.
	const away = ((1 - Math.cos(TAU * flow)) / 2) * height * 0.36;
	const extras: ((x: number, y: number) => void)[] = [
		(x, y) => {
			const side = base * 0.16;
			sheet.fill(2, touch, [boxLoop(x - side, y - side + (isLowRight ? -away : away), side, side)]);
		},
		(x, y) =>
			sheet.fill(
				2,
				penAt(x - 1, y - 1).ink,
				hatchLoops(
					{ x: x - base * 0.9, y: y - base * 0.16, width: base * 0.6, height: base * 0.16 },
					base * 0.07,
					0.5,
					flow,
					base * 0.5,
				),
			),
		(x, y) =>
			barcode(penAt(x - 1, y - 1), {
				x: x - base * 2.6,
				y: y - base * 0.4,
				width: base * 1.5,
				height: base * 0.4,
			}),
		(x, y) =>
			ruler(penAt(x - 1, y - 1), {
				x: x - base * 6,
				y: y - base * 0.35,
				width: base * 3,
				height: base * 0.35,
			}),
	];
	const count = 1 + Math.round(nuIndustrial.fullness * 1.4 * (extras.length - 1));
	// Against the right margin, or the left where something large runs off the right.
	const isLeft = composition === "crop";
	// The longest is left out where it would run into something else down there.
	const isTight = ["crop", "middle", "split"].includes(composition);
	const drawn = extras.slice(0, isTight ? Math.min(count, 3) : count);
	const from = isLeft ? left + base * [0.16, 0.9, 2.6][drawn.length - 1] : right;
	for (const extra of drawn) {
		extra(from, isLowRight ? bottom : top + base * 0.4);
	}
};

/** Tapes across the box, each printed over and over, that run past as the loop goes. */
const layTapes = (
	options: TPatternOptions,
	{ columns, rows, rectOf, cell }: TGrid,
	penOn: (random: () => number, ground: string, level: TLevel) => IPen,
	lay: (place: IRect, color: string, random: () => number, level?: TLevel) => void,
	thrown: () => number,
) => {
	const { box, colors, nuIndustrial, stray } = options;
	const [ground, ...rest] = colors;
	const { width, height } = rectOf({ column: 0, row: 0, wide: 1, tall: 1 });
	const LONGEST = 6;
	const marks = marksOf(options);
	for (let row = 0; row < rows; ) {
		const throwOf = Math.floor(thrown() * 1e9);
		const random = seededRandom(throwOf);
		const tall = Math.min(random() < stray ? pick(random, [2, 2, 3]) : 1, rows - row);
		// Once round is as long as the box and the longest print, so none is seen twice.
		const round = columns + LONGEST;
		const way = row % 2 === 0 ? 1 : -1;
		const isPlain = random() >= nuIndustrial.accentShare * 1.4 || rest.length === 0;
		const tape = isPlain ? ground : rest[Math.floor(random() * rest.length)];
		// On whole px, so no hairline of the ground shows between one tape and the next.
		const [top, bottom] = [Math.round(row * height), Math.round((row + tall) * height)];
		const [y, deep] = [box.minY + top, bottom - top];
		if (tape !== ground) {
			lay({ x: box.minX, y, width: width * columns, height: deep }, tape, () => 1, 0);
		}
		for (let at = 0; at < round; ) {
			const own = seededRandom(throwOf + at * 131 + 7);
			const wide = Math.min(pick(own, tall > 1 ? [2, 3, 4, 6] : [1, 1, 2, 3, 4]), round - at);
			const [isPlate, dealt, isThere] = [own(), own(), own()];
			const pen = penOn(own, tape, 2);
			const moved = (((at + pen.flow * way * round) % round) + round) % round;
			const start = moved > columns ? moved - round : moved;
			const place = {
				x: box.minX + start * width,
				y,
				width: wide * width,
				height: deep,
			};
			at += wide;
			const others = colors.filter((color) => color !== tape);
			const isOnPlate = isPlate < nuIndustrial.accentShare && others.length > 0;
			const on = isOnPlate ? others[Math.floor(dealt * others.length)] : tape;
			if (isOnPlate) {
				lay(place, on, own);
			}
			if (isThere < 0.35 + nuIndustrial.fullness * 0.65) {
				drawMark(isOnPlate ? penOn(own, on, 2) : pen, inset(place, cell / 8), marks);
			}
		}
		row += tall;
	}
};

/** The sheet in one set of colors: its shapes, in a group. */
const sheetIn = (options: TPatternOptions): IPatternMade => {
	const { box, colors, nuIndustrial, seed, stray, variant, cellGap } = options;
	const group = makeGroup("Nu Industrial");
	const sheet = makeSheet();
	const grid = gridOf(options);
	// Kept apart from the rest, so a large mark that moves hides what it comes to lie over and
	// moves nothing else.
	const underHeroes = gridOf(options);
	const { columns, rows, cell, rectOf } = grid;
	const unit = cell / 8;
	const flow = ((options.flowShift % 1) + 1) % 1;
	const [ground, ...rest] = colors;
	const penOn = (random: () => number, on: string, level: TLevel): IPen => {
		const { ink, accents } = inksOn(on, colors);
		return {
			sheet,
			random,
			unit,
			level,
			ground: on,
			ink,
			accent: dealtOf(colors, random(), (color) => accents.includes(color)) ?? ink,
			flow,
			nuIndustrial,
		};
	};
	/** A cell's own numbers, so a change to one leaves the others as they were. */
	const randomAt = (column: number, row: number) =>
		seededRandom(seed * 40503 + row * 1013 + column * 7 + 11);
	const plates: { rect: IRect; color: string }[] = [];
	/** The colour of the plate on top at a place, or the sheet's own. */
	const groundAt = (x: number, y: number) => {
		for (let i = plates.length - 1; i >= 0; i--) {
			const { rect, color } = plates[i];
			if (x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height) {
				return color;
			}
		}
		return ground;
	};
	const outlines: ILoop[] = [];
	const lay = (place: IRect, color: string, random: () => number, level: TLevel = 0.5) => {
		plates.push({ rect: place, color });
		const cuts = [random() < 0.3, random() < 0.6, random() < 0.3, random() < 0.6];
		// A field or a tape runs on past the edge, so only what lies on them has corners to take off.
		const plate =
			level === 0
				? boxLoop(place.x, place.y, place.width, place.height)
				: plateLoop(place, nuIndustrial, cell, cuts);
		sheet.fill(level, color, [plate]);
		outlines.push(plate);
	};
	const thrown = seededRandom(seed * 2654435 + 5);
	/** The size of a plate: larger ones oftener as the layout strays from even. */
	const extentOf = (random: () => number): [number, number] => {
		if (random() > stray * 1.1) {
			return [1, 1];
		}
		return pick(random, [
			[2, 1],
			[2, 1],
			[1, 2],
			[2, 2],
			[2, 2],
			[3, 1],
			[3, 2],
			[1, 3],
			[4, 1],
			[3, 3],
			[4, 2],
		] as [number, number][]);
	};
	const gap = cell * cellGap;
	const marks = marksOf(options);

	if (variant === "sheet") {
		// A field or two of another colour, whole columns or rows of it at an edge.
		const fields = [
			thrown() < nuIndustrial.accentShare * 1.6,
			thrown() < nuIndustrial.accentShare * 0.8,
		];
		fields.forEach((isThere, i) => {
			const [share, side, dealt] = [thrown(), Math.floor(thrown() * 4), thrown()];
			if (!isThere || rest.length === 0) {
				return;
			}
			const isAcross = side % 2 === (i === 0 ? 0 : 1);
			const deep = Math.max(Math.round((isAcross ? rows : columns) * (0.12 + share * 0.26)), 1);
			const at = side < 2 ? 0 : (isAcross ? rows : columns) - deep;
			const field = rectOf(
				isAcross
					? { column: 0, row: at, wide: columns, tall: deep }
					: { column: at, row: 0, wide: deep, tall: rows },
			);
			// Under a large mark, only a colour that leaves one to draw it in on every ground.
			const under = nuIndustrial.heroes
				.filter(({ subject }) => subject !== "none")
				.map((hero) => roomOfHero(hero, box))
				.filter((room) => doOverlap(room, field))
				.map((room) => groundsOf(room, groundAt));
			const color = dealtOf(rest, dealt, (one) =>
				under.every((grounds) => inkAcross([...grounds, one], colors).worst > 1.8),
			);
			if (color) {
				lay(field, color, () => 1, 0);
			}
		});
		drawGrids(options, grid, sheet, groundAt, colors, 0.25);
		drawHeroes(options, underHeroes, penOn, groundAt);
	}
	if (variant === "poster") {
		layPoster(options, sheet, flow, lay, groundAt);
	}
	if (variant === "tape") {
		layTapes(options, grid, penOn, lay, thrown);
	}

	// How many of a sheet's places are filled: more where they're larger and so fewer.
	const filled = 1 - (1 - nuIndustrial.fullness * 0.7) ** (1 + Math.min(stray * 1.1, 1) * 1.2);
	const isGridded = variant !== "tape" && variant !== "poster";
	for (let row = 0; row < rows && isGridded; row++) {
		for (let column = 0; column < columns; column++) {
			const random = randomAt(column, row);
			const [wide, tall] = variant === "icons" ? [1, 1] : extentOf(random);
			const [isThere, isPlate, dealt, isPrinted] = [random(), random(), random(), random()];
			// The largest it can be here of what it wants.
			const place = [
				{ column, row, wide, tall },
				{ column, row, wide, tall: 1 },
				{ column, row, wide: 1, tall: 1 },
			].find((one) => grid.isFree(one) && groundsOf(rectOf(one), groundAt).length === 1);
			if (!place) {
				continue;
			}
			if (variant === "sheet") {
				// Its room is taken whether or not anything's in it, so filling the sheet up only
				// ever adds to it.
				grid.take(place);
				if (isThere >= filled || !underHeroes.isFree(place)) {
					continue;
				}
				const whole = rectOf(place);
				let on = groundAt(whole.x + 1, whole.y + 1);
				let room = inset(whole, unit * 0.8);
				if (isPlate < nuIndustrial.accentShare * 0.6 && rest.length > 0) {
					const others = colors.filter((color) => color !== on);
					on = others[Math.floor(dealt * others.length)] ?? on;
					lay(whole, on, random);
					room = inset(whole, unit);
				}
				drawMark(penOn(random, on, 2), room, marks);
				continue;
			}
			grid.take(place);
			const whole = inset(rectOf(place), gap / 2);
			const color =
				isPlate < nuIndustrial.accentShare && rest.length > 0
					? rest[Math.floor(dealt * rest.length)]
					: ground;
			if (color !== ground || gap > 0 || options.hasLines) {
				lay(whole, color, random);
			}
			const pen = penOn(random, color, 2);
			let room = inset(whole, unit * (variant === "icons" ? 1.4 : 1));
			if (variant === "icons") {
				iconMark(pen, room);
				continue;
			}
			if (isThere >= 0.35 + nuIndustrial.fullness * 0.65) {
				continue;
			}
			if (isPrinted < nuIndustrial.finePrint) {
				printSmall(pen, room);
				room = { ...room, y: room.y + unit * 1.1, height: room.height - unit * 1.1 };
			}
			drawMark(pen, room, marks);
		}
	}
	if (variant === "panels" || variant === "icons") {
		drawGrids(options, grid, sheet, groundAt, colors, 1);
	}
	const backdrop = backdropOf(options, group.id);
	/** What's on the sheet, in a group, with a line round each plate when that's asked for. */
	const drawnIn = (groupId: string) => {
		const shapes = sheet.shapes(groupId, middleOf(box));
		if (!options.hasLines || outlines.length === 0) {
			return shapes;
		}
		const { ink } = inksOn(ground, colors);
		const traced = makeSheet();
		traced.fill(1, ink, outlines);
		const lines = traced.shapes(groupId, middleOf(box)).map((shape) => ({
			...shape,
			name: "Plate lines",
			fill: null,
			stroke: patternStrokeOf(options, { kind: "solid", color: options.lineColor ?? ink }),
		}));
		// Over the plates and under what's printed on them.
		const at = shapes.map(({ name }) => name).lastIndexOf("Plates") + 1;
		return [...shapes.slice(0, at), ...lines, ...shapes.slice(at)];
	};
	// Only these reach past the box: a mark drawn large, and tapes, which run in from outside it.
	const reachesOut =
		variant === "tape" ||
		variant === "poster" ||
		(variant === "sheet" && nuIndustrial.heroes.some(({ subject }) => subject !== "none"));
	if (!reachesOut) {
		return { shapes: [backdrop, ...drawnIn(group.id)], groups: [group] };
	}
	const inside = makeGroup("Inside", { parentId: group.id, isClipped: true });
	const edge = {
		...backdropOf(options, inside.id),
		id: `${inside.id}-edge`,
		name: "Edge",
		fill: null,
	};
	return {
		shapes: [backdrop, edge, ...drawnIn(inside.id)],
		groups: [group, inside],
	};
};

/**
 * How far `colorOffset` has the colors: how many places on they are, and how much of the box the
 * next place on has been wiped across, from 0 to 1. Each is held a while before the next comes.
 */
const wipeOf = ({ colors, colorOffset }: TPatternOptions) => {
	if (colors.length < 2) {
		return { turned: 0, share: 0 };
	}
	const steps = (((colorOffset % 1) + 1) % 1) * colors.length;
	const turned = Math.floor(steps);
	const share = clamp((steps - turned - 0.2) / 0.6, 0, 1);
	// All the way across, there's nothing left of the one before to draw.
	return share > 0.999
		? { turned: turned + 1, share: 0 }
		: { turned, share: share * share * (3 - 2 * share) };
};

/**
 * The colors turn by a wipe, never by blending: this kind is flat colors that must be read on
 * each other, and halfway between two of them everything is one gray. So each place on, the ground
 * too, is the whole sheet drawn in those colors, its inks picked for them, and the next one is
 * drawn over it as far across as it has come.
 */
export const nuIndustrialIn = (options: TPatternOptions): IPatternMade => {
	const { box, colors } = options;
	const { turned, share } = wipeOf(options);
	const sheetTurned = (by: number) => {
		const first = by % colors.length;
		return sheetIn({ ...options, colors: [...colors.slice(first), ...colors.slice(0, first)] });
	};
	const under = sheetTurned(turned);
	const [group] = under.groups;
	if (share === 0) {
		return under;
	}
	const over = sheetTurned(turned + 1);
	const [top, ...inner] = over.groups;
	const wiped = makeGroup("Next colors", { parentId: group.id, isClipped: true });
	const isTall = box.maxY - box.minY > box.maxX - box.minX;
	const reached = isTall
		? { ...box, maxY: lerp(box.minY, box.maxY, share) }
		: { ...box, maxX: lerp(box.minX, box.maxX, share) };
	const edge = {
		...backdropOf({ ...options, box: reached }, wiped.id),
		id: `${wiped.id}-edge`,
		name: "Edge",
		fill: null,
	};
	return {
		shapes: [
			...under.shapes,
			edge,
			...over.shapes.map((shape) =>
				shape.groupId === top.id ? { ...shape, groupId: wiped.id } : shape,
			),
		],
		groups: [
			...under.groups,
			wiped,
			...inner.map((one) => (one.parentId === top.id ? { ...one, parentId: wiped.id } : one)),
		],
	};
};
