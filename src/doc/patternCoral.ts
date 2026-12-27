import { mixColors } from "#/lib/color";
import { clamp, type IBounds, lerp, mod, seededRandom, TAU, type TVec } from "#/lib/math";

import { isInsidePolygons } from "./bezier";
import { makeEdge, makeGroup, makePoint, newShape, rectShape } from "./makers";
import {
	coralLife,
	type ICoralLife,
	type ICoralLoop,
	type ICoralStage,
	type ICoralStone,
	spacedOut,
	turnOf,
} from "./patternCoralGrowth";
import { wordOf } from "./patternFigures";
import { ownLinePaint, patternStrokeOf } from "./patternMarks";
import {
	backdropOf,
	type IPatternMade,
	madeFromCorner,
	markColorsOf,
	middleOf,
	NO_STROKE,
	noiseField,
	numberedIds,
	rampOf,
	smoothLineParts,
	type TPatternOptions,
} from "./patternParts";
import {
	CORAL_STYLES,
	CORAL_WORDS,
	CoralPieceSchema,
	type TCoral,
	type TCoralPiece,
	type TCoralStyle,
	type TPaint,
	type TShape,
} from "./schema";
import { surfaceKeyOf } from "./topology";

type TStart = Exclude<TCoral["startsFrom"], "auto">;
type TGrows = Exclude<TCoral["growsAt"], "auto">;

/** What a style is. Settings of the same name go on from there. */
interface ICoralLook {
	label: string;
	start: TStart | "word" | "frame";
	/** One in the middle, strewn, or one above the other from side to side. */
	layout: "middle" | "strewn" | "rows" | "floor";
	/** How large it starts, as a share of the picture's shorter side. */
	size: number;
	reach?: number;
	grows?: TGrows;
	coloring?: Exclude<TCoral["coloring"], "auto">;
	symmetry?: number;
	layers?: number;
	bristles?: number;
	fatness?: number;
	inset?: number;
	isBeads?: boolean;
	/** How much wider its folds are than the setting says. */
	fold?: number;
}

export const CORALS: Record<TCoralStyle, ICoralLook> = {
	coral: {
		label: "Coral",
		inset: -0.13,
		start: "circle",
		layout: "middle",
		size: 0.2,
		reach: 0.85,
		coloring: "outward",
	},
	brain: {
		label: "Brain coral",
		start: "circle",
		layout: "middle",
		size: 0.5,
		reach: 2.6,
		inset: -0.12,
	},
	colony: {
		label: "Colony",
		start: "circle",
		layout: "strewn",
		size: 0.08,
		reach: 1.05,
		inset: -0.13,
		coloring: "each",
	},
	snowflake: {
		label: "Snowflake",
		inset: -0.13,
		start: "star",
		layout: "middle",
		size: 0.3,
		reach: 0.62,
		symmetry: 6,
		grows: "tips",
		coloring: "outward",
		fold: 1.7,
	},
	polyps: {
		label: "Polyps",
		inset: -0.13,
		start: "circle",
		layout: "middle",
		size: 0.2,
		bristles: 0.7,
		reach: 0.75,
		coloring: "outward",
		fold: 1.8,
	},
	ages: {
		label: "Ages",
		inset: -0.13,
		start: "circle",
		layout: "middle",
		size: 0.2,
		reach: 1,
		layers: 5,
		fold: 1.3,
	},
	ring: { label: "Ring", start: "ring", layout: "middle", size: 0.62, reach: 0.6 },
	heart: { label: "Heart", start: "heart", layout: "middle", size: 0.62, reach: 0.45 },
	word: { label: "Word", start: "word", layout: "middle", size: 0.8, reach: 0.34 },
	reef: {
		label: "Reef",
		inset: -0.05,
		start: "bar",
		layout: "floor",
		size: 1,
		reach: 1.5,
		grows: "along",
		coloring: "each",
	},
	ripples: {
		label: "Ripples",
		start: "bar",
		layout: "rows",
		size: 1,
		reach: 1.05,
		inset: -0.13,
		coloring: "each",
	},
	frame: { label: "Frame", start: "frame", layout: "middle", size: 0.8, reach: 0.75, inset: 0 },
	beads: {
		label: "Beads",
		start: "circle",
		layout: "strewn",
		size: 0.09,
		reach: 0.95,
		inset: -0.13,
		coloring: "each",
		isBeads: true,
	},
	small: { label: "A small one", start: "circle", layout: "middle", size: 0.1, reach: 0.1 },
};

export const styleOfCoral = (variant: string) =>
	CORALS[CORAL_STYLES.find((one) => one === variant) ?? "coral"];

