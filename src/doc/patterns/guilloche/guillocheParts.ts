import { surfaceKeyOf } from "#/doc/geometry/topology/findSurfaces";
import { newId } from "#/doc/ids";
import { newShape } from "#/doc/makers";
import {
	GuillocheBorderSchema,
	GuillocheFieldSchema,
	GuillocheRibbonSchema,
	GuillocheRingSchema,
	GuillocheRosetteSchema,
} from "#/doc/patterns/guilloche/guillocheSchema";
import { type TStroke } from "#/doc/schema/look";
import { type TShape } from "#/doc/schema/shape";
import { lightnessOf, mixColors } from "#/lib/color";
import {
	clamp,
	hundredths,
	type IBounds,
	mod,
	seededRandom,
	type TVec,
	thousandths,
} from "#/lib/math";

import { type TPattern } from "../patternSchema";
import { ownLinePaint, patternStrokeOf } from "../shared/linePaint";
import { middleOf } from "../shared/outlines";
import { markColorsOf, rampOf, throwOfId } from "../shared/shares";

import {
	edgeLine,
	type ILay,
	type ITracedLine,
	type IWoven,
	laidLines,
	PER_POINT,
	partsOfLines,
	ringLines,
	type TRing,
} from "./guillocheLines";
import {
	fitOf,
	type IFrame,
	type IPlace,
	layOfBorder,
	placeFrom,
	placeIn,
	type TPart,
} from "./guillochePlaces";

/** The parts of a guilloche. */

export type TGuilloche = TPattern["guilloche"];
export type TRosette = TGuilloche["rosettes"][number];
export type TRibbon = TGuilloche["ribbons"][number];
export type TBorder = TGuilloche["borders"][number];
export type TField = TGuilloche["fields"][number];

type TInput<T> = Partial<Omit<T, "inks">> & { id: string; inks?: number[] };
const inked = <T extends { id: string; inks?: number[] }>({ inks = [], ...rest }: T) => ({
	...rest,
	inks: inks.map((tone, i) => ({ id: `i${i + 1}`, tone })),
});
export const field = (one: TInput<TField>) => GuillocheFieldSchema.parse(inked(one));
export const rosette = (one: TInput<TRosette>) => GuillocheRosetteSchema.parse(inked(one));
export const ribbon = (one: TInput<TRibbon>) => GuillocheRibbonSchema.parse(inked(one));
export const border = (one: TInput<TBorder>) => GuillocheBorderSchema.parse(inked(one));

/** A ribbon's places, one after another. */
export const through = (...places: [number, number][]) =>
	places.map(([x, y], i) => ({ id: `p${i + 1}`, x: hundredths(x), y: hundredths(y) }));

/** What the id of a part someone added starts with, where a style's own start with another letter. */
export const ADDED = "a";

/** Where another one goes when it isn't put anywhere, the first with room for it. */
const NEXT_PLACES: [number, number][] = [
	[0.5, 0.5],
	[0.2, 0.26],
	[0.8, 0.74],
	[0.8, 0.26],
	[0.2, 0.74],
	[0.5, 0.18],
	[0.5, 0.82],
	[0.35, 0.5],
];
const ENOUGH_ROOM = 0.3;

const roomiest = (there: IPlace[]) => {
	const roomAt = ([x, y]: [number, number]) =>
		Math.min(...there.map((one) => Math.hypot(one.x - x, one.y - y)), ENOUGH_ROOM);

	return NEXT_PLACES.reduce((best, place) => (roomAt(place) > roomAt(best) + 0.05 ? place : best));
};

