import {
	ENGRAVING_FORM_KINDS,
	EngravingFoldSchema,
	EngravingFormSchema,
	EngravingHatchSchema,
	EngravingLightSchema,
	EngravingSchema,
} from "#/doc/patterns/engraving/engravingSchema";
import { clamp, seededRandom, type TVec } from "#/lib/math";

import type { TPatternOptions } from "../shared/parts";

/**
 * What an Engraving is given: what stands in each style and how it's lit, where one more thing
 * goes, where Shuffle deals what nobody placed, and what a random throw makes.
 */

type TEngraving = TPatternOptions["engraving"];
export type TEngravingForm = TEngraving["forms"][number];
export type TEngravingLight = TEngraving["lights"][number];
export type TEngravingHatch = TEngraving["hatches"][number];
export type TEngravingFold = TEngraving["folds"][number];
type TThrown = Omit<TPatternOptions, "box">;

/** Its styles that are out of doors: a sky with its light in it, and no cloth. */
export const hasSky = (variant: string) => variant === "clouds" || variant === "sea";

/**
 * What moves in each style as it flows, and only that: beside something still, a line that shifts
 * is seen as a line and not as the thing it lies on.
 */
export const movesOf = (variant: string): "sky" | "forms" | "cloth" | "light" => {
	if (hasSky(variant)) {
		return "sky";
	}

	if (variant === "knots" || variant === "rings") {
		return "forms";
	}

	return variant === "drapery" ? "cloth" : "light";
};

const FORM_NAMES: Record<TEngravingForm["kind"], string> = {
	ball: "Ball",
	ring: "Ring",
	shell: "Shell",
	knot: "Knot",
	cloud: "Cloud",
};

export const formNameOf = ({ kind }: Pick<TEngravingForm, "kind">) => FORM_NAMES[kind];

/** What can be added, by what its button says. */
export const FORM_ADDS = ENGRAVING_FORM_KINDS.map((value) => ({
	value,
	label: FORM_NAMES[value],
}));

const hundredths = (value: number) => Math.round(value * 100) / 100;
const thousandths = (value: number) => Math.round(value * 1000) / 1000;

/** What an engraving is made of before it's thrown or placed: things, lights, folds, a horizon. */
type TComposition = Pick<TEngraving, "forms" | "lights" | "folds" | "horizon">;

type TPlaced = [
	kind: TEngravingForm["kind"],
	x: number,
	y: number,
	size: number,
	more?: Partial<Pick<TEngravingForm, "links" | "flatness" | "turn" | "tilt">>,
];

