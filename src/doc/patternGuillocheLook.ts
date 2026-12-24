import { lightnessOf } from "#/lib/color";
import { clamp } from "#/lib/math";

import type { TPatternOptions } from "./patternParts";
import {
	GuillocheBorderSchema,
	GuillocheFieldSchema,
	GuillocheRibbonSchema,
	GuillocheRosetteSchema,
	MOST_GUILLOCHE,
	type TPattern,
} from "./schema";

/**
 * What a guilloche is given: the parts each style is composed of, what's added to one and where it
 * goes, what dragging its handles does, and what a random throw makes.
 */

type TGuilloche = TPattern["guilloche"];
export type TRosette = TGuilloche["rosettes"][number];
export type TRibbon = TGuilloche["ribbons"][number];
export type TBorder = TGuilloche["borders"][number];
export type TField = TGuilloche["fields"][number];
type TParts = Pick<TGuilloche, "fields" | "ribbons" | "rosettes" | "borders">;
type TThrown = Omit<TPatternOptions, "box">;

type TInput<T> = Partial<Omit<T, "inks">> & { id: string; inks?: number[] };
const inked = <T extends { id: string; inks?: number[] }>({ inks = [], ...rest }: T) => ({
	...rest,
	inks: inks.map((tone, i) => ({ id: `i${i + 1}`, tone })),
});
const field = (one: TInput<TField>) => GuillocheFieldSchema.parse(inked(one));
const rosette = (one: TInput<TRosette>) => GuillocheRosetteSchema.parse(inked(one));
const ribbon = (one: TInput<TRibbon>) => GuillocheRibbonSchema.parse(inked(one));
const border = (one: TInput<TBorder>) => GuillocheBorderSchema.parse(inked(one));

const through = (...places: [number, number][]) =>
	places.map(([x, y], i) => ({ id: `p${i + 1}`, x: hundredths(x), y: hundredths(y) }));

/** The same places with each drawn towards those beside it, so a composed ribbon bends gently. */
const softlyThrough = (...places: [number, number][]) =>
	through(
		...places.map((place, i): [number, number] => {
			const [before, after] = [places[i - 1], places[i + 1]];
			const between = (k: 0 | 1) =>
				before && after ? (before[k] + 4 * place[k] + after[k]) / 6 : place[k];
			return [between(0), between(1)];
		}),
	);

const hundredths = (value: number) => Math.round(value * 100) / 100;
const thousandths = (value: number) => Math.round(value * 1000) / 1000;

/** What a composition asks for each of its choices: how it usually is, or a throw. */
interface IDeal {
	/** A number, usually the first, thrown between the other two. */
	share: (usual: number, low: number, high: number) => number;
	/** One of several, usually the first. */
	pick: <T>(items: readonly T[]) => T;
	/** Whether something is so, usually as said, thrown so often. */
	often: (usual: boolean, chance: number) => boolean;
}

const USUAL: IDeal = {
	share: (usual) => usual,
	pick: ([first]) => first,
	often: (usual) => usual,
};

const thrownBy = (random: () => number): IDeal => ({
	share: (_, low, high) => hundredths(low + random() * (high - low)),
	pick: (items) => items[Math.floor(random() * items.length)],
	often: (_, chance) => random() < chance,
});

const PETAL_COUNTS = [12, 8, 9, 10, 14, 16, 18] as const;