/** What can be added, by the rosettes' and bands' own designs. */
export const ROSETTE_DESIGNS = [
	{ value: "lace", label: "Lace", hint: "Rings of petals over each other, with a fine hem." },
	{ value: "petals", label: "Petals", hint: "Long petals with others behind them." },
	{ value: "star", label: "Star", hint: "Pointed rays." },
	{ value: "bloom", label: "Bloom", hint: "One soft flower, drawn from its middle." },
	{ value: "loops", label: "Loops", hint: "Lines that curl round as they turn." },
	{ value: "wheel", label: "Wheel", hint: "Turned as a watch dial is: rays, grains and rings." },
];
export const BAND_DESIGNS = [
	{ value: "braid", label: "Braid", hint: "Even, with a finer braid inside it." },
	{ value: "scallops", label: "Scallops", hint: "Straight on one side, waves on the other." },
	{ value: "chain", label: "Chain", hint: "Two that cross each other, link by link." },
	{ value: "lace", label: "Lace", hint: "Petals to both sides, each with a fine hem." },
	{ value: "loops", label: "Loops", hint: "Lines that curl round as they turn." },
	{ value: "grain", label: "Grain", hint: "Turned grains between two fine rails." },
];
export const FIELD_DESIGNS = [
	{ value: "silk", label: "Silk", hint: "Waves that gather into bright folds." },
	{ value: "waves", label: "Waves", hint: "Soft waves, one after another." },
	{ value: "moire", label: "Moiré", hint: "Two sets of waves that beat against each other." },
	{ value: "net", label: "Net", hint: "Waves that cross into a net." },
	{ value: "grain", label: "Grain", hint: "Small turned grains, side by side." },
	{ value: "basket", label: "Basket", hint: "Grains in blocks, like a woven basket." },
];
const designName = (designs: { value: string; label: string }[], design: string) =>
	designs.find((one) => one.value === design)?.label ?? designs[0].label;
export const rosetteNameOf = ({ design }: Pick<TRosette, "design">) =>
	designName(ROSETTE_DESIGNS, design);
export const bandNameOf = ({ design }: Pick<TBorder, "design">) => designName(BAND_DESIGNS, design);
export const fieldNameOf = ({ design }: Pick<TField, "design">) =>
	designName(FIELD_DESIGNS, design);

/** Added without saying which design: another each time, one that isn't there yet while there is one. */
export const MIXED = "mixed";
const isListed = (designs: { value: string }[], design?: string) =>
	designs.some(({ value }) => value === design);

/** What the next one added goes by: its own throws, by its id, so each is another. */
const throwsFor = (id: string, seed: number) => {
	const random = seededRandom(throwOfId(id) * 977 + seed * 31 + 11);

	return {
		between: (low: number, high: number) => hundredths(low + random() * (high - low)),
		oneOf: <T>(items: readonly T[]) => items[Math.floor(random() * items.length)],
	};
};
type TThrows = ReturnType<typeof throwsFor>;

const designFor = <T extends string>(
	designs: { value: string }[],
	there: { design: string }[],
	asked: string | undefined,
	{ oneOf }: TThrows,
) => {
	if (isListed(designs, asked)) {
		return asked as T;
	}

	const countOf = (value: string) => there.filter(({ design }) => design === value).length;
	const fewest = Math.min(...designs.map(({ value }) => countOf(value)));

	return oneOf(designs.filter(({ value }) => countOf(value) === fewest)).value as T;
};

/** The inks parts take in turn: each begins with another. */
const INK_ORDERS = [
	[0.5, 1, 0],
	[1, 0, 0.5],
	[0, 0.5, 1],
	[1, 0.5],
	[0, 1],
	[0.5, 0],
];
/** Inks for one more part: not those of the last one, nor what a part has that says none. */
const inksFor = (there: { inks: { tone: number }[] }[], { oneOf }: TThrows) => {
	const taken = there.slice(-2).map(({ inks }) => inks[0]?.tone ?? 0);

	return oneOf(INK_ORDERS.filter(([first]) => !taken.includes(first)));
};

const apart = (one: IPlace, other: IPlace) =>
	Math.hypot((one.x - other.x) * (16 / 9), one.y - other.y);

const roomFor = (rosettes: TRosette[], at: IPlace, usual: number) => {
	const room = Math.min(...rosettes.map((one) => (apart(one, at) - one.size / 2) * 2), 2);

	return room > 0.16 ? clamp(room * 1.05, 0.2, usual) : Math.min(usual, 0.34);
};

