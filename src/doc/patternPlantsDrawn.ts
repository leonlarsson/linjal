import { colorOfLab, labOf, lightnessOf, mixColors } from "#/lib/color";
import { clamp, lerp, TAU, type TVec } from "#/lib/math";

import {
	facingAt,
	type IFacing,
	type ILeafCut,
	type ILeafDrawn,
	type IRib,
	leafDrawn,
	lineThrough,
	petalLoop,
	petalRoom,
	ribAt,
	roundLoop,
	type TLine,
} from "./patternLeaves";
import type { ILoop } from "./patternOpArtFigures";
import type { TPatternOptions } from "./patternParts";
import type {
	IBerriesGrown,
	IFlowerGrown,
	ILeafGrown,
	ITendrilGrown,
	TGrown,
} from "./patternPlants";

/**
 * How Botanical draws each thing that grew: a sure silhouette first, then a little inside it (the
 * half in shade, a rib and veins, an edge folded over), and flowers ring by ring.
 */

/** The colors things are drawn in, and the shades that go with each. */
export const inksOf = ({ colors }: Pick<TPatternOptions, "colors">) => {
	const [ground] = colors;
	const isDark = lightnessOf(ground) < 0.55;
	const lightest = colors.reduce((a, b) => (lightnessOf(b) > lightnessOf(a) ? b : a));
	return {
		ground,
		/** One of the colors by its number; past the last they come round again, the ground left out. */
		of: (number: number) =>
			number <= colors.length || colors.length < 2
				? colors[Math.min(number, colors.length) - 1]
				: colors[1 + ((number - 2) % (colors.length - 1))],
		/** The half of a leaf that's in shade: deeper, and no grayer. */
		shade: (color: string) => {
			const [light, a, b] = labOf(color);
			return colorOfLab([light * (isDark ? 0.8 : 0.84), a * 1.08, b * 1.08]);
		},
		/** The same for petals, whose shade is more of their own color. */
		glow: (color: string) => {
			const [light, a, b] = labOf(color);
			return colorOfLab([light * 0.86, a * 1.45, b * 1.35]);
		},
		/** The back of a leaf, where it folds over. */
		back: (color: string) => mixColors(color, isDark ? lightest : ground, isDark ? 0.34 : 0.45),
		/** A line round something, where it isn't drawn in lines alone. */
		outline: (color: string) => mixColors(color, isDark ? "#000000" : "#14100c", 0.55),
		/** A line inside something: what the ground would be if it showed through. */
		line: (color: string) => mixColors(color, ground, 0.62),
	};
};

type TInks = ReturnType<typeof inksOf>;

const cutOf = (leaf: ILeafGrown["leaf"]): ILeafCut => ({
	form: leaf.form,
	half: leaf.width / 2,
	belly: leaf.belly,
	tip: leaf.tip,
	parts: leaf.partCount,
	depth: leaf.cutDepth,
	sharpness: leaf.sharpness,
	teeth: leaf.teeth,
});

/** The levels inside one layer, the lowest first; a flower has as many again for each of its rings. */
export const [UNDER, BODY, INSIDE, LINES, OVER, TOP] = [0, 1, 2, 3, 4, 5];

/** What something is drawn in at one level: areas of a color, or lines where they have a width. */
export interface IPen {
	color: string;
	lineWidth?: number;
	/** How wide a line is at its end, as a share of where it starts. */
	taper?: number;
	/** A rim round each, in px, and its color where that isn't the ground's. */
	rim?: number;
	rimColor?: string;
}

export interface IDrawing {
	options: TPatternOptions;
	inks: TInks;
	/** Draws at a level of the layer a thing is in. */
	put: (level: number, pen: IPen, loops: ILoop[]) => void;
	/** The same for a thing's own outline, which is left empty and gets a line where that's asked for. */
	body: (level: number, pen: IPen, loops: ILoop[]) => void;
	/** How wide a fine line is, in px. */
	fine: number;
	rim: number;
	/**
	 * What something this many px long has room for, as if a leaf were drawn at its usual size: so a
	 * larger picture shows what a smaller one does, until leaves are too small for it to be seen.
	 */
	roomIn: (length: number) => number;
}

/** How large a leaf is drawn as a rule, and the smallest at which it shows all it has, in px. */
const [USUAL_SIZE, SMALLEST_WHOLE] = [170, 110];

export const roomAt = (size: number) => {
	const scale = Math.max(size, SMALLEST_WHOLE) / USUAL_SIZE;
	return (length: number) => length / scale;
};

