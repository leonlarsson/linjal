import { clamp, lerp, seededRandom, TAU, type TVec } from "#/lib/math";

import { type TPattern } from "../patternSchema";

import { codeOf, digitsOf, pick, WORDS } from "./codes";
import {
	bandLoop,
	boxLoop,
	cellLoops,
	circleLoop,
	cutBoxLoop,
	type ILoop,
	iconOf,
	inverted,
	loopOf,
	placed,
	ringLoops,
} from "./icons";
import { hatchLoops, tallToFit, write } from "./lettering";
import { type IRect, type TLevel, type TSheet } from "./sheet";

type TSort = "icon" | "code" | "gauge" | "texture" | "lettering";

export interface IPen {
	sheet: TSheet;
	random: () => number;
	unit: number;
	level: TLevel;
	ground: string;
	ink: string;
	accent: string;
	/** How far round the loop its motion is, from 0 to under 1; at 0 it's still. */
	flow: number;
	nuIndustrial: TPattern["nuIndustrial"];
}

type TMark = (pen: IPen, rect: IRect) => void;

const squareIn = ({ x, y, width, height }: IRect, share = 1) => {
	const side = Math.min(width, height) * share;

	return { x: x + width / 2, y: y + height / 2, half: side / 2 };
};

export const iconMark: TMark = (pen, rect) => {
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

export const barcode: TMark = (pen, rect) => {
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
		const at = (1 - Math.abs(((flow + start) % 1) * 2 - 1)) * (long - thin * 2);
		sheet.fill((level + 1) as TLevel, accent, [
			isTall
				? boxLoop(rect.x - unit * 0.4, rect.y + at, tall + unit * 0.8, thin * 2)
				: boxLoop(rect.x + at, rect.y - unit * 0.4, thin * 2, tall + unit * 0.8),
		]);
	}
};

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

export const ruler: TMark = (pen, rect) => {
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

const shareOf = (nuIndustrial: TPattern["nuIndustrial"], sort: TSort) =>
	({
		icon: nuIndustrial.iconShare,
		code: nuIndustrial.codeShare,
		gauge: nuIndustrial.gaugeShare,
		texture: nuIndustrial.textureShare,
		lettering: nuIndustrial.letteringShare,
	})[sort];

/**
 * Marks in the order they'd be dealt: each draws a time to wait, shorter the larger its sort's share.
 * So a share turned up only ever brings its own sort forward and the rest keep their order.
 */
const inTurn = (random: () => number, nuIndustrial: TPattern["nuIndustrial"], marks: IMarkKind[]) =>
	marks
		.map((one) => {
			const wait = -Math.log(1 - random());
			const share = shareOf(nuIndustrial, one.sort) * (one.sort === "icon" ? 3 : 1);

			return { one, wait: share > 0 ? wait / share : Number.POSITIVE_INFINITY };
		})
		.filter(({ wait }) => Number.isFinite(wait))
		.sort((a, b) => a.wait - b.wait)
		.map(({ one }) => one);

export const marksOf = ({ seed, nuIndustrial }: TPattern) => {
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

export const drawMark = (pen: IPen, rect: IRect, marks: IMarkKind[]) => {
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