/** Another rosette, at a place or where the others leave room for it: another design in other inks. */
export const newRosette = (
	{ rosettes }: TGuilloche,
	id: string,
	seed: number,
	asked?: string,
	at?: IPlace,
): TRosette => {
	const throws = throwsFor(id, seed);
	const { between, oneOf } = throws;
	const design = designFor<TRosette["design"]>(ROSETTE_DESIGNS, rosettes, asked, throws);
	const [x, y] = at ? [at.x, at.y] : roomiest(rosettes);
	const counts = new Set(rosettes.map(({ petalCount }) => petalCount));

	return rosette({
		id,
		design,
		x: thousandths(x),
		y: thousandths(y),
		size: hundredths(roomFor(rosettes, { x, y }, between(0.4, 0.56))),
		petalCount: oneOf([8, 9, 10, 12, 14, 16, 18].filter((count) => !counts.has(count))) ?? 11,
		hole: design === "wheel" ? 0.06 : between(0.16, 0.34),
		coloring: design === "petals" || design === "bloom" ? "outward" : "rings",
		inks: inksFor(rosettes, throws),
		isPlaced: true,
	});
};

/** Another ribbon, through a place or under the last, from side to side: another design in other inks. */
export const newRibbon = (
	{ ribbons }: TGuilloche,
	id: string,
	seed: number,
	asked?: string,
	at?: IPlace,
): TRibbon => {
	const throws = throwsFor(id, seed);
	const { between, oneOf } = throws;
	const [x, y] = at ? [at.x, at.y] : [0.35, [0.5, 0.25, 0.75][ribbons.length % 3]];
	const kept = (value: number) => clamp(value, 0.05, 0.95);
	const near = clamp(x, 0.12, 0.88);
	const isEarly = near < 0.5;
	/** Which way it bends: once, gently, so its inner edge never folds, in a square picture either. */
	const by = oneOf([1, -1]);
	const ends = [kept(y + 0.12 * by), kept(y + between(0.04, 0.12) * by)];
	const [start, end] = isEarly ? ends : ends.reverse();
	const lowest: [number, number] = [
		thousandths((near + (isEarly ? 1.05 : -0.05)) / 2),
		kept(y - between(0.03, 0.07) * by),
	];
	const middle: [number, number][] = isEarly ? [[near, y], lowest] : [lowest, [near, y]];

	return ribbon({
		id,
		design: designFor<TRibbon["design"]>(BAND_DESIGNS, ribbons, asked, throws),
		width: between(0.16, 0.28),
		waveLength: between(1.3, 2),
		coloring: ribbons.length % 2 === 0 ? "rings" : "across",
		inks: inksFor(ribbons, throws),
		points: through([-0.05, start], ...middle, [1.05, end]),
		isPlaced: true,
	});
};

/** Another border, inside those there are or outside them where there's more room. */
export const newBorder = (
	{ borders }: TGuilloche,
	id: string,
	seed: number,
	asked?: string,
): TBorder => {
	const throws = throwsFor(id, seed);
	const innermost = Math.max(0, ...borders.map(({ inset, width }) => inset + width));

	return border({
		id,
		design: designFor<TBorder["design"]>(BAND_DESIGNS, borders, asked, throws),
		width: borders.length > 0 ? 0.045 : 0.07,
		inset: innermost > 0.36 ? 0.01 : hundredths(innermost + (borders.length > 0 ? 0.02 : 0.04)),
		waveLength: throws.between(1.4, 2.2),
		coloring: "rings",
		cornerRoundness: borders.at(-1)?.cornerRoundness ?? 0.1,
		inks: inksFor(borders, throws),
		isPlaced: true,
	});
};