const drawLeaf = (drawing: IDrawing, thing: ILeafGrown, base: TVec, turn: number) => {
	const { options, inks, put, body, fine, rim, roomIn } = drawing;
	const { botanical: own } = options;
	const { leaf, throws, stem } = thing;
	const length = thing.length;
	const long = roomIn(length);
	const heading = thing.heading + turn;
	const stalk = thing.stalk;
	const rib: IRib = {
		base: [base[0] + Math.cos(heading) * stalk, base[1] + Math.sin(heading) * stalk],
		heading,
		bend: thing.bend,
		length,
	};
	const isLine = own.drawing === "line";
	const color = inks.of(leaf.colorNumber);
	const veins = Math.round(lerp(0, 9, own.detail) * clamp(long / 90, 0, 1.3));
	const drawn: ILeafDrawn = leafDrawn(rib, cutOf(leaf), {
		turn: (throws[3] - 0.5) * 1.5,
		// The light comes from above, so the half further down is in shade.
		shadeSide: Math.cos(heading + thing.bend / 2) >= 0 ? 1 : -1,
		fold: long > 40 && throws[4] < leaf.fold ? 0.45 + throws[5] * 0.4 : 0,
		veins: own.detail === 0 ? -1 : long < 34 ? 0 : veins,
		roomIn,
		ribWidth: Math.max(length * 0.032, 1),
	});
	const isShaded = own.drawing === "shaded";
	const line = isLine ? color : inks.line(color);
	body(BODY, { color, rim }, drawn.bodies);
	if (isShaded) {
		const shade = leaf.shadeColorNumber ? inks.of(leaf.shadeColorNumber) : inks.shade(color);
		put(INSIDE, { color: shade }, drawn.halves);
	}
	put(LINES, { color: line, lineWidth: fine }, drawn.veins);
	// A frond hangs on its rib, so that one is as its stem is.
	const isHung = leaf.form === "frond" && !isLine;
	put(LINES, { color: isHung ? color : line }, drawn.ribs);
	if (!isLine) {
		const back = leaf.backColorNumber ? inks.of(leaf.backColorNumber) : inks.back(color);
		put(OVER, { color: back }, drawn.folds);
	}
	// Its stalk, over the rim that parts it from its own stem.
	if (stalk > 0) {
		put(TOP, { color: inks.of(stem.species.stemColorNumber), lineWidth: length * 0.036 }, [
			straight(base, rib.base),
		]);
	}
};

const straight = (from: TVec, to: TVec): TLine => ({
	start: from,
	pieces: [{ to, handles: null }],
});

/** A flower from the side, its petals standing round a cup. */
const drawCup = (
	drawing: IDrawing,
	thing: IFlowerGrown,
	at: TVec,
	turn: number,
	radius: number,
) => {
	const { inks, body, fine, rim, roomIn } = drawing;
	const { flower, throws, stem } = thing;
	const heading = thing.heading + turn;
	const long = radius * 1.45;
	const petal = (off: number, wide: number, length: number): ILoop[] => {
		const rib: IRib = {
			base: [
				at[0] - Math.cos(heading) * radius * 0.3 - Math.sin(heading) * off * radius * 0.16,
				at[1] - Math.sin(heading) * radius * 0.3 + Math.cos(heading) * off * radius * 0.16,
			],
			heading: heading + off * 0.62,
			bend: -off * 0.95,
			length: long * length,
		};
		const cut = { form: "blade", half: wide / 2, belly: 0.5, tip: 0.55 } as const;
		const lie = { turn: 0, shadeSide: 1, fold: 0, veins: -1, ribWidth: 0, roomIn } as const;
		return leafDrawn(rib, { ...cut, parts: 0, depth: 0, sharpness: 0, teeth: 0 }, lie).bodies;
	};
	const [front, back = front] = flower.petals;
	if (!front) {
		return;
	}
	const own = inks.of(front.colorNumber);
	const behind = flower.petals.length > 1 ? inks.of(back.colorNumber) : inks.glow(own);
	const rows: [number, string, ILoop[]][] = [
		[0, behind, [...petal(-0.42, 0.5, 0.98), ...petal(0.42, 0.5, 0.95)]],
		[
			1,
			own,
			[...petal(-1, 0.55, 0.94 + throws[3] * 0.08), ...petal(1, 0.55, 0.94 + throws[4] * 0.08)],
		],
		[2, own, petal((throws[5] - 0.5) * 0.3, 0.72, 0.86)],
	];
	for (const [row, color, loops] of rows) {
		for (const [i, loop] of loops.entries()) {
			const level = row * 12 + i * 6;
			body(level + BODY, { color, rim: Math.max(rim, fine) }, [loop]);
		}
	}
	const green = inks.of(stem.species.stemColorNumber);
	body(36 + BODY, { color: green, rim: rim * 0.6 }, [
		roundLoop(
			[at[0] - Math.cos(heading) * radius * 0.28, at[1] - Math.sin(heading) * radius * 0.28],
			radius * 0.2,
			0.7,
			heading,
		),
	]);
};