export const CORAL_NAMES = CORAL_STYLES.map((value) => ({
	value,
	label: CORALS[value].label,
	...(CORALS[value].layout === "middle" && {
		leavesOut: { count: "This style is one coral. Add more under Pieces." },
	}),
}));

/** The most points a coral has: past that its folds are made wider. */
const MOST_POINTS = 8000;

/** How far lines keep apart, next to a fold's width. */
const APART = 1.35;

/** Outlines from -0.5 to 0.5 each way, going round. */
const outlineOf = (kind: TStart, arms = 5): TVec[][] => {
	const round = (count: number, at: (share: number, i: number) => TVec): TVec[] =>
		Array.from({ length: count }, (_, i) => at(i / count, i));
	const circle = (radius: number) =>
		round(96, (share) => {
			const [cos, sin] = turnOf(share);
			return [cos * radius, sin * radius];
		});
	switch (kind) {
		case "ring":
			return [circle(0.5), circle(0.36)];
		case "square":
			return [
				[
					[-0.45, -0.45],
					[0.45, -0.45],
					[0.45, 0.45],
					[-0.45, 0.45],
				],
			];
		case "triangle":
			return [
				[
					[0, -0.52],
					[0.5, 0.36],
					[-0.5, 0.36],
				],
			];
		case "star":
			return [
				round(arms * 2, (share, i) => {
					const [cos, sin] = turnOf(share - 0.25);
					const far = i % 2 === 0 ? 0.55 : 0.24;
					return [cos * far, sin * far];
				}),
			];
		case "heart":
			return [
				round(80, (share) => {
					const [cos, sin] = turnOf(share);
					const [, twice] = [0, 2 * cos * cos - 1];
					const thrice = 4 * cos * cos * cos - 3 * cos;
					const four = 2 * twice * twice - 1;
					return [
						(16 * sin * sin * sin) / 33,
						-(13 * cos - 5 * twice - 2 * thrice - four) / 33 - 0.07,
					];
				}),
			];
		case "bar":
			return [
				[
					[-0.5, -0.09],
					[0.5, -0.09],
					[0.5, 0.09],
					[-0.5, 0.09],
				],
			];
		default:
			return [circle(0.5)];
	}
};

export const wordOfCoral = ({ seed, coral }: Pick<TPatternOptions, "seed" | "coral">) =>
	coral.word === "auto" ? CORAL_WORDS[mod(seed, CORAL_WORDS.length)] : coral.word;

/** A color for each coral, by its place among them: those of one color as far apart as can be. */
const colorsApart = (middles: TVec[], count: number): number[] => {
	const picked: number[] = [];
	middles.forEach(([x, y], i) => {
		const nearest = Array.from({ length: count }, (_, color) =>
			middles
				.slice(0, i)
				.reduce(
					(least, [ox, oy], j) =>
						picked[j] === color ? Math.min(least, (x - ox) ** 2 + (y - oy) ** 2) : least,
					1e12 - color,
				),
		);
		picked.push(nearest.indexOf(Math.max(...nearest)));
	});
	return picked;
};

interface ICoralBed {
	life: ICoralLife;
	loops: ICoralLoop[];
	apart: number;
	unit: number;
	middle: TVec;
	/** Where each coral started. */
	middles: TVec[];
	isPastSides: boolean;
	/** Whether what grows is an opening in a color that covers the picture. */
	isOpening: boolean;
}

/** Whether a start is the same all the way round, so that what grows from it can be too. */
export const canRepeat = (start: string) =>
	start === "circle" || start === "ring" || start === "star";

const reachOf = (reach: number, style: ICoralLook) => clamp(reach * (style.reach ?? 1), 0.01, 1.25);

/** How near points may lie before a coral that reaches this far would have too many of them. */
const finestApart = ({ minX, minY, maxX, maxY }: IBounds, reach: number) =>
	Math.sqrt(((maxX - minX) * (maxY - minY) * 0.82 * reach) / (MOST_POINTS * 0.137));

/** The narrowest its folds get in a box: below this size it draws the same. */
export const finestCoral = ({ box, coral: own, variant }: TPatternOptions) => {
	const style = styleOfCoral(variant);
	return finestApart(box, reachOf(own.reach, style)) / APART / (style.fold ?? 1);
};