/** What each style is composed of. */
const COMPOSED: Record<string, (deal: IDeal) => TParts> = {
	banknote: ({ share, pick, often }) => {
		const isMirrored = often(false, 0.5);
		const across = (x: number) => (isMirrored ? 1 - x : x);
		const places: [number, number][] = [
			[-0.1, 0.64],
			[0.2, share(0.36, 0.3, 0.44)],
			[0.45, share(0.6, 0.55, 0.7)],
			[0.72, 0.46],
			[1.12, 0.56],
		];
		return {
			fields: [
				field({
					id: "f1",
					design: pick(["silk", "silk", "moire", "waves"]),
					coloring: "across",
					strength: share(0.34, 0.24, 0.4),
					waveLength: share(1.1, 0.7, 1.4),
					density: 0.8,
				}),
			],
			ribbons: often(true, 0.75)
				? [
						ribbon({
							id: "n1",
							design: pick(["chain", "chain", "scallops", "loops"]),
							width: share(0.34, 0.24, 0.4),
							waveLength: share(1.9, 1.4, 2.4),
							coloring: "across",
							strength: 0.75,
							points: softlyThrough(...places.map(([x, y]): [number, number] => [across(x), y])),
						}),
					]
				: [],
			rosettes: [
				rosette({
					id: "r1",
					x: thousandths(across(0.67)),
					size: share(0.84, 0.76, 0.86),
					design: pick(["lace", "lace", "lace", "petals", "star"]),
					petalCount: pick(PETAL_COUNTS),
					coloring: "rings",
					inks: often(false, 0.4) ? [1, 0.5, 0] : [],
				}),
				rosette({
					id: "r2",
					x: thousandths(across(0.2)),
					size: share(0.32, 0.26, 0.4),
					design: pick(["bloom", "loops", "lace", "star"]),
					petalCount: pick([8, 10, 12]),
					coloring: "rings",
					inks: [1, 0],
				}),
			],
			borders: [
				border({
					id: "b1",
					design: pick(["braid", "braid", "grain", "chain"]),
					width: 0.036,
					inset: 0.04,
					waveLength: 2,
					coloring: "rings",
					cornerRoundness: share(0.02, 0, 0.12),
					clearsOutside: true,
				}),
			],
		};
	},
	medallion: ({ share, pick, often }) => {
		const petalCount = pick([12, 8, 10, 14, 16, 18]);
		const design = pick(["petals", "lace", "star", "petals", "loops"] as const);
		const hole = share(0.32, 0.26, 0.36);
		const x = often(false, 0.35) ? pick([0.5, 0.32, 0.68]) : 0.5;
		return {
			fields: often(false, 0.35)
				? [
						field({
							id: "f1",
							design: pick(["waves", "net", "silk"]),
							strength: 0.16,
							coloring: "across",
						}),
					]
				: [],
			ribbons: [],
			rosettes: [
				rosette({
					id: "r1",
					x,
					size: share(2.3, 1.9, 2.5),
					design: pick(["bloom", "star", "petals"]),
					petalCount,
					hole: 0.3,
					density: 0.5,
					strength: share(0.2, 0.14, 0.26),
					coloring: "outward",
				}),
				rosette({
					id: "r2",
					x,
					size: share(0.96, 0.86, 1.04),
					design,
					petalCount,
					hole,
					coloring: design === "lace" ? "rings" : "outward",
					inks: often(false, 0.5) ? [1, 0.5, 0] : [],
				}),
				rosette({
					id: "r3",
					x,
					size: hundredths(hole * 0.88),
					design: pick(["lace", "bloom", "star"]),
					petalCount,
					hole: 0.24,
					coloring: "rings",
					inks: [1, 0.5, 0],
				}),
			],
			borders: [],
		};
	},
	certificate: ({ share, pick, often }) => {
		const hasCorners = often(true, 0.7);
		const [near, far] = [0.085, 0.915];
		const corner = {
			size: share(0.25, 0.2, 0.28),
			design: pick(["lace", "star", "bloom", "loops"] as const),
			petalCount: pick([8, 10, 12]),
			inks: [1, 0, 0.5],
		};
		return {
			fields: [
				field({
					id: "f1",
					design: pick(["waves", "net", "silk", "moire", "basket"]),
					coloring: "across",
					strength: share(0.24, 0.16, 0.3),
					waveLength: share(0.7, 0.4, 1),
				}),
			],
			ribbons: [],
			rosettes: hasCorners
				? (
						[
							[near, 0.151],
							[far, 0.151],
							[far, 0.849],
							[near, 0.849],
						] as const
					).map(([x, y], i) => rosette({ id: `r${i + 1}`, x, y, coloring: "rings", ...corner }))
				: [rosette({ id: "r1", coloring: "rings", ...corner, size: 0.4, strength: 0.5 })],
			borders: [
				border({
					id: "b1",
					design: pick(["scallops", "chain", "loops", "braid"]),
					width: share(0.1, 0.08, 0.13),
					inset: 0.07,
					waveLength: share(1, 0.8, 1.4),
					coloring: "rings",
					cornerRoundness: hasCorners ? 0 : 0.15,
					clearsOutside: often(true, 0.8),
				}),
				border({
					id: "b2",
					design: "braid",
					width: 0.022,
					inset: 0.215,
					coloring: "rings",
					inks: [1, 0],
					cornerRoundness: hasCorners ? 0 : 0.05,
				}),
			],
		};
	},
	dial: ({ share, pick, often }) => ({
		fields: [],
		ribbons: [],
		rosettes: [
			rosette({
				id: "r1",
				size: 2.36,
				design: "wheel",
				petalCount: pick([24, 20, 30, 36]),
				hole: 0.04,
				coloring: "rings",
				inks: pick([[0, 1, 0.5], [1, 0, 0.5], []]),
			}),
			...(often(true, 0.8)
				? [
						rosette({
							id: "r2",
							y: 0.72,
							size: share(0.32, 0.26, 0.34),
							design: "wheel",
							petalCount: pick([8, 10, 12]),
							hole: 0.06,
							coloring: "rings",
							inks: [1, 0.5],
						}),
					]
				: []),
		],
		borders: [],
	}),
	waves: ({ share, pick, often }) => {
		const isFlipped = often(false, 0.5);
		const down = (y: number) => (isFlipped ? 1 - y : y);
		return {
			fields: [],
			ribbons: [
				ribbon({
					id: "n1",
					design: pick(["scallops", "chain", "braid"]),
					width: share(0.7, 0.5, 0.8),
					waveLength: share(1.5, 1.1, 1.9),
					coloring: "across",
					isBacked: false,
					points: softlyThrough(
						[-0.1, down(share(0.3, 0.2, 0.4))],
						[0.3, down(share(0.5, 0.4, 0.6))],
						[0.65, down(0.3)],
						[1.12, down(share(0.6, 0.4, 0.7))],
					),
				}),
				ribbon({
					id: "n2",
					design: pick(["chain", "scallops"]),
					width: share(0.5, 0.36, 0.6),
					waveLength: share(1.7, 1.3, 2.2),
					coloring: "across",
					inks: [1, 0.5, 0],
					isBacked: false,
					points: softlyThrough(
						[-0.1, down(share(0.85, 0.7, 0.9))],
						[0.3, down(0.55)],
						[0.6, down(share(0.75, 0.65, 0.85))],
						[1.12, down(share(0.35, 0.25, 0.5))],
					),
				}),
			],
			rosettes: [],
			borders: [],
		};
	},
	lace: ({ share, pick, often }) => {
		const isMirrored = often(false, 0.5);
		const across = (x: number) => thousandths(isMirrored ? 1 - x : x);
		return {
			fields: [],
			ribbons: [],
			rosettes: [
				rosette({
					id: "r1",
					x: across(share(0.16, 0.1, 0.24)),
					y: share(0.86, 0.7, 0.95),
					size: share(1.5, 1.3, 1.7),
					design: pick(["lace", "lace", "star", "petals"]),
					petalCount: pick([18, 16, 20, 24]),
					coloring: "rings",
				}),
				rosette({
					id: "r2",
					x: across(share(0.86, 0.78, 0.92)),
					y: share(0.12, 0.05, 0.25),
					size: share(1.1, 0.9, 1.25),
					design: pick(["loops", "bloom", "lace"]),
					petalCount: pick([16, 12, 14]),
					coloring: "rings",
					inks: [0.5, 1, 0],
				}),
				rosette({
					id: "r3",
					x: across(share(0.61, 0.56, 0.68)),
					y: share(0.74, 0.68, 0.82),
					size: share(0.5, 0.36, 0.56),
					design: pick(["star", "petals", "bloom", "lace"]),
					petalCount: pick([12, 8, 10, 16]),
					coloring: "rings",
					inks: [1, 0],
				}),
			],
			borders: [],
		};
	},
};