/** A flower not open yet: a drop of its color held by two sepals. */
const drawBud = (
	drawing: IDrawing,
	thing: IFlowerGrown,
	at: TVec,
	turn: number,
	radius: number,
) => {
	const { inks, body, rim, roomIn } = drawing;
	const { flower, stem } = thing;
	const heading = thing.heading + turn;
	const drop = (off: number, half: number, length: number) =>
		leafDrawn(
			{
				base: [at[0] - Math.cos(heading) * radius * 0.7, at[1] - Math.sin(heading) * radius * 0.7],
				heading: heading + off,
				bend: -off * 1.2,
				length,
			},
			{ form: "blade", half, belly: 0.45, tip: 0.35, parts: 0, depth: 0, sharpness: 0, teeth: 0 },
			{ turn: 0, shadeSide: 1, fold: 0, veins: -1, ribWidth: 0, roomIn },
		).bodies;
	const color = inks.of(flower.petals[0]?.colorNumber ?? flower.heartColorNumber);
	const green = inks.of(stem.species.stemColorNumber);
	const petals = drop(0, 0.33, radius * 1.9);
	body(BODY, { color, rim }, petals);
	for (const [level, off] of [
		[6, -0.5],
		[12, 0.5],
	]) {
		const sepal = drop(off, 0.2, radius * 1.15);
		body(level + BODY, { color: green, rim: rim * 0.4 }, sepal);
	}
};

/** Small flowers up the end of a stem, or on spokes from it. */
const drawHead = (
	drawing: IDrawing,
	thing: IFlowerGrown,
	at: TVec,
	turn: number,
	radius: number,
) => {
	const { inks, put, body, fine, rim, roomIn } = drawing;
	const { flower, throws, stem } = thing;
	const heading = thing.heading + turn;
	const green = inks.of(stem.species.stemColorNumber);
	const [ring] = flower.petals;
	const color = inks.of(ring?.colorNumber ?? flower.heartColorNumber);
	const loops: ILoop[] = [];
	const hearts: ILoop[] = [];
	if (flower.form === "spike") {
		const long = radius * 2.3;
		const rib: IRib = { base: at, heading, bend: (throws[3] - 0.5) * 0.5, length: long };
		const rows = 9;
		for (let i = 0; i < rows; i++) {
			const t = i / rows;
			const [x, y] = ribAt(rib, lerp(0.02, 0.92, t));
			const way = heading + rib.bend * t;
			for (const side of [1, -1]) {
				const each = radius * lerp(0.5, 0.16, t);
				const own: IRib = {
					base: [x, y],
					heading: way + side * lerp(1.05, 0.5, t),
					bend: -side * 0.5,
					length: each,
				};
				const cut = { form: "blade", half: 0.24, belly: 0.62, tip: 0.15 } as const;
				loops.push(
					...leafDrawn(
						own,
						{ ...cut, parts: 0, depth: 0, sharpness: 0, teeth: 0 },
						{ turn: 0, shadeSide: 1, fold: 0, veins: -1, ribWidth: 0, roomIn },
					).bodies,
				);
			}
		}
		loops.push(roundLoop(ribAt(rib, 0.97), radius * 0.07));
		put(UNDER, { color: green, lineWidth: Math.max(fine, radius * 0.05) }, [
			lineThrough([0, 0.35, 0.7, 1].map((t) => ribAt(rib, t))),
		]);
	} else {
		const spokes = 9;
		const foot: TVec = [
			at[0] - Math.cos(heading) * radius * 0.45,
			at[1] - Math.sin(heading) * radius * 0.45,
		];
		const lines: TLine[] = [];
		for (let i = 0; i < spokes; i++) {
			const off = i / (spokes - 1) - 0.5;
			const way = heading + off * 2.2;
			const far = radius * lerp(1.32, 1.05, Math.abs(off) * 2) * lerp(0.93, 1.05, throws[i % 8]);
			const own: IRib = { base: foot, heading: way - off * 0.7, bend: off * 1.4, length: far };
			lines.push(lineThrough([0, 0.33, 0.66, 1].map((t) => ribAt(own, t))));
			const tip = ribAt(own, 1);
			const each = radius * 0.075;
			hearts.push(roundLoop(tip, each));
			for (let k = 0; k < 6; k++) {
				const round = way + (k / 6) * TAU;
				loops.push(
					roundLoop(
						[tip[0] + Math.cos(round) * each * 2.1, tip[1] + Math.sin(round) * each * 2.1],
						each * 0.92,
					),
				);
			}
		}
		put(UNDER, { color: green, lineWidth: Math.max(fine, radius * 0.035) }, lines);
	}
	body(BODY, { color, rim: rim * 0.4 }, loops);
	put(BODY, { color: inks.of(flower.heartColorNumber) }, hearts);
};