/** What starts to grow, and how it will. */
const bedOf = (options: TPatternOptions): ICoralBed => {
	const { box, coral: own, seed } = options;
	const style = styleOfCoral(options.variant);
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const unit = Math.min(width, height);
	const middle = middleOf(box);
	const inset = Math.min(own.inset, own.inset < 0 ? own.inset : 0.45) + (style.inset ?? 0);
	const walls: IBounds = {
		minX: box.minX + inset * unit,
		minY: box.minY + inset * unit,
		maxX: box.maxX - inset * unit,
		maxY: box.maxY - inset * unit,
	};
	const [wide, tall] = [walls.maxX - walls.minX, walls.maxY - walls.minY];
	// What each point has to itself once everything has settled, as measured.
	const reach = reachOf(own.reach, style);
	const least = finestApart(box, reach);
	const apart = Math.max(options.size * APART * (style.fold ?? 1), 1, least);
	const spacing = apart * 0.4;
	const turned = turnOf(options.angle / 360);

	const loops: ICoralLoop[] = [];
	const middles: TVec[] = [];
	const stones: ICoralStone[] = [];
	const taken: { at: TVec; radius: number }[] = [];
	const symmetry = own.symmetry > 1 ? own.symmetry : (style.symmetry ?? 1);
	const addOutlines = (outlines: TVec[][], at: TVec, isHole: (i: number) => boolean) => {
		const owner = middles.length;
		middles.push(at);
		outlines.forEach((outline, i) => {
			loops.push({ spots: spacedOut(outline, spacing, symmetry), owner, isHole: isHole(i) });
		});
	};
	const add = (kind: TStart, at: TVec, size: number, turn: TVec, isKept = false) => {
		const radius = (size / 2) * (kind === "square" || kind === "star" ? 1.2 : 1);
		const isClear = taken.every(
			(other) =>
				(at[0] - other.at[0]) ** 2 + (at[1] - other.at[1]) ** 2 >
				(radius + other.radius + apart) ** 2,
		);
		if (!isClear && !isKept) {
			return false;
		}
		taken.push({ at, radius });
		addOutlines(
			outlineOf(kind, symmetry > 2 ? symmetry : 5).map((outline) =>
				outline.map(
					([x, y]): TVec => [
						at[0] + (x * turn[0] - y * turn[1]) * size,
						at[1] + (x * turn[1] + y * turn[0]) * size,
					],
				),
			),
			at,
			(i) => i === 1,
		);
		return true;
	};

	// What's put there by hand comes first, so the style's own keep clear of it.
	for (const { kind, x, y, size, turn } of own.pieces) {
		const at: TVec = [box.minX + x * width, box.minY + y * height];
		if (kind === "stone") {
			stones.push({ at, radius: (size * unit) / 2 });
			taken.push({ at, radius: (size * unit) / 2 });
		} else {
			add(kind, at, Math.max(size * unit, apart * 1.2), turnOf(turn / 360), true);
		}
	}
	const start: ICoralLook["start"] =
		own.startsFrom === "auto" || style.start === "word" || style.start === "frame"
			? style.start
			: own.startsFrom;
	const large = Math.max(style.size * own.startSize * unit, apart * 1.2);
	const random = seededRandom(seed * 61 + 5);
	if (start === "word") {
		const word = wordOfCoral(options);
		const set = wordOf(word, "wide", 1.12);
		// As large as fits, whichever way it's turned.
		const [cos, sin] = turned.map(Math.abs);
		const scale =
			Math.min(
				wide / (set.width * cos + 1.6 * sin),
				tall / (set.width * sin + 1.6 * cos),
				tall * 0.6,
			) *
			0.86 *
			own.startSize;
		for (const outlines of set.letters) {
			const holes = set.holesIn(outlines);
			const placed = outlines.map((outline) =>
				outline.map(([x, y]): TVec => {
					const [dx, dy] = [(x - set.width / 2) * scale, (y + 0.5) * scale];
					return [
						middle[0] + dx * turned[0] - dy * turned[1],
						middle[1] + dx * turned[1] + dy * turned[0],
					];
				}),
			);
			const first = placed[0]?.[0] ?? middle;
			addOutlines(placed, first, (i) => holes.has(i));
		}
	} else if (start === "frame") {
		// Only the opening grows: what's round it is the picture's own edge.
		const [w, h] = [wide, tall].map(
			(long) => (long / 2) * clamp(style.size * own.startSize, 0.1, 0.96),
		);
		const corners: TVec[] = [
			[middle[0] - w, middle[1] - h],
			[middle[0] + w, middle[1] - h],
			[middle[0] + w, middle[1] + h],
			[middle[0] - w, middle[1] + h],
		];
		addOutlines([corners], middle, () => true);
	} else if (style.layout === "middle") {
		add(start, middle, large, turned, true);
	} else if (style.layout === "strewn") {
		// Each as far from the others as the best of a few throws gets it.
		const room = Math.sqrt((wide * tall * Math.min(reach, 1)) / options.count / Math.PI) * 0.7;
		const by = Math.min(room, wide * 0.3, tall * 0.3);
		for (let i = 0; i < options.count; i++) {
			const size = large * lerp(0.6, 1.5, random() ** 2);
			const turn = turnOf(options.angle / 360 + random());
			let best: TVec = middle;
			let most = -1;
			for (let k = 0; k < 12; k++) {
				const at: TVec = [
					lerp(walls.minX + by, walls.maxX - by, random()),
					lerp(walls.minY + by, walls.maxY - by, random()),
				];
				const far = taken.reduce(
					(least, other) =>
						Math.min(
							least,
							Math.sqrt((at[0] - other.at[0]) ** 2 + (at[1] - other.at[1]) ** 2) - other.radius,
						),
					unit * 9,
				);
				if (far > most) {
					[best, most] = [at, far];
				}
			}
			add(start, best, size, start === "circle" ? turned : turn);
		}
	} else if (style.layout === "floor") {
		// Low ones side by side on the ground, which rise.
		const each = wide / options.count;
		for (let i = 0; i < options.count; i++) {
			const [w, h] = [
				Math.max(each * lerp(0.35, 0.7, random()), apart * 1.5) * Math.min(own.startSize, 1.6),
				Math.max(tall * 0.07 * own.startSize, apart * 0.8),
			];
			const x = walls.minX + each * (i + 0.5 + (random() - 0.5) * 0.3);
			const y = walls.maxY - h / 2;
			addOutlines(
				[
					[
						[x - w / 2, y - h / 2],
						[x + w / 2, y - h / 2],
						[x + w / 2, y + h / 2],
						[x - w / 2, y + h / 2],
					],
				],
				[x, y],
				() => false,
			);
		}
	} else {
		// Bars from side to side, one above the other.
		const { count } = options;
		const thick = Math.max(
			Math.min((tall / count) * 0.24, unit * 0.05) * own.startSize,
			apart * 0.8,
		);
		for (let i = 0; i < count; i++) {
			const y = lerp(walls.minY, walls.maxY, (i + 0.5) / count);
			const ends = [walls.minX + apart * 0.3, walls.maxX - apart * 0.3];
			const at: TVec = [middle[0], y];
			const sides = 48;
			const top = Array.from({ length: sides + 1 }, (_, k): TVec => {
				const wave = turnOf((k / sides) * 1.5 + i * 0.37)[1];
				return [lerp(ends[0], ends[1], k / sides), y - thick / 2 + wave * thick * 0.6];
			});
			const under = top.map(([x, up]): TVec => [x, up + thick]).reverse();
			addOutlines([[...top, ...under]], at, () => false);
		}
	}

	// A stone that a coral started round is a hole in it.
	for (const { at, radius } of stones) {
		const around = loops.find((loop) => !loop.isHole && isInsidePolygons([loop.spots], at));
		if (around) {
			const hole = outlineOf("circle")[0].map(
				([x, y]): TVec => [
					at[0] + x * 2 * (radius + apart * 0.45),
					at[1] + y * 2 * (radius + apart * 0.45),
				],
			);
			loops.push({ spots: spacedOut(hole, spacing), owner: around.owner, isHole: true });
		}
	}

	const grows: TGrows = own.growsAt === "auto" ? (style.grows ?? "everywhere") : own.growsAt;
	const patches = noiseField(seed + 5, unit * 0.32, 0.2);
	// Straight up, as the page is turned.
	const [towardsX, towardsY] = [turned[1], -turned[0]];
	const bias = own.growthBias;
	// On the ground, some places are better than others.
	const soil = noiseField(seed + 4, unit * 0.45, 0);
	const placeWeight = (x: number, y: number, bend: number, out: number) => {
		switch (grows) {
			case "tips":
				return clamp(0.2 + bend * 5, 0.05, 3);
			case "outside":
				return clamp(out * out * 3 - 0.6, 0.02, 3);
			case "patches":
				return patches(x, y) > 0.52 ? 2.4 : 0.03;
			case "along":
				return clamp(
					(style.layout === "floor" ? Math.max(soil(x, 0) * 2.6 - 0.7, 0.08) : 1) *
						(0.5 + (((x - middle[0]) * towardsX + (y - middle[1]) * towardsY) / unit + 0.5) * 2.2),
					0.03,
					4,
				);
			default:
				return 1;
		}
	};
	const [flowX, flowY] = [6, 7].map((by) =>
		noiseField(seed + by, unit * 0.5 * own.currentSize, 0.1),
	);
	const isAlone = middles.length === 1 && stones.length === 0 && canRepeat(start);
	const life = coralLife({
		loops,
		stones,
		apart,
		most: Math.round(Math.min(MOST_POINTS * (least / apart) ** 2, MOST_POINTS)),
		walls,
		growthAt: (x, y, bend, out) => lerp(1, placeWeight(x, y, bend, out), bias),
		middles,
		crowding: own.crowding,
		stiffness: own.stiffness,
		boxiness: own.boxiness * 0.9,
		twist: own.twist * 0.8,
		currentAt:
			own.current > 0
				? (x, y) => [
						(flowX(x, y) - 0.5) * own.current * 0.22,
						(flowY(x, y) - 0.5) * own.current * 0.22,
					]
				: null,
		symmetry: isAlone ? symmetry : 1,
		middle: middles[0] ?? middle,
		seed,
	});
	return {
		life,
		loops,
		apart,
		unit,
		middle,
		middles,
		// It swells and sways a little past where it grew, and what's repeated isn't held by the sides.
		isPastSides: inset * unit < apart || symmetry > 1,
		isOpening: start === "frame",
	};
};