/** Another field: across the last one, so both can be told apart. */
export const newField = (
	{ fields }: TGuilloche,
	id: string,
	seed: number,
	asked?: string,
): TField => {
	const last = fields.at(-1);

	return field({
		id,
		design: designFor<TField["design"]>(FIELD_DESIGNS, fields, asked, throwsFor(id, seed)),
		angle: last ? (last.angle >= 90 ? last.angle - 90 : last.angle + 90) : 0,
		coloring: "across",
		strength: last ? Math.max(last.strength, 0.25) : 0.35,
		isPlaced: true,
	});
};

/** How large a rosette is drawn from its middle, as a share of its reach: where its handle is. */
const HANDLE_AT = 0.62;

/** What of a picture says how its parts are placed: its style, and its size. */
export interface IPictureOf {
	variant: string;
	size: { width: number; height: number };
}

/** One px down the picture. */
const shareDown = ({ variant, size: { width, height } }: IPictureOf) =>
	height / Math.min(width, height) / fitOf(variant, { width, height });

/** Where a rosette's handle for its size is, down a picture: towards where there's room. */
export const rosetteTipIn = (one: TRosette, picture: IPictureOf) => {
	const { y } = placeIn(picture.variant, one, picture.size);
	const off = (HANDLE_AT * one.size) / 2 / shareDown(picture);

	return clamp(y < 0.5 ? y + off : y - off, 0.02, 0.98);
};

/** A rosette whose handle was dragged there. */
export const withRosetteTip = (one: TRosette, picture: IPictureOf, tip: number): TRosette => {
	const { y } = placeIn(picture.variant, one, picture.size);
	const size = ((Math.abs(tip - y) * shareDown(picture)) / HANDLE_AT) * 2;

	return { ...one, size: clamp(hundredths(size), 0.05, 4), isPlaced: true };
};

/** Past here a ribbon's place is taken to be off the picture, so its end isn't seen. */
const AT_EDGE = 0.012;
const OFF_EDGE = 0.05;

/** A ribbon's place as its handle shows it: one off the picture is on its edge. */
export const ribbonHandleAt = (place: IPlace, { variant, size }: IPictureOf) => {
	const { x, y } = placeIn(variant, place, size);

	return { x: clamp(x, 0, 1), y: clamp(y, 0, 1) };
};

/** A ribbon with one more place to run through, between the two it's put nearest to. */
export const withRibbonPlaceAdded = (
	one: TRibbon,
	pointId: string,
	at?: { x: number; y: number },
): TRibbon => {
	const { points } = one;
	const gapAt = (i: number, x: number, y: number) =>
		Math.hypot((points[i].x + points[i + 1].x) / 2 - x, (points[i].y + points[i + 1].y) / 2 - y);
	const lengthOf = (i: number) =>
		Math.hypot(points[i].x - points[i + 1].x, points[i].y - points[i + 1].y);
	let after = 0;

	for (let i = 1; i < points.length - 1; i++) {
		if (at ? gapAt(i, at.x, at.y) < gapAt(after, at.x, at.y) : lengthOf(i) > lengthOf(after)) {
			after = i;
		}
	}

	const [from, to] = [points[after], points[after + 1]];
	// Put nowhere, it goes a little aside of the middle, so the ribbon is seen to bend there.
	const x = at?.x ?? (from.x + to.x) / 2;
	const y = at?.y ?? clamp((from.y + to.y) / 2 + ((from.y + to.y) / 2 < 0.5 ? 0.15 : -0.15), 0, 1);

	return {
		...one,
		points: [
			...points.slice(0, after + 1),
			{ id: pointId, x: thousandths(x), y: thousandths(y) },
			...points.slice(after + 1),
		],
		isPlaced: true,
	};
};

/** A ribbon with one of its places moved to a place in the picture. */
export const withRibbonPlace = (
	one: TRibbon,
	pointId: string,
	at: IPlace,
	{ variant, size }: IPictureOf,
): TRibbon => {
	const past = (value: number) =>
		value <= AT_EDGE ? -OFF_EDGE : value >= 1 - AT_EDGE ? 1 + OFF_EDGE : value;
	const { x, y } = placeFrom(variant, { x: past(at.x), y: past(at.y) }, size);

	return {
		...one,
		points: one.points.map((point) =>
			point.id === pointId ? { ...point, x: thousandths(x), y: thousandths(y) } : point,
		),
		isPlaced: true,
	};
};