const drawFlower = (drawing: IDrawing, thing: IFlowerGrown, at: TVec, turn: number) => {
	const { options, inks, put, body, fine, rim, roomIn } = drawing;
	const { flower, throws } = thing;
	const radius = thing.radius;
	if (flower.form !== "open") {
		(flower.form === "cup" ? drawCup : drawHead)(drawing, thing, at, turn, radius);
		return;
	}
	if (radius < options.size * 0.2 * flower.sizeScale) {
		drawBud(drawing, thing, at, turn, radius);
		return;
	}
	const isLine = options.botanical.drawing === "line";
	const facing: IFacing = {
		at,
		heading: thing.heading + turn + (throws[0] - 0.5) * 0.8,
		squash: 1 - flower.tilt * throws[1] * 0.55,
	};
	const turned = throws[2] * TAU;
	flower.petals.forEach((ring, index) => {
		const color = inks.of(ring.colorNumber);
		const count = ring.petalCount;
		const reach = radius * ring.reach;
		const room = petalRoom(count);
		const half = room * ring.width;
		const foot = radius * Math.max(flower.heartSize * 0.6, 0.08);
		// Those further round to us are seen shorter: the heart sits nearer to them.
		const lean = (1 - facing.squash) * radius * 0.28;
		const own: IFacing = {
			...facing,
			at: [
				at[0] + Math.cos(facing.heading) * lean * index * 0.4,
				at[1] + Math.sin(facing.heading) * lean * index * 0.4,
			],
		};
		const angles = Array.from(
			{ length: count },
			(_, i) => turned + ((i + ring.turn + index * 0.5) / count) * TAU,
		);
		const petals = angles.map((angle, i) => {
			const thrown = (throws[3] + i * 0.618) % 1;
			return petalLoop(own, angle, half, foot, reach * (1 - 0.1 * thrown), ring.form);
		});
		const level = index * 6;
		const inner = ring.footColorNumber ? inks.of(ring.footColorNumber) : inks.glow(color);
		if (index === 0 && !isLine && ring.form !== "narrow") {
			// What shows between the petals is more of the flower, further in.
			put(
				level + UNDER,
				{ color: inner, rim },
				roomIn(radius) > 16
					? angles.map((angle) =>
							petalLoop(own, angle + room, half * 0.8, foot, reach * 0.8, "round"),
						)
					: [],
			);
		}
		// Rings lie on each other in the flower's own shade, and on the rest in the ground's color.
		const edge = radius * 0.03;
		const rims = index === 0 || isLine ? { rim } : { rim: edge, rimColor: inner };
		body(level + BODY, { color, ...rims }, petals);
		if (options.botanical.drawing === "shaded" && ring.footReach > 0.02) {
			put(
				level + INSIDE,
				{ color: inner },
				angles.map((angle) =>
					petalLoop(
						own,
						angle,
						half * 0.72,
						foot,
						foot + (reach - foot) * ring.footReach,
						"pointed",
					),
				),
			);
		}
		// Under another ring they'd only stick out from it here and there.
		const isCovered = (flower.petals[index + 1]?.reach ?? 0) > ring.reach * 0.5;
		if (options.botanical.detail > 0.2 && !isCovered) {
			const line = isLine ? color : inks.line(color);
			put(
				level + LINES,
				{ color: line, lineWidth: fine },
				(roomIn(reach) > 42 ? angles : []).flatMap((angle) =>
					[-0.32, 0, 0.32].map((off) =>
						straight(
							facingAt(own, angle + off * half * 0.6, foot + (reach - foot) * 0.12),
							facingAt(own, angle + off * half, foot + (reach - foot) * (off === 0 ? 0.62 : 0.46)),
						),
					),
				),
			);
		}
	});
	const heart = radius * flower.heartSize;
	const top = flower.petals.length * 6;
	const lean = (1 - facing.squash) * radius * 0.12 * flower.petals.length;
	const middle: TVec = [
		at[0] + Math.cos(facing.heading) * lean,
		at[1] + Math.sin(facing.heading) * lean,
	];
	const hearty = inks.of(flower.heartColorNumber);
	if (heart > 0) {
		body(top + BODY, { color: hearty, rim: rim * 0.6 }, [
			roundLoop(middle, heart, facing.squash, facing.heading),
		]);
	}
	if (flower.stamenCount > 0) {
		const own: IFacing = { ...facing, at: middle };
		const dot = Math.max(radius * 0.035, 0.8);
		put(
			top + INSIDE,
			{ color: hearty },
			Array.from({ length: roomIn(radius) > 12 ? flower.stamenCount : 0 }, (_, i) => {
				const angle = turned + (i / flower.stamenCount) * TAU;
				return roundLoop(facingAt(own, angle, heart + radius * (i % 2 ? 0.1 : 0.16)), dot);
			}),
		);
	}
};