/** The last few beds that were grown, with every age they've been asked for. */
const grown: { key: string; bed: ICoralBed }[] = [];
const MOST_KEPT = 3;

const bedFor = (options: TPatternOptions): ICoralBed => {
	const { box, size, count, angle, seed, variant, coral: own } = options;
	const key = JSON.stringify([
		...[box, size, count, angle, seed, variant],
		...[own.reach, own.startsFrom, own.startSize, own.word, own.growsAt, own.growthBias],
		...[own.crowding, own.stiffness, own.boxiness, own.twist, own.current, own.currentSize],
		...[own.symmetry, own.inset, own.pieces],
	]);
	const known = grown.find((one) => one.key === key);
	if (known) {
		return known.bed;
	}
	const bed = bedOf(options);
	grown.unshift({ key, bed });
	grown.length = Math.min(grown.length, MOST_KEPT);
	return bed;
};

const coralDrawn = (options: TPatternOptions): IPatternMade => {
	const { box, colors, coral: own, seed } = options;
	const style = styleOfCoral(options.variant);
	const group = makeGroup("Coral");
	const { life, loops, apart, unit, middle, middles, isPastSides, isOpening } = bedFor(options);
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const marks = markColorsOf(colors);
	const colorOf = colorsApart(middles, marks.length);
	const time = options.flowShift - Math.floor(options.flowShift);
	const fold = apart / APART;
	const [whereTo, howFar] = [8, 9].map((by) => noiseField(seed + by, unit * 0.6, 0.15));
	const isLine = own.drawnAs === "lines";
	const isBeads = own.drawnAs === "dots" || (style.isBeads && own.drawnAs === "filled");
	const fatness = clamp(own.fatness + (style.fatness ?? 0), -1, 1);

	/** Every line at an age, as it's drawn: made fatter or thinner, rippled and swayed. */
	const linesAt = (stage: ICoralStage) =>
		stage.starts.slice(0, -1).map((first, loop) => {
			const count = stage.starts[loop + 1] - first;
			const { owner, isHole } = loops[loop];
			const from = middles[owner];
			const spots: TVec[] = [];
			const normals: TVec[] = [];
			// Which way is out depends on which way it goes round.
			let area = 0;
			for (let k = 0; k < count; k++) {
				const [i, j] = [first + k, first + ((k + 1) % count)];
				area += stage.xs[i] * stage.ys[j] - stage.xs[j] * stage.ys[i];
			}
			const side = (area > 0 ? 1 : -1) * (isHole ? -1 : 1);
			for (let k = 0; k < count; k++) {
				const [x, y] = [stage.xs[first + k], stage.ys[first + k]];
				const [i, j] = [first + ((k + count - 1) % count), first + ((k + 1) % count)];
				const [dx, dy] = [stage.xs[j] - stage.xs[i], stage.ys[j] - stage.ys[i]];
				const long = Math.hypot(dx, dy) || 1;
				const out: TVec = [(dy / long) * side, (-dx / long) * side];
				const run = Math.hypot(x - from[0], y - from[1]) / (own.rippleLength * unit * 0.5);
				const wave = Math.sin((run - time) * TAU) * own.ripple;
				const by = (fatness * 0.26 + wave * 0.12 * (1 - Math.abs(fatness) * 0.6)) * apart;
				const angle = (whereTo(x, y) * 3 + time) * TAU;
				const far = own.sway * howFar(x, y) * apart * 0.5;
				spots.push([
					x + out[0] * by + Math.cos(angle) * far,
					y + out[1] * by + Math.sin(angle) * far,
				]);
				normals.push(out);
			}
			return { spots, normals, owner, isHole };
		});
	type TLine = ReturnType<typeof linesAt>[number];

	const [isSides, isEnds] = [
		own.mirror === "sides" || own.mirror === "four",
		own.mirror === "ends" || own.mirror === "four",
	];
	const shapes: TShape[] = [];
	const groups = [group];
	/** Each part of the picture, when it's folded over; the whole of it otherwise. */
	const panes = (isSides ? [false, true] : [false]).flatMap((flipX) =>
		(isEnds ? [false, true] : [false]).map((flipY) => ({ flipX, flipY })),
	);
	const isClipped = isPastSides || panes.length > 1;

	panes.forEach(({ flipX, flipY }, pane) => {
		const shown = ([x, y]: TVec): TVec => [
			flipX ? box.minX + box.maxX - x : x,
			flipY ? box.minY + box.maxY - y : y,
		];
		let into = group.id;
		if (isClipped) {
			const inside = makeGroup(panes.length > 1 ? `Part ${pane + 1}` : "Inside", {
				parentId: group.id,
				isClipped: true,
			});
			const [w, h] = [isSides ? width / 2 : width, isEnds ? height / 2 : height];
			const mask = rectShape(box.minX + (flipX ? w : 0), box.minY + (flipY ? h : 0), w, h, {
				name: "Edge",
				groupId: inside.id,
			});
			groups.push(inside);
			shapes.push({ ...mask, fill: null, stroke: { ...mask.stroke, enabled: false } });
			into = inside.id;
		}
		const add = (name: string, lines: TLine[], paint: TPaint, isInk = true, shift = 0) => {
			const points: TShape["points"] = [];
			const edges: TShape["edges"] = [];
			const surfaces: Record<string, TPaint | null> = {};
			const [pointId, edgeId] = [numberedIds("p"), numberedIds("e")];
			if (isOpening) {
				const corners: TVec[] = [
					[box.minX, box.minY],
					[box.maxX, box.minY],
					[box.maxX, box.maxY],
					[box.minX, box.maxY],
				];
				const round = corners.map((at) => ({ ...makePoint(at), id: pointId() }));
				points.push(...round);
				round.forEach((point, i) => {
					edges.push({
						...makeEdge(point.id, round[(i + 1) % 4].id),
						id: edgeId(),
						isHidden: true,
					});
				});
			}
			for (const { spots, isHole } of lines) {
				const part = smoothLineParts(
					spots.map(([x, y]) => shown([x + shift * 0.7, y + shift])),
					true,
				);
				for (const point of part.points) {
					point.id = pointId();
				}
				part.edges.forEach((edge, i) => {
					edge.id = edgeId();
					edge.a = part.points[i].id;
					edge.b = part.points[(i + 1) % spots.length].id;
				});
				points.push(...part.points);
				edges.push(...part.edges);
				if (isHole) {
					surfaces[surfaceKeyOf(part.edges.map(({ id }) => id))] = null;
				}
			}
			const isStroked = isLine && isInk;
			shapes.push(
				newShape({
					name,
					groupId: into,
					points,
					edges,
					surfaces,
					origin: middle,
					fill: isStroked ? null : paint,
					stroke: isStroked
						? patternStrokeOf(options, ownLinePaint(options, paint as never))
						: options.hasLines && isInk
							? patternStrokeOf(
									options,
									ownLinePaint(options, {
										kind: "solid",
										color: mixColors(marks[0], "#000000", 0.45),
									}),
								)
							: NO_STROKE,
				} as Partial<TShape>),
			);
		};
		const beads = (name: string, lines: TLine[], color: string) => {
			const spots = lines.flatMap((line) => line.spots.filter((_, i) => i % 2 === 0));
			shapes.push(
				newShape({
					name,
					groupId: into,
					points: spots.map((spot) => makePoint(shown(spot))),
					edges: [],
					origin: middle,
					fill: null,
					stroke: NO_STROKE,
					dots: {
						enabled: true,
						placement: "everyPoint",
						shape: "circle",
						size: Math.max(apart * (0.5 + fatness * 0.3), 0.5),
						color,
					},
				} as unknown as Partial<TShape>),
			);
		};
		const bristles = (lines: TLine[], color: string) => {
			const long = Math.max(own.bristleLength, style.bristles ?? 0) * fold;
			const points: TShape["points"] = [];
			const edges: TShape["edges"] = [];
			// Each only as long as there's room before the next fold.
			const cells = new Map<number, number[]>();
			const cellAt = (x: number, y: number) =>
				Math.floor((x - box.minX) / apart + 500) * 10_000 +
				Math.floor((y - box.minY) / apart + 500);
			const [allX, allY, wheres]: [number[], number[], number[]] = [[], [], []];
			for (const [line, { spots }] of lines.entries()) {
				for (const [i, [x, y]] of spots.entries()) {
					const cell = cellAt(x, y);
					const inIt = cells.get(cell);
					if (inIt) {
						inIt.push(allX.length);
					} else {
						cells.set(cell, [allX.length]);
					}
					allX.push(x);
					allY.push(y);
					wheres.push(line * 100_000 + i);
				}
			}
			const isFree = (x: number, y: number, where: number) => {
				for (const dx of [-1, 0, 1]) {
					for (const dy of [-1, 0, 1]) {
						for (const j of cells.get(cellAt(x + dx * apart, y + dy * apart)) ?? []) {
							const gap = (allX[j] - x) ** 2 + (allY[j] - y) ** 2;
							if (gap < apart * apart * 0.05 && Math.abs(wheres[j] - where) > 2) {
								return false;
							}
						}
					}
				}
				return true;
			};
			for (const [line, { spots, normals }] of lines.entries()) {
				spots.forEach((spot, i) => {
					if (i % Math.round(own.bristleSpacing) !== 0) {
						return;
					}
					const lean = Math.sin((whereTo(spot[0], spot[1]) * 2 - time) * TAU) * 0.3;
					const [cos, sin] = [Math.cos(lean), Math.sin(lean)];
					const [nx, ny] = normals[i];
					const way: TVec = [nx * cos - ny * sin, nx * sin + ny * cos];
					let reached = 0;
					while (
						reached < 6 &&
						isFree(
							spot[0] + (way[0] * long * (reached + 1)) / 6,
							spot[1] + (way[1] * long * (reached + 1)) / 6,
							line * 100_000 + i,
						)
					) {
						reached++;
					}
					// Never none at all, so the same hairs are there all through a loop.
					const far = Math.max(reached / 6, 0.04) * long;
					const tip: TVec = [spot[0] + way[0] * far, spot[1] + way[1] * far];
					const [a, b] = [makePoint(shown(spot)), makePoint(shown(tip))];
					points.push(a, b);
					edges.push(makeEdge(a.id, b.id));
				});
			}
			shapes.push(
				newShape({
					name: "Bristles",
					groupId: into,
					points,
					edges,
					origin: middle,
					fill: null,
					stroke: {
						enabled: true,
						paint: { kind: "solid", color },
						width: Math.min(Math.max(own.bristleWidth * fold, 0.2), 200),
						cap: "round",
					},
				} as Partial<TShape>),
			);
		};

		const layers = own.layerCount || style.layers || 1;
		const coloring = own.coloring === "auto" ? (style.coloring ?? "across") : own.coloring;
		for (let k = 0; k < layers; k++) {
			const age = own.grown * (1 - k * Math.min(own.layerGap, 0.95 / layers));
			const lines = linesAt(life.at(age));
			const name = layers === 1 ? "Coral" : `Age ${layers - k}`;
			if (own.relief > 0 && !isLine && !isBeads) {
				const under = k === 0 ? colors[0] : rampOf(marks, (k - 1) / layers);
				const shadow = mixColors(mixColors(under, marks[0], 0.35), "#000000", 0.4);
				add("Shadow", lines, { kind: "solid", color: shadow }, false, own.relief * apart * 0.5);
			}
			const tint = rampOf(marks, layers === 1 ? 0 : k / (layers - 1));
			if (isBeads) {
				marks.forEach((color, m) => {
					beads(
						`${name}, color ${m + 2}`,
						lines.filter(({ owner }) => (colorOf[owner] + k) % marks.length === m),
						color,
					);
				});
			} else if (layers > 1 || marks.length === 1 || coloring === "one") {
				add(name, lines, { kind: "solid", color: layers > 1 ? tint : marks[0] });
			} else if (coloring === "each") {
				marks.forEach((color, m) => {
					add(
						`${name}, color ${m + 2}`,
						lines.filter(({ owner }) => colorOf[owner] === m),
						{ kind: "solid", color },
					);
				});
			} else {
				add(name, lines, paintOf(coloring, options));
			}
			if ((own.bristleLength || style.bristles) && k === 0) {
				bristles(lines, marks[marks.length - 1]);
			}
		}
	});
	return { shapes: [backdropOf(options, group.id), ...shapes], groups };
};