/** The parts a style starts with. */
export const partsOfStyle = (variant: string): TParts =>
	(COMPOSED[variant] ?? COMPOSED.banknote)(USUAL);

const PART_LISTS = ["fields", "ribbons", "rosettes", "borders"] as const;
/** Whether anyone put a part in it or changed one. */
export const hasPlacedParts = (guilloche: TGuilloche) =>
	PART_LISTS.some((list) => guilloche[list].some((one) => one.isPlaced));

/** What the id of a part someone added starts with, where a style's own start with another letter. */
export const ADDED = "a";
const isAdded = ({ id }: { id: string }) => id.startsWith(ADDED);

/** Another style: the parts it's composed of, with what someone added to the last still over them. */
export const withGuillocheStyle = <T extends TThrown>(settings: T, variant: string): T => {
	const { guilloche } = settings;
	const parts = partsOfStyle(variant);
	const withAdded = <TItem extends { id: string }>(
		dealt: TItem[],
		before: TItem[],
		most: number,
	): TItem[] => [...dealt, ...before.filter(isAdded).slice(0, most - dealt.length)];
	return {
		...settings,
		variant,
		guilloche: {
			...guilloche,
			fields: withAdded(parts.fields, guilloche.fields, MOST_GUILLOCHE.fields),
			ribbons: withAdded(parts.ribbons, guilloche.ribbons, MOST_GUILLOCHE.ribbons),
			rosettes: withAdded(parts.rosettes, guilloche.rosettes, MOST_GUILLOCHE.rosettes),
			borders: withAdded(parts.borders, guilloche.borders, MOST_GUILLOCHE.borders),
		},
	};
};