const drawBerries = (drawing: IDrawing, thing: IBerriesGrown, at: TVec, turn: number) => {
	const { options, inks, put, body, fine, rim, roomIn } = drawing;
	const { berries, stem, throws } = thing;
	const radius = thing.radius;
	const color = inks.of(berries.colorNumber);
	const count = berries.berryCount;
	const heading = thing.heading + turn;
	// As large as leaves each clear of the next, laid as they are.
	const room = 0.83 / Math.sqrt(count);
	const each = radius * (count === 1 ? 0.5 : room / (1 + room));
	const places = Array.from({ length: count }, (_, i): TVec => {
		if (count === 1) {
			return at;
		}
		// Round one another as seeds in a head are, so none lies on the next.
		const far = (radius - each) * Math.sqrt((i + 0.5) / count);
		const way = heading + i * 2.39996 + throws[0];
		return [at[0] + Math.cos(way) * far, at[1] + Math.sin(way) * far];
	});
	const foot: TVec = [
		at[0] - Math.cos(heading) * radius * 1.1,
		at[1] - Math.sin(heading) * radius * 1.1,
	];
	put(
		UNDER,
		{ color: inks.of(stem.species.stemColorNumber), lineWidth: Math.max(fine, radius * 0.06) },
		places.map((place) => straight(foot, place)),
	);
	const isLine = options.botanical.drawing === "line";
	const loops = places.map((place) => roundLoop(place, each * 0.9));
	body(BODY, { color, rim: rim * 0.6 }, loops);
	if (!isLine) {
		put(
			INSIDE,
			{ color: inks.back(color) },
			(roomIn(each) > 4 ? places : []).map(([x, y]) =>
				roundLoop([x - each * 0.3, y - each * 0.32], each * 0.2),
			),
		);
	}
};

const drawTendril = ({ inks, put }: IDrawing, thing: ITendrilGrown, at: TVec, turn: number) => {
	const { tendrils, side, stem } = thing;
	const radius = thing.radius;
	const count = Math.ceil(8 + tendrils.turns * 9);
	const spots: TVec[] = [at];
	// Out nearly straight, then round faster and faster.
	const long = radius * lerp(3, 4.4, clamp(tendrils.turns / 3, 0, 1));
	for (let i = 0; i < count; i++) {
		const t = i / count;
		const way = thing.heading + turn + side * tendrils.turns * TAU * t ** 1.9;
		const step = (long / count) * lerp(1.7, 0.35, t);
		const [x, y] = spots[i];
		spots.push([x + Math.cos(way) * step, y + Math.sin(way) * step]);
	}
	const color = inks.of(tendrils.colorNumber || stem.species.stemColorNumber);
	put(BODY, { color, lineWidth: radius * 0.07, taper: 0.45 }, [lineThrough(spots)]);
};

export const drawThing = (drawing: IDrawing, thing: TGrown, at: TVec, turn: number) => {
	switch (thing.kind) {
		case "leaf":
			drawLeaf(drawing, thing, at, turn);
			break;
		case "flower":
			drawFlower(drawing, thing, at, turn);
			break;
		case "berries":
			drawBerries(drawing, thing, at, turn);
			break;
		default:
			drawTendril(drawing, thing, at, turn);
	}
};