/** Where a ribbon's handle for its width is, over or under one of its places. */
export const ribbonTipIn = (one: TRibbon, y: number, picture: IPictureOf) => {
	const off = one.width / 2 / shareDown(picture);

	return clamp(y < 0.5 ? y + off : y - off, 0.02, 0.98);
};

export const withRibbonTip = (
	one: TRibbon,
	y: number,
	picture: IPictureOf,
	tip: number,
): TRibbon => ({
	...one,
	width: clamp(hundredths(Math.abs(tip - y) * shareDown(picture) * 2), 0.02, 1),
	isPlaced: true,
});

export type TShine = TPattern["guilloche"]["shines"][number];

let plainShape: TShape | null = null;

/** A shape as they all start, made when it's first asked for: nothing with an id may be made as code loads. */
const plainShapeOf = () => {
	plainShape ??= newShape({ fill: null });

	return plainShape;
};

export interface IMaking {
	options: TPattern;
	groupId: string;
	inks: IInks;
}

export interface ILaidPart {
	name: string;
	part: TPart;
	rings: TRing[];
	lay: ILay;
	from: TVec;
	reach: number;
}

/** The pattern's colors as its parts take them, however far they've turned. */
interface IInks {
	ground: string;
	/** What a part's inks are, in turn or along a gradient, printed as strongly as it is. */
	printedOf: (inks: { tone: number }[], strength: number) => { offset: number; color: string }[];
	/** The one ink that comes `i`th in turn. */
	turnOf: (inks: { tone: number }[], strength: number, i: number) => string;
}

const FAINT_ON_DARK = 0.62;

export const inksOf = (colors: string[], colorOffset: number): IInks => {
	const [ground] = colors;
	const marks = markColorsOf(colors);
	const isDark = lightnessOf(ground) < 0.5;
	const gone = mod(colorOffset, 1);
	const ownOf = (inks: { tone: number }[]) =>
		inks.length > 0 ? inks.map(({ tone }) => rampOf(marks, tone)) : marks;
	/** The colors as a loop, a whole number apart: what comes round `at` so far along it. */
	const roundOf = (own: string[], at: number) => {
		const place = mod(at, own.length);
		const i = Math.floor(place);

		return mixColors(own[i], own[(i + 1) % own.length], place - i);
	};
	const printed = (color: string, strength: number) =>
		mixColors(ground, color, isDark ? strength ** FAINT_ON_DARK : strength);
	const loopOf = (inks: { tone: number }[]): [string[], number] => {
		const own = ownOf(inks);

		return own.length === 1 && gone > 0 && inks.length === 1
			? [marks, inks[0].tone * (marks.length - 1) + gone * marks.length]
			: [own, gone * own.length];
	};

	return {
		ground,
		printedOf: (inks, strength) => {
			const [own, start] = loopOf(inks);
			const count = ownOf(inks).length;

			if (count === 1) {
				return [{ offset: 0, color: printed(roundOf(own, start), strength) }];
			}

			const wide = count - 1;
			const first = Math.ceil(start + 1e-6);
			const whole = Array.from({ length: count }, (_, i) => first + i).filter(
				(at) => at < start + wide - 1e-6,
			);

			return [start, ...whole, start + wide].map((at) => ({
				offset: (at - start) / wide,
				color: printed(roundOf(own, at), strength),
			}));
		},
		turnOf: (inks, strength, i) => {
			const [own, start] = loopOf(inks);

			return printed(roundOf(own, start + i), strength);
		},
	};
};

const inksOfRing = ({ inks }: TRing, part: TPart) => (inks.length > 0 ? inks : part.inks);

const HEAVIER_ON_PAPER = 1.35;