/** Things and where they stand, for a picture wider than it's tall, some of each style's. */
const ARRANGEMENTS: Record<string, TPlaced[][]> = {
	spheres: [
		[
			["ball", 0.36, 0.5, 0.62],
			["ball", 0.7, 0.62, 0.36],
			["ball", 0.82, 0.26, 0.2],
			["ball", 0.13, 0.78, 0.16],
		],
		[
			["ball", 0.6, 0.54, 0.7],
			["ball", 0.24, 0.6, 0.34],
			["ball", 0.3, 0.2, 0.15],
		],
		[
			["ball", 0.5, 0.5, 0.52],
			["ball", 0.22, 0.34, 0.26],
			["ball", 0.79, 0.7, 0.32],
			["ball", 0.8, 0.24, 0.14],
			["ball", 0.24, 0.8, 0.18],
		],
		[
			["ball", 0.33, 0.48, 0.5],
			["ball", 0.68, 0.5, 0.5],
		],
	],
	shells: [
		[["shell", 0.5, 0.5, 0.84]],
		[
			["shell", 0.36, 0.48, 0.72],
			["shell", 0.77, 0.66, 0.36],
		],
		[
			["shell", 0.62, 0.52, 0.76],
			["shell", 0.22, 0.32, 0.3],
			["shell", 0.24, 0.76, 0.22],
		],
		// A still life.
		[
			["shell", 0.6, 0.53, 0.74],
			["ball", 0.24, 0.42, 0.42],
			["knot", 0.3, 0.8, 0.3],
			["ball", 0.88, 0.8, 0.16],
		],
	],
	knots: [
		[["knot", 0.5, 0.5, 0.86]],
		[
			["knot", 0.4, 0.5, 0.78],
			["ball", 0.8, 0.66, 0.22],
		],
		[
			["knot", 0.62, 0.48, 0.8],
			["shell", 0.22, 0.66, 0.42],
			["ball", 0.3, 0.24, 0.2],
		],
	],
	rings: [
		[["ring", 0.5, 0.5, 1.5, { links: 3, turn: -16, tilt: 8 }]],
		[
			["ring", 0.46, 0.5, 1.14, { links: 2, turn: 24, tilt: 14 }],
			["ball", 0.87, 0.3, 0.2],
		],
		[["ring", 0.5, 0.46, 2, { links: 6, turn: -14, tilt: 0 }]],
		[
			["ring", 0.38, 0.5, 0.74],
			["ball", 0.38, 0.5, 0.28],
			["ball", 0.77, 0.64, 0.3],
		],
		[
			["ring", 0.42, 0.66, 1.3, { links: 5, turn: 6, tilt: 6 }],
			["ball", 0.74, 0.3, 0.38],
			["shell", 0.26, 0.24, 0.32],
		],
	],
	clouds: [
		[
			["cloud", 0.19, 0.62, 0.58],
			["cloud", 0.8, 0.55, 0.52],
			["cloud", 0.42, 0.88, 0.76],
			["cloud", 0.95, 0.88, 0.7],
			["cloud", 0.74, 0.15, 0.24],
		],
		[
			["cloud", 0.7, 0.68, 0.86],
			["cloud", 0.16, 0.86, 0.66],
			["cloud", 0.2, 0.3, 0.34],
		],
		[
			["cloud", 0.1, 0.4, 0.46],
			["cloud", 0.3, 0.8, 0.8],
			["cloud", 0.88, 0.74, 0.7],
			["cloud", 0.9, 0.22, 0.28],
		],
	],
	sea: [
		[
			["cloud", 0.8, 0.25, 0.62, { flatness: 0.8 }],
			["cloud", 0.6, 0.35, 0.3, { flatness: 0.9 }],
		],
		[
			["cloud", 0.16, 0.24, 0.7, { flatness: 0.75 }],
			["cloud", 0.88, 0.33, 0.4, { flatness: 0.9 }],
		],
		[],
	],
};

/** Where the light in the sky is, by the arrangement it's with. */
const SKY_LIGHTS: Record<string, TVec[]> = {
	clouds: [
		[0.5, 0.38],
		[0.4, 0.34],
		[0.58, 0.36],
	],
	sea: [
		[0.38, 0.26],
		[0.58, 0.28],
		[0.5, 0.3],
	],
};

/** Which arrangement a style starts with, and how far a throw may move and size what's in it. */
const compositionOf = (variant: string, place: number, random: (() => number) | null) => {
	const arrangements = ARRANGEMENTS[variant] ?? [[]];
	const at = place % arrangements.length;
	const isMirrored = random !== null && random() < 0.5;
	const by = (most: number) => (random ? (random() * 2 - 1) * most : 0);
	const across = (x: number) => thousandths(isMirrored ? 1 - x : x);
	const forms = arrangements[at].map(([kind, x, y, size, more], i) =>
		EngravingFormSchema.parse({
			id: `o${i + 1}`,
			kind,
			x: clamp(across(x + by(0.02)), 0, 1),
			y: clamp(thousandths(y + by(0.03)), 0, 1),
			size: Math.min(hundredths(size * (1 + by(0.08))), 2),
			...turnOf(kind, by),
			...more,
			...(more?.turn !== undefined && { turn: Math.round(more.turn + by(8)) }),
		}),
	);
	const [sx, sy] = SKY_LIGHTS[variant]?.[at] ?? [0.2, 0.05];
	const light = hasSky(variant)
		? { x: across(sx), y: sy, height: variant === "sea" ? 0.25 : 0.12 }
		: { x: thousandths(0.2 + by(0.1)), y: thousandths(0.05 + by(0.05)) };
	const swell = 0.92 + by(0.16);
	const lean = isMirrored ? -1 : 1;
	const folds = {
		drapery: [{ angle: 12 + by(26), size: 0.26 + by(0.06) }],
		// A long swell, one that runs across it, and a little chop over both.
		sea: [
			{ angle: lean * (8 + by(8)), size: swell, depth: 1, wander: 0.35 },
			{ angle: lean * (-26 + by(8)), size: swell * 0.52, depth: 0.38, wander: 0.5 },
			{ angle: lean * (44 + by(12)), size: swell * 0.24, depth: 0.24, wander: 0.6 },
		],
	}[variant] ?? [{ angle: 12 + by(30), size: 0.5, depth: 0.25 }];

	return {
		forms,
		lights: [EngravingLightSchema.parse({ id: "l1", ...light })],
		folds: folds.map((fold, i) =>
			EngravingFoldSchema.parse({
				...fold,
				id: `f${i + 1}`,
				angle: Math.round(fold.angle),
				size: hundredths(fold.size),
			}),
		),
		horizon: variant === "sea" ? hundredths(0.42 + by(0.05)) : 0.42,
	} satisfies TComposition;
};