/** A gradient of the inks across the picture, or out from a coral's middle. */
const paintOf = (coloring: string, { box, colors, angle }: TPatternOptions): TPaint => {
	const marks = markColorsOf(colors);
	const stops = marks.map((color, i) => ({ offset: i / (marks.length - 1), color }));
	if (coloring === "outward") {
		return {
			kind: "radial",
			span: "shape",
			stops,
			gradientCenter: [0.5, 0.5],
			gradientRadius: 0.5,
		};
	}
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const way = (angle / 360) * TAU;
	const [cos, sin] = [Math.cos(way), Math.sin(way)];
	const long = Math.abs(cos) * width + Math.abs(sin) * height;
	// Rounded, since a cosine's last digit isn't the same in every browser.
	const endAt = (by: number): TVec => [
		Math.round((0.5 + (cos * by * long) / width) * 1e6) / 1e6,
		Math.round((0.5 + (sin * by * long) / height) * 1e6) / 1e6,
	];
	return {
		kind: "linear",
		span: "shape",
		stops,
		gradientAngle: angle,
		gradientLine: [endAt(-0.5), endAt(0.5)],
	};
};

/** Closed lines that grow, and fold because they can't touch. */
export const coral = (options: TPatternOptions): IPatternMade =>
	madeFromCorner(options, coralDrawn);