const STYLES = ["banknote", "medallion", "certificate", "dial", "waves", "lace"] as const;

/** A throw composed as one: a style, its parts moved about within what looks good, and its colors. */
export const guillocheLook = <T extends TThrown>(
	thrown: T,
	sets: { colors: string[] }[],
	random: () => number,
): T => {
	const deal = thrownBy(random);
	const variant = deal.pick(STYLES);
	const parts = COMPOSED[variant](deal);
	// A dial has the most lines, and swelling ones take twice the drawing.
	const isSwelling = variant !== "dial" && deal.often(false, 0.2);
	const isDial = variant === "dial";
	// A dial is metal: pale lines on a dark ground, which paper would wash out.
	const dark = sets.filter(({ colors }) => lightnessOf(colors[0]) < 0.5);
	const suited = isDial && dark.length > 0 ? dark : sets;
	const isOfOwn = suited.length > 0 && (isDial || deal.often(true, 0.9));
	const own = deal.pick(suited.length > 0 ? suited : [{ colors: thrown.colors }]).colors;
	return {
		...thrown,
		variant,
		colors: isOfOwn ? own : thrown.colors,
		size: deal.pick([6, 7, 7, 8]),
		lineWidth: isSwelling ? 1.6 : deal.pick([0.8, 0.9, 1]),
		lineStyle: "solid",
		guilloche: { ...thrown.guilloche, ...parts, swell: isSwelling ? 0.8 : 0 },
	};
};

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