/** How each kind of thing lies when it's put somewhere: turned to look its best by a light from the left. */
const turnOf = (kind: TEngravingForm["kind"], by: (most: number) => number) => {
	const turned = {
		ball: { turn: -18 + by(20), tilt: -20 },
		ring: { turn: -24 + by(30), tilt: 38 },
		shell: { turn: -160 + by(16), tilt: 20 },
		knot: { turn: 12 + by(50), tilt: 18 },
		cloud: { turn: 0, tilt: 0 },
	}[kind];

	return { turn: Math.round(turned.turn), tilt: turned.tilt };
};

/** What nobody placed or changed of a list goes, and what's given takes its place; else it stays. */
const unlessPlaced = <T extends { isPlaced: boolean }>(there: T[], next: T[]) =>
	there.some((one) => one.isPlaced) ? there : next;

const withComposition = (engraving: TEngraving, made: TComposition): TEngraving => ({
	...engraving,
	forms: unlessPlaced(engraving.forms, made.forms),
	lights: unlessPlaced(engraving.lights, made.lights),
	folds: unlessPlaced(engraving.folds, made.folds),
	horizon: made.horizon,
});

/** Another style, and what stands in it, how it's lit and what it lies on, where nobody chose that. */
export const withEngravingStyle = <T extends TThrown>(settings: T, variant: string): T => ({
	...settings,
	variant,
	engraving: withComposition(settings.engraving, compositionOf(variant, 0, null)),
});

/** What a style has in it where a link names the style alone. */
export const startingCompositionOf = (variant: string): TComposition =>
	compositionOf(variant, 0, null);

/** An Engraving's things and light where its seed puts them, but for those someone placed. */
export const withEngravingDealt = <T extends TThrown>(settings: T): T => {
	const random = seededRandom(settings.seed * 7919 + 29);
	const place = Math.floor(random() * 60);

	return {
		...settings,
		engraving: withComposition(settings.engraving, compositionOf(settings.variant, place, random)),
	};
};

/** Where one more goes when it isn't put anywhere: the first of these with room for it. */
const NEXT_PLACES: TVec[] = [
	[0.78, 0.3],
	[0.24, 0.72],
	[0.8, 0.76],
	[0.2, 0.26],
	[0.5, 0.5],
	[0.5, 0.84],
	[0.5, 0.16],
	[0.92, 0.52],
	[0.08, 0.5],
];

/** Another thing, at a place or where the others leave the most room for it. */
export const newForm = (
	{ variant, engraving }: Pick<TPatternOptions, "variant" | "engraving">,
	id: string,
	what = hasSky(variant) ? "cloud" : "ball",
	at?: TVec,
): TEngravingForm => {
	const { forms } = engraving;
	const kind = ENGRAVING_FORM_KINDS.find((one) => one === what) ?? "ball";
	// As in a picture wider than it's tall, from its edge to the next one's.
	const roomAt = ([x, y]: TVec) =>
		Math.min(...forms.map((one) => Math.hypot((one.x - x) * 1.6, one.y - y) - one.size / 2), 0.5);
	const [x, y] =
		at ?? NEXT_PLACES.reduce((best, place) => (roomAt(place) > roomAt(best) + 0.04 ? place : best));

	return EngravingFormSchema.parse({
		id,
		kind,
		x: thousandths(x),
		y: thousandths(y),
		size: hundredths(clamp(roomAt([x, y]) * 1.7, 0.18, forms.length === 0 ? 0.6 : 0.42)),
		...turnOf(kind, () => 0),
		isPlaced: true,
	});
};