/** How wide a part's lines are, in px. */
const lineWidthOf = (part: TPart, { lineWidth, colors }: TPattern) =>
	lineWidth *
	part.lineScale *
	(part.design === "wheel" && lightnessOf(colors[0]) >= 0.5 ? HEAVIER_ON_PAPER : 1);

/** The lines of a part's rings, drawn `coarser` times as far apart as asked for. */
export const wovenPart = (
	{ part, rings, lay }: ILaidPart,
	options: TPattern,
	coarser: number,
): IWoven[][] => {
	const { colors, size, flowShift, guilloche } = options;

	return rings.map((ring) =>
		ringLines(ring, lay, {
			spacing: (size * coarser) / part.density,
			lineWidth: lineWidthOf(part, options),
			flow: flowShift,
			inkCount:
				part.coloring === "strands"
					? inksOfRing(ring, part).length || markColorsOf(colors).length
					: 1,
			loop: part.loop,
			swell: guilloche.swell,
			relief: guilloche.relief,
		}),
	);
};

export const partShapes = (
	{ name, part, rings, lay, from, reach }: ILaidPart,
	woven: IWoven[][],
	{ options, groupId, inks }: IMaking,
): TShape[] => {
	const { box, size, guilloche } = options;
	const lineWidth = lineWidthOf(part, options);
	const shapes: TShape[] = [];
	const isField = "angle" in part;

	if (part.isBacked && !isField && rings.length > 0) {
		const outermost = rings.reduce((one, other) => (other.outer.at > one.outer.at ? other : one));
		const innermost = rings.reduce((one, other) => (other.inner.at < one.inner.at ? other : one));
		const grown = size / lay.width;
		const edgeOf = (ring: TRing, side: "inner" | "outer", by: number) => {
			const gone = woven[rings.indexOf(ring)][0]?.gone ?? 0;

			return edgeLine(ring, side, lay, { gone, relief: guilloche.relief }, by);
		};
		const outer = edgeOf(outermost, "outer", grown);
		const isDisk = "petalCount" in part;
		const loops = isDisk ? [outer] : [outer, edgeOf(innermost, "inner", -grown)];
		shapes.push(backingShape(`${name} ground`, loops, inks.ground, groupId, box));
	}

	/** Lines that share an ink and a width, in the order they first come. */
	const byInk = new Map<
		string,
		{ lines: ITracedLine[]; stops: { offset: number; color: string }[]; width: number }
	>();
	rings.forEach((ring, r) => {
		woven[r].forEach((weaving, w) => {
			const { weave } = weaving;
			const own = weave.inks.length > 0 ? weave.inks : inksOfRing(ring, part);
			const width = lineWidth * weave.lineScale;
			const single = (i: number) => [{ offset: 0, color: inks.turnOf(own, part.strength, i) }];

			for (const line of laidLines(weaving, lay)) {
				const stops =
					part.coloring === "strands"
						? single(line.turn + w)
						: part.coloring === "rings"
							? single(r + w)
							: inks.printedOf(own, part.strength);
				const key = `${stops.map(({ offset, color }) => `${offset} ${color}`).join()} ${width}`;
				const alike = byInk.get(key);

				if (alike) {
					alike.lines.push(line);
				} else {
					byInk.set(key, { lines: [line], stops, width });
				}
			}
		});
	});
	let count = 0;

	for (const { lines, stops, width } of byInk.values()) {
		// Dashes are measured from where a line starts, so a dashed one stays whole.
		const seenIn = options.lineStyle === "solid" ? box : undefined;
		const { points, edges, bounds } = partsOfLines(lines, seenIn, width);

		if (edges.length === 0) {
			continue;
		}

		count++;
		shapes.push({
			...plainShapeOf(),
			id: newId(),
			name: byInk.size > 1 ? `${name} ink ${count}` : name,
			groupId,
			points,
			edges,
			origin: middleOf(box),
			stroke: {
				...patternStrokeOf(
					{ ...options, lineWidth: width },
					ownLinePaint(options, paintOf(part.coloring, stops, bounds, box, from, reach)),
				),
				...(lines.some(({ shares }) => shares) && { hasCurvedOutline: true }),
			},
		});
	}

	return shapes;
};