export const CORAL_PIECE_NAMES: Record<TCoralPiece["kind"], string> = {
	circle: "Circle",
	ring: "Ring",
	square: "Square",
	triangle: "Triangle",
	star: "Star",
	heart: "Heart",
	bar: "Bar",
	stone: "Stone",
};

/** A new piece of a kind, in the middle of the picture. */
export const newCoralPiece = (id: string, kind: TCoralPiece["kind"]): TCoralPiece =>
	CoralPieceSchema.parse({ id, kind, ...(kind === "stone" && { size: 0.3 }) });

/** Why turning a Coral does nothing: bars from side to side, with no colors or folds that lean. */
export const whyNoCoralAngle = ({
	variant,
	coral: own,
}: Pick<TPatternOptions, "variant" | "coral">): string | null => {
	const { layout } = styleOfCoral(variant);
	return layout === "rows" && own.coloring !== "across" && own.growsAt !== "along"
		? "Its bars always go from side to side."
		: null;
};

const rounded = (value: number) => Math.round(value * 100) / 100;

/** A random look of its own. */
export const coralLook = <T extends Omit<TPatternOptions, "box">>(
	thrown: T,
	sets: { name: string; colors: string[] }[],
	random: () => number,
): T => {
	const [kind, dealt, isOwn, large, odd, much, turned, many, fills, fat, waves] = Array.from(
		{ length: 11 },
		random,
	);
	const variant = CORAL_STYLES[Math.floor(kind * CORAL_STYLES.length)];
	const { reach, layout } = CORALS[variant];
	const colors = isOwn < 0.9 ? sets[Math.floor(dealt * sets.length)].colors : thrown.colors;
	const oddities: Partial<TCoral>[] = [
		{ boxiness: rounded(0.6 + much * 0.4) },
		{ twist: rounded((much < 0.5 ? -1 : 1) * (0.6 + (much % 0.5) * 0.8)) },
		{ twist: rounded((much < 0.5 ? -1 : 1) * (0.6 + (much % 0.5) * 0.8)) },
		{ relief: rounded(0.4 + much * 0.5) },
		{ mirror: much < 0.4 ? "sides" : "four" },
		{ symmetry: 3 + Math.floor(much * 6) },
		{ layerCount: 4 + Math.floor(much * 5), layerGap: 0.1 },
		{ fatness: rounded(0.6 + much * 0.35) },
		{ fatness: rounded(-0.6 - much * 0.3) },
		{ current: rounded(0.3 + much * 0.5) },
		{ growsAt: "patches" },
		{ growsAt: "tips", growthBias: 1 },
		{ grown: rounded(0.35 + much * 0.35) },
		{ bristleLength: rounded(0.5 + much), bristleSpacing: 1 },
	];
	return {
		...thrown,
		variant,
		size: Math.round(9 + large ** 1.6 * 24),
		count: layout === "floor" ? 4 + Math.floor(many * 6) : 3 + Math.floor(many * 7),
		angle:
			turned < 0.4 || variant === "word" ? 0 : [45, 90, -45, 30, 180][Math.floor(turned * 997) % 5],
		hasLines: false,
		colors,
		coral: {
			...thrown.coral,
			reach: rounded((reach ?? 1) > 2 ? 0.55 : 0.4 + fills * 0.35),
			fatness: rounded(-0.2 + fat * 0.4),
			ripple: rounded(0.25 + waves * 0.35),
			...(odd < 0.55 ? oddities[Math.floor((odd / 0.55) * oddities.length)] : {}),
		},
	};
};