const roomiest = (there: { x: number; y: number }[]) => {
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

/** Another rosette, at a place or where the others leave room for it, in the inks the last wasn't first in. */
export const newRosette = (
	{ rosettes }: TGuilloche,
	id: string,
	design = "lace",
	at?: { x: number; y: number },
): TRosette => {
	const [x, y] = at ? [at.x, at.y] : roomiest(rosettes);
	const isTurned = rosettes.length % 2 === 1;
	return GuillocheRosetteSchema.parse({
		id,
		design,
		x: thousandths(x),
		y: thousandths(y),
		size: design === "wheel" ? 0.4 : 0.45,
		petalCount: design === "wheel" ? 10 : 12,
		coloring: "rings",
		inks: inked({ id, inks: isTurned ? [1, 0.5, 0] : [] }).inks,
		isPlaced: true,
	});
};

/** Another ribbon, through a place or under the last, from side to side. */
export const newRibbon = (
	{ ribbons }: TGuilloche,
	id: string,
	design = "chain",
	at?: { x: number; y: number },
): TRibbon => {
	const [x, y] = at ? [at.x, at.y] : [0.35, [0.5, 0.25, 0.75][ribbons.length % 3]];
	const kept = (value: number) => clamp(value, 0.05, 0.95);
	const near = clamp(x, 0.15, 0.6);
	return ribbon({
		id,
		design: design as TRibbon["design"],
		width: 0.22,
		waveLength: 1.8,
		coloring: "across",
		points: through(
			[-0.05, kept(y + 0.12)],
			[near, y],
			[near + 0.3, kept(y + 0.1)],
			[1.05, kept(y - 0.1)],
		),
		isPlaced: true,
	});
};

/** Another border, inside those there are or outside them where there's more room. */
export const newBorder = ({ borders }: TGuilloche, id: string, design = "braid"): TBorder => {
	const innermost = Math.max(0, ...borders.map(({ inset, width }) => inset + width));
	return border({
		id,
		design: design as TBorder["design"],
		width: borders.length > 0 ? 0.04 : 0.07,
		inset: innermost > 0.36 ? 0.01 : hundredths(innermost + (borders.length > 0 ? 0.02 : 0.04)),
		coloring: "rings",
		cornerRoundness: borders.at(-1)?.cornerRoundness ?? 0.1,
		inks: borders.length % 2 === 1 ? [1, 0] : [],
		isPlaced: true,
	});
};

/** Another field: across the last one, so both can be told apart. */
export const newField = ({ fields }: TGuilloche, id: string, design = "silk"): TField => {
	const last = fields.at(-1);
	return field({
		id,
		design: design as TField["design"],
		angle: last ? (last.angle >= 90 ? last.angle - 90 : last.angle + 90) : 0,
		coloring: "across",
		strength: last ? Math.max(last.strength, 0.25) : 0.35,
		isPlaced: true,
	});
};

interface ISize {
	width: number;
	height: number;
}

/** How large a rosette is drawn from its middle, as a share of its reach: where its handle is. */
const HANDLE_AT = 0.62;

/** Where a rosette's handle for its size is, down a picture of a size: towards where there's room. */
export const rosetteTipIn = ({ y, size }: TRosette, { width, height }: ISize) => {
	const off = (HANDLE_AT * size * Math.min(width, height)) / 2 / height;
	return clamp(y < 0.5 ? y + off : y - off, 0.02, 0.98);
};

/** A rosette whose handle was dragged there. */
export const withRosetteTip = (one: TRosette, { width, height }: ISize, tip: number): TRosette => {
	const reach = (Math.abs(tip - one.y) * height) / HANDLE_AT;
	const size = clamp(hundredths((reach * 2) / Math.min(width, height)), 0.05, 4);
	return { ...one, size, isPlaced: true };
};

/** Past here a ribbon's place is taken to be off the picture, so its end isn't seen. */
const AT_EDGE = 0.012;
const OFF_EDGE = 0.05;

/** A ribbon's place as its handle shows it: one off the picture is on its edge. */
export const ribbonHandleAt = ({ x, y }: { x: number; y: number }) => ({
	x: clamp(x, 0, 1),
	y: clamp(y, 0, 1),
});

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

/** A ribbon with one of its places moved. */
export const withRibbonPlace = (one: TRibbon, pointId: string, x: number, y: number): TRibbon => {
	const past = (value: number) =>
		value <= AT_EDGE ? -OFF_EDGE : value >= 1 - AT_EDGE ? 1 + OFF_EDGE : thousandths(value);
	return {
		...one,
		points: one.points.map((point) =>
			point.id === pointId ? { ...point, x: past(x), y: past(y) } : point,
		),
		isPlaced: true,
	};
};

/** Where a ribbon's handle for its width is, over or under one of its places. */
export const ribbonTipIn = (one: TRibbon, y: number, { width, height }: ISize) => {
	const off = (one.width * Math.min(width, height)) / 2 / height;
	return clamp(y < 0.5 ? y + off : y - off, 0.02, 0.98);
};

export const withRibbonTip = (
	one: TRibbon,
	y: number,
	{ width, height }: ISize,
	tip: number,
): TRibbon => ({
	...one,
	width: clamp(hundredths((Math.abs(tip - y) * height * 2) / Math.min(width, height)), 0.02, 1),
	isPlaced: true,
});