export const outsideShapes = (
	borders: TBorder[],
	{ box, colors, size }: TPattern,
	frame: IFrame,
	groupId: string,
): TShape[] =>
	borders
		.filter(({ clearsOutside }) => clearsOutside)
		.map((border) => {
			const lay = layOfBorder(border, frame);
			const ring = GuillocheRingSchema.parse({ id: "o" });
			// Half as far out as the border's own ground, so the two overlap and no hairline shows between them.
			const grown = size / 2 / lay.width;
			const side = edgeLine(ring, "outer", lay, { gone: 0, relief: 1 }, grown);

			return backingShape("Outside ground", [boxLine(box), side], colors[0], groupId, box);
		});

/** A box a little larger than the picture's, as a line round it. */
const boxLine = ({ minX, minY, maxX, maxY }: IBounds): ITracedLine => ({
	spots: Float64Array.from(
		[
			[minX - 2, minY - 2],
			[maxX + 2, minY - 2],
			[maxX + 2, maxY + 2],
			[minX - 2, maxY + 2],
		].flatMap(([x, y]) => [x, y, 0, 0, 0, 0]),
	),
	shares: null,
	isClosed: true,
	isStraight: true,
	turn: 0,
});

const backingShape = (
	name: string,
	loops: ITracedLine[],
	color: string,
	groupId: string,
	box: IBounds,
): TShape => {
	const [outer, inner] = loops;
	const { points, edges } = partsOfLines(loops);

	if (inner && !outer.isClosed) {
		const count = outer.spots.length / PER_POINT;
		const ends: [number, number][] = [
			[0, count],
			[count - 1, points.length - 1],
		];
		ends.forEach(([a, b], i) => {
			edges.push({
				...{ id: `end${i}`, a: points[a].id, b: points[b].id, handleA: null, handleB: null },
				...{ color: null, width: null, isHidden: false },
			});
		});
	}

	const hole = inner?.isClosed
		? edges.slice(outer.spots.length / PER_POINT).map(({ id }) => id)
		: null;

	return {
		...plainShapeOf(),
		id: newId(),
		name,
		groupId,
		points,
		edges,
		origin: middleOf(box),
		fill: { kind: "solid", color },
		surfaces: hole ? { [surfaceKeyOf(hole)]: null } : {},
		stroke: { ...plainShapeOf().stroke, enabled: false },
	};
};

const paintOf = (
	coloring: TPart["coloring"],
	stops: { offset: number; color: string }[],
	bounds: IBounds,
	box: IBounds,
	from: TVec,
	reach: number,
): TStroke["paint"] => {
	if (stops.length === 1) {
		return { kind: "solid", color: stops[0].color };
	}

	const [width, height] = [bounds.maxX - bounds.minX || 1, bounds.maxY - bounds.minY || 1];
	const share = ([x, y]: TVec): TVec => [(x - bounds.minX) / width, (y - bounds.minY) / height];

	if (coloring === "outward") {
		return {
			kind: "radial",
			stops,
			gradientCenter: share(from),
			gradientRadius: Math.min(Math.max(reach / Math.max(width, height), 0.01), 4),
			span: "shape",
		};
	}

	const [cx, cy] = middleOf(box);
	const [wide, tall] = [box.maxX - box.minX, box.maxY - box.minY];
	const ends: [TVec, TVec] =
		tall > wide
			? [
					[cx - wide * 0.12, box.minY],
					[cx + wide * 0.12, box.maxY],
				]
			: [
					[box.minX, cy - tall * 0.12],
					[box.maxX, cy + tall * 0.12],
				];

	return {
		kind: "linear",
		stops,
		gradientAngle: 0,
		gradientLine: [share(ends[0]), share(ends[1])],
		span: "shape",
	};
};