/** Another light: over on the other side from the first, and weaker, so forms keep their shape. */
export const newLight = (lights: TEngravingLight[], id: string, at?: TVec): TEngravingLight => {
	const first = lights[0];
	const [x, y] =
		at ?? (first ? [clamp(1 - first.x, 0.1, 0.9), clamp(0.9 - first.y, 0.1, 0.9)] : [0.2, 0.1]);

	return EngravingLightSchema.parse({
		id,
		x: thousandths(x),
		y: thousandths(y),
		height: first?.height,
		strength: first ? 0.6 : 1,
		isPlaced: true,
	});
};

/** The angles further layings of lines cross at, none like another. */
const NEXT_ANGLES = [0, 58, -52, 24, -24, 82];

/** One more laying of lines over the rest, into the dark. */
export const newHatch = (hatches: TEngravingHatch[], id: string): TEngravingHatch => {
	const angle =
		NEXT_ANGLES.find((one) => hatches.every((other) => Math.abs(other.angle - one) > 8)) ?? 40;

	return EngravingHatchSchema.parse({
		id,
		angle,
		weight: hatches.length === 0 ? 0.56 : 0.36,
		startsAt: hatches.length === 0 ? 0.05 : 0.3,
		tone: hatches.at(-1)?.tone,
		isPlaced: true,
	});
};

/** Folds across those there are, about half as wide. */
export const newFold = (folds: TEngravingFold[], id: string): TEngravingFold => {
	const last = folds.at(-1);

	return EngravingFoldSchema.parse({
		id,
		angle: last ? (last.angle > 0 ? last.angle - 64 : last.angle + 64) : 12,
		size: hundredths(clamp((last?.size ?? 0.4) * 0.6, 0.05, 2)),
		depth: 0.6,
		isPlaced: true,
	});
};

/** How far from a light its handle for its height is, as a share of that height. */
const LIGHT_HANDLE = 0.2;

interface IPictureSize {
	width: number;
	height: number;
}

/** Where a light's handle for its height is, down a picture of a size. */
export const lightTipIn = (
	{ y, height }: TEngravingLight,
	{ width, height: tall }: IPictureSize,
) => {
	const off = (LIGHT_HANDLE * height * Math.min(width, tall)) / tall;

	return y < 0.5 ? y + off : y - off;
};

/** A light whose handle was dragged there. */
export const withLightTip = (
	light: TEngravingLight,
	{ width, height: tall }: IPictureSize,
	tip: number,
): TEngravingLight => ({
	...light,
	height: clamp(
		hundredths((Math.abs(tip - light.y) * tall) / Math.min(width, tall) / LIGHT_HANDLE),
		0.05,
		3,
	),
	isPlaced: true,
});

/** What's in its small picture where it's picked: one ball, large. */
export const PICTURED_ENGRAVING = EngravingSchema.parse({
	forms: [{ id: "o1", x: 0.46, y: 0.47, size: 0.86, turn: -18, tilt: -20 }],
	folds: [],
});

/** The styles as often as each is thrown. */
const THROWN_STYLES = [
	...["drapery", "drapery", "spheres", "spheres", "spheres"],
	...["shells", "shells", "knots", "rings", "rings", "clouds", "clouds", "clouds", "sea", "sea"],
];

/** A throw with what's in it, its light and its inks picked to go together. */
export const engravingLook = <T extends TThrown>(
	thrown: T,
	sets: { colors: string[] }[],
	random: () => number,
): T => {
	const pick = <TItem>(items: readonly TItem[]) => items[Math.floor(random() * items.length)];
	const colors = random() < 0.92 && sets.length > 0 ? pick(sets).colors : thrown.colors;

	return withEngravingDealt({ ...thrown, variant: pick(THROWN_STYLES), colors });
};
