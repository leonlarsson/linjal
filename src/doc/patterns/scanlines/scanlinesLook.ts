import { type TPattern } from "#/doc/patterns/patternSchema";
import {
	MOST_SCANLINES_PICTURES,
	MOST_SCANLINES_STROKES,
	SCANLINES_PICTURES,
	ScanlinesPictureSchema,
	ScanlinesSchema,
} from "#/doc/patterns/scanlines/scanlineSchema";
import { parseColor, toHex } from "#/lib/color";
import { clamp, seededRandom } from "#/lib/math";

import type { TPatternOptions } from "../shared/parts";

import type { TScanlinesPicture } from "./scanlinePictures";

/**
 * What Scanlines is given: what each style has on its screen and how that's drawn, what one more
 * picture is like, and what a random throw makes.
 */

type TScanlines = TPattern["scanlines"];
type TWanted = Partial<Omit<TScanlinesPicture, "id">>;

const thousandths = (value: number) => Math.round(value * 1000) / 1000;

/** What a style is dealt by. */
const throwsOf = (seed: number) => {
	const random = seededRandom(seed);
	const between = (from: number, to: number) => thousandths(from + random() * (to - from));
	const whole = (from: number, to: number) => Math.floor(from + random() * (to - from + 1));
	const pick = <T>(items: readonly T[]) => items[Math.floor(random() * items.length)];
	const chance = (share: number) => random() < share;

	return { between, whole, pick, chance };
};

type TThrows = ReturnType<typeof throwsOf>;
/**
 * What a style deals. It isn't told the colors, or another set of them would deal other pictures:
 * what's lit in some of them says so by their places (`inks`).
 */
type TDeals = (throws: TThrows) => TWanted[];

/** Two of three colors' light at once, which is bright where one alone would be dim. */
const TWO_INKS = [
	[1, 2],
	[2, 3],
	[1, 3],
];
/** The color of what's set off from the rest. */
const ACCENT = [3];

/** Two lights on one spot. */
const lightsOver = (one: string, other: string) => {
	const [a, b] = [parseColor(one), parseColor(other)];
	const both = (x: number, y: number) => Math.min(x + y, 255);

	return toHex({ r: both(a.r, b.r), g: both(a.g, b.g), b: both(a.b, b.b), a: 1 });
};

const lumaOf = (color: string) => {
	const { r, g, b } = parseColor(color);

	return r * 0.3 + g * 0.59 + b * 0.11;
};

/**
 * Colors any kind takes as a screen does: the one that stands out most against the ground is its
 * light, since a dim first one would leave most of it dull, and the one that does least hangs
 * under that.
 */
export const lightsFrom = ([ground, ...rest]: string[]): string[] => {
	const outOf = (color: string) => Math.abs(lumaOf(color) - lumaOf(ground));
	const byLight = [...rest].sort((one, other) => outOf(other) - outOf(one));
	const [first, last] = [byLight[0], byLight.length > 2 ? byLight.at(-1) : undefined];

	return [
		ground,
		...byLight.slice(0, 1),
		...(last ? [last] : []),
		...rest.filter((color) => color !== first && color !== last),
	];
};

/** What a picture's light looks like, for the panel to show. */
export const lightColorOf = (
	{ color, inks }: Pick<TScanlinesPicture, "color" | "inks">,
	{ colors, scanlines }: Pick<TPatternOptions, "colors" | "scanlines">,
) => {
	const own = colors.slice(1);
	const isOver = scanlines.strokeLayout === "over";
	const lit = inks.flatMap((ink) => own[ink - 1] ?? []);
	const lights = lit.length > 0 ? (isOver ? lit.slice(-1) : lit) : isOver ? own.slice(0, 1) : own;

	return color ?? (lights.length > 0 ? lights.reduce(lightsOver) : colors[0]);
};

const LETTERS = "ABCDEFGHJKLMNOPQRSTUVWXYZ0123456789";

/** A clock left on: what a screen shows when there's nothing else. */
const clockOf = ({ between, whole }: TThrows): TWanted => ({
	picture: "clock",
	size: between(0.34, 0.42),
	hour: whole(0, 23),
	minute: whole(0, 59),
});

/** One thing as large as the screen. */
const largeOne: TDeals = ({ between, whole, pick, chance }) => {
	const inks = chance(0.3) ? pick(TWO_INKS) : [];
	const [x, y] = [between(0.42, 0.58), between(0.46, 0.54)];
	const at = { x, y, inks };
	const large: TWanted = pick<() => TWanted>([
		() => ({
			picture: "cross",
			size: between(0.82, 1.25),
			thickness: between(0.5, 0.8),
			angle: pick([0, 45, 45, whole(18, 40)]),
		}),
		// So large that its edges cut it.
		() => ({ picture: "letter", size: between(1.35, 1.7), letter: pick([...LETTERS]) }),
		() => ({ picture: "heart", size: between(0.78, 0.95) }),
		() => ({
			picture: "star",
			size: between(0.95, 1.25),
			count: whole(4, 6),
			thickness: between(0.3, 0.5),
		}),
		() => ({ picture: "ring", size: between(0.85, 1.2), thickness: between(0.45, 0.75) }),
		() => ({
			picture: "polygon",
			count: 3,
			size: between(0.95, 1.2),
			thickness: pick([1, between(0.36, 0.5)]),
		}),
		() => ({
			picture: "slashes",
			size: 1.1,
			stretch: 1.9,
			count: whole(5, 8),
			angle: pick([28, -28, 40]),
		}),
		() => ({ picture: "ball", size: between(0.85, 1.1) }),
	])();
	// Behind something in fewer colors, more of them would be all that's seen.
	const behind: TWanted[] =
		inks.length === 0 && chance(0.5)
			? [
					{
						picture: "waves",
						size: 1,
						count: whole(2, 4),
						strength: between(0.24, 0.42),
						thickness: between(0.5, 0.8),
						angle: whole(-30, 30),
						inks: chance(0.6) ? pick(TWO_INKS) : [],
					},
				]
			: [];

	return [...behind, { ...large, ...at }];
};

/** A view far out, its shading broken into dots. */
const dotted: TDeals = (throws) => {
	const { between, whole, pick, chance } = throws;
	const accent = chance(0.55) ? ACCENT : [];
	const stars: TWanted = {
		picture: "stars",
		size: 2,
		count: whole(3, 7),
		thickness: between(0, 0.15),
		x: between(0.3, 0.7),
		y: between(0.35, 0.6),
	};

	return pick<() => TWanted[]>([
		// A planet, and a small one that passes it.
		() => [
			stars,
			{ picture: "ball", size: between(0.68, 0.92), x: between(0.4, 0.6), y: between(0.46, 0.56) },
			{
				picture: "ball",
				size: between(0.12, 0.24),
				x: pick([between(0.16, 0.24), between(0.76, 0.84)]),
				y: between(0.2, 0.36),
				inks: accent,
			},
		],
		// Evening over hills.
		() => [
			{ picture: "ramp", size: 1.05, count: 1, thickness: 0.22, y: 0.42, strength: 0.42 },
			{
				picture: "sun",
				size: between(0.5, 0.72),
				y: between(0.42, 0.5),
				x: between(0.34, 0.66),
				count: whole(5, 8),
				inks: accent,
			},
			{
				picture: "hills",
				y: between(0.74, 0.84),
				size: between(0.4, 0.56),
				count: whole(2, 3),
				thickness: between(0.2, 0.5),
			},
		],
		() => [
			{ ...stars, count: whole(5, 9) },
			{
				picture: "moon",
				size: between(0.36, 0.56),
				x: pick([between(0.24, 0.36), between(0.64, 0.76)]),
				y: between(0.3, 0.4),
				thickness: between(0.1, 0.5),
				angle: whole(-40, 10),
				inks: accent,
			},
			{
				picture: "hills",
				y: between(0.72, 0.8),
				size: between(0.44, 0.66),
				count: whole(3, 4),
				thickness: between(0.3, 0.6),
			},
		],
		() => [
			{
				picture: "waves",
				size: between(0.9, 1.2),
				count: whole(3, 7),
				angle: whole(-50, 50),
				thickness: between(0.6, 1),
			},
			...(accent.length > 0
				? [
						{
							picture: "ring" as const,
							size: between(0.6, 0.8),
							thickness: 0.3,
							strength: -1,
						},
					]
				: []),
		],
		() => [
			{
				picture: "spiral",
				size: between(1, 1.7),
				count: whole(1, 3),
				thickness: between(0.4, 0.7),
				x: between(0.35, 0.65),
			},
		],
		() => [
			{ ...stars, count: whole(4, 8) },
			{ ...clockOf(throws), y: 0.42, fade: pick([0.8, -0.8, 0]), inks: accent },
			{ picture: "hills", y: 0.84, size: 0.4, count: 2, thickness: 0.4 },
		],
	])();
};

/** Lines of light, a row high. */
const wired: TDeals = ({ between, whole, pick, chance }) => {
	return pick<() => TWanted[]>([
		() => [
			{
				picture: "boxes",
				size: between(0.86, 1),
				stretch: between(1.5, 1.75),
				count: pick([9, 12, 16, 16, 20, 25]),
				angle: whole(12, 78),
				y: 0.56,
			},
			...(chance(0.7)
				? [
						{
							picture: "moon" as const,
							size: between(0.12, 0.2),
							x: pick([between(0.1, 0.2), between(0.8, 0.9)]),
							y: between(0.14, 0.26),
							inks: ACCENT,
						},
					]
				: []),
		],
		() => [
			{ picture: "stars", size: 2.2, count: whole(3, 6), thickness: 0.05 },
			{
				picture: "globe",
				size: between(0.74, 0.92),
				count: whole(6, 9),
				angle: whole(-24, 24),
				x: between(0.42, 0.58),
			},
		],
		() => [
			{ picture: "stars", size: 2, count: whole(2, 4), y: 0.3, thickness: 0 },
			{
				picture: "sun",
				size: between(0.52, 0.72),
				y: between(0.38, 0.46),
				count: whole(6, 9),
				inks: ACCENT,
			},
			{ picture: "floor", y: between(0.6, 0.68), size: 1.5, count: whole(9, 14) },
		],
		() => [
			{
				picture: "tunnel",
				size: between(1.5, 2),
				stretch: between(1.2, 1.7),
				count: whole(8, 14),
				thickness: pick([0.5, between(0.6, 1), between(0, 0.4)]),
				x: between(0.4, 0.6),
			},
		],
		() => [
			{
				picture: "grid",
				size: 0.86,
				stretch: 1.62,
				count: 8,
				strength: 0.3,
				thickness: 0,
				pace: 0,
			},
			{
				picture: "trace",
				size: between(0.6, 0.78),
				stretch: between(1.7, 2.2),
				count: whole(5, 11),
				thickness: 0.7,
			},
			{
				picture: "trace",
				size: between(0.3, 0.5),
				stretch: between(1.8, 2.3),
				count: whole(3, 7),
				strength: 0.7,
				pace: 2,
				inks: ACCENT,
			},
		],
		() => [
			{
				picture: "boxes",
				count: 1,
				size: between(0.7, 0.84),
				angle: whole(15, 60),
				thickness: 0.8,
			},
			{
				picture: "boxes",
				count: 1,
				size: between(0.26, 0.36),
				angle: whole(15, 60),
				inks: ACCENT,
				pace: -2,
			},
		],
	])();
};

/** Lights that lie over each other, each its own color where they don't. */
const mixed: TDeals = ({ between, whole, pick, chance }) => {
	if (chance(0.45)) {
		return pick<() => TWanted[]>([
			() => [
				{
					picture: "sun",
					size: between(0.66, 0.84),
					y: between(0.4, 0.48),
					count: whole(4, 6),
					inks: pick([[1], [1], [1, 3], []]),
				},
				// One range, and full: in rows as coarse as these the lines of more would tangle.
				{
					picture: "hills",
					y: between(0.78, 0.86),
					size: between(0.4, 0.6),
					count: 1,
					thickness: between(0.8, 1),
					inks: [2, 3],
				},
			],
			() => [
				{
					picture: "waves",
					size: 1,
					count: whole(3, 5),
					angle: whole(-40, 40),
					thickness: between(0.5, 0.9),
					inks: [1, 2],
				},
				{
					picture: "waves",
					size: 1.2,
					count: whole(2, 4),
					angle: whole(20, 90),
					thickness: between(0.4, 0.8),
					inks: [3],
					pace: -1,
				},
			],
			() => [
				{
					picture: "spiral",
					size: between(1.1, 1.8),
					count: whole(2, 3),
					inks: pick([...TWO_INKS, []]),
				},
				{ picture: "ball", size: between(0.3, 0.44), inks: [1] },
			],
		])();
	}

	const what = pick(["ball", "ring", "polygon", "ball"] as const);
	const turned = whole(0, 119);
	const apart = between(0.19, 0.25);

	return [1, 2, 3].map((ink, i): TWanted => {
		const angle = ((turned + i * 120) / 180) * Math.PI;

		return {
			picture: what === "ball" ? "polygon" : what,
			// Of so many corners it's round.
			count: what === "polygon" ? 3 : 40,
			thickness: what === "ring" ? 0.5 : 1,
			size: between(0.7, 0.8),
			x: thousandths(0.5 + Math.cos(angle) * apart * 0.62),
			y: thousandths(0.5 + Math.sin(angle) * apart),
			angle: what === "polygon" ? whole(0, 120) : 0,
			inks: [ink],
			addsLight: true,
		};
	});
};

/** A picture on its way down the screen. */
const rolled: TDeals = (throws) => {
	const { between, whole, pick, chance } = throws;
	const inks = chance(0.4) ? pick(TWO_INKS) : [];

	return pick<() => TWanted[]>([
		() => [
			{
				picture: "waves",
				size: between(0.9, 1.1),
				count: whole(3, 6),
				angle: whole(-70, 70),
				thickness: between(0.5, 0.9),
				inks,
			},
		],
		() => [
			{
				...clockOf(throws),
				inks,
			},
		],
		() => [
			{
				picture: "ball",
				size: between(0.74, 0.92),
				x: between(0.4, 0.6),
				thickness: 0.3,
				inks,
			},
		],
		() => [
			{
				picture: "tunnel",
				size: between(1.4, 1.8),
				stretch: 1.4,
				count: whole(5, 8),
				thickness: between(0.5, 1),
				inks,
			},
		],
	])();
};

/** A picture that doesn't quite come through. */
const torn: TDeals = ({ between, whole, chance, pick }) => {
	const inks = chance(0.4) ? pick(TWO_INKS) : [];

	return pick<() => TWanted[]>([
		() => [
			{ picture: "bars", size: 1.05, stretch: 3, count: 8, strength: 0.95 },
			...(chance(0.5)
				? [
						{
							picture: "ring" as const,
							size: between(0.6, 0.8),
							thickness: 0.2,
							strength: -0.9,
						},
					]
				: []),
		],
		() => [
			{
				picture: "cross",
				size: between(0.8, 0.95),
				thickness: between(0.5, 0.8),
				angle: 45,
				inks,
			},
		],
		() => [
			{
				picture: "sun",
				size: between(0.76, 0.92),
				count: whole(5, 8),
				inks,
			},
		],
		() => [{ picture: "heart", size: between(0.76, 0.9), inks }],
	])();
};

/** How a style's screen is: what a throw and another style bring along. */
interface IRoom {
	size: number;
	colors: string[];
	screen: Partial<TScanlines>;
}

interface IStyle extends IRoom {
	deals: TDeals;
	/** Sizes a throw picks from: a cell of a small one is a whole number of px wide. */
	sizes: number[];
}

const TUBE = ["#040406", "#ff2a1c", "#34f56e", "#2430ff"];
const WHITE = ["#050508", "#dfe7ff", "#1a20e0", "#ff4130"];

/** Whatever a style's room can say, as it is where a style leaves it out. */
const PLAIN = ScanlinesSchema.parse({});

const STYLES = {
	closeup: {
		deals: largeOne,
		size: 100,
		sizes: [70, 80, 90, 100, 100, 120, 140],
		colors: TUBE,
		screen: {},
	},
	dots: {
		deals: dotted,
		size: 12,
		sizes: [12, 12, 12, 15, 15, 18],
		colors: WHITE,
		screen: {
			strokeLayout: "over",
			cellWidth: 0.333,
			fringeDrop: 0.3,
			pixelWidth: 3,
			ditherStrength: 1,
			screenGlow: 0,
			softness: 1,
			edgeFade: 0,
		},
	},
	wireframe: {
		deals: wired,
		size: 12,
		sizes: [12, 12, 12, 15],
		colors: WHITE,
		screen: {
			strokeLayout: "over",
			cellWidth: 0.333,
			fringeDrop: 0.3,
			screenGlow: 0,
			softness: 1.2,
			edgeFade: 0,
		},
	},
	slot: {
		deals: mixed,
		size: 40,
		sizes: [30, 40, 40, 50, 60],
		colors: TUBE,
		screen: {
			stagger: 1,
			strokeWidth: 1.1,
			cellWidth: 0.4,
			fringeDrop: 0.08,
			screenGlow: 0.03,
			softness: 1,
		},
	},
	rolling: {
		deals: rolled,
		size: 30,
		sizes: [24, 30, 30, 40],
		colors: TUBE,
		screen: {
			screenGlow: 0.05,
			bands: [{ id: "b1", y: 0.62, height: 0.42, strength: 0.6, pace: 1, isPlaced: false }],
			ghosts: [
				{ id: "g1", x: 0.035, y: 0, lag: 0.02, strength: 0.4, isPlaced: false },
				{ id: "g2", x: 0.07, y: 0, lag: 0.04, strength: 0.18, isPlaced: false },
			],
		},
	},
	torn: {
		deals: torn,
		size: 24,
		sizes: [20, 24, 24, 30],
		colors: TUBE,
		screen: {
			screenGlow: 0.03,
			noiseStrength: 0.12,
			faults: [
				{
					...{ id: "f1", y: 0.3, height: 0.16, slide: 0.1, tear: 0.35, lostStroke: 0, pace: 1 },
					isPlaced: false,
				},
				{
					...{ id: "f2", y: 0.64, height: 0.08, slide: -0.16, tear: 0.9, lostStroke: 2, pace: 2 },
					isPlaced: false,
				},
			],
		},
	},
} satisfies Record<string, IStyle>;

type TStyle = keyof typeof STYLES;

const styleOf = (variant: string): IStyle => STYLES[variant as TStyle] ?? STYLES.closeup;

const screenOfStyle = (variant: string): TScanlines => ({
	...PLAIN,
	...styleOf(variant).screen,
});

/** What a style brings along, where a link names the style alone. */
export const roomOfScanlines = (variant: string): Partial<TScanlines> => styleOf(variant).screen;

const isAlike = (one: unknown, other: unknown) => JSON.stringify(one) === JSON.stringify(other);

type TThrown = Omit<TPatternOptions, "box">;

/** Another style, with whatever it brings along where nobody changed what the last one brought. */
export const withScanlinesStyle = <T extends TThrown>(settings: T, variant: string): T => {
	const [last, next] = [screenOfStyle(settings.variant), screenOfStyle(variant)];
	const own = { ...settings.scanlines };

	for (const key of Object.keys(PLAIN) as (keyof TScanlines)[]) {
		if (isAlike(own[key], last[key])) {
			Object.assign(own, { [key]: next[key] });
		}
	}

	const [before, after] = [styleOf(settings.variant), styleOf(variant)];

	return {
		...settings,
		variant,
		size: settings.size === before.size ? after.size : settings.size,
		colors: isAlike(settings.colors, before.colors) ? after.colors : settings.colors,
		scanlines: own,
	};
};

/** What the pictures are dealt by. */
type TDealtBy = Pick<TPatternOptions, "seed" | "variant" | "scanlines">;

/** The pictures a seed puts on. */
export const dealtPictures = (settings: TDealtBy): TScanlinesPicture[] =>
	styleOf(settings.variant)
		.deals(throwsOf(settings.seed * 7919 + 47))
		.slice(0, MOST_SCANLINES_PICTURES)
		.map((picture, i) => ScanlinesPictureSchema.parse({ ...picture, id: `p${i + 1}` }));

/** What's on the screen: somebody's own, or what the seed deals. */
export const picturesIn = (settings: TDealtBy): TScanlinesPicture[] =>
	settings.scanlines.dealsPictures ? dealtPictures(settings) : settings.scanlines.pictures;

/** How many times over everything on the screen is drawn at the most, ghosts and all. */
const MOST_LAID = 72;

/** How many ghosts show over so many pictures, each of which every ghost lays again. */
export const ghostsShownWith = (pictureCount: number) =>
	Math.max(Math.floor(MOST_LAID / Math.max(pictureCount, 1)) - 1, 0);

export type TScanlinesStroke = TScanlines["strokes"][number];

/** The strokes of a cell: somebody's own, or one of each color, or two where one hangs under another. */
export const strokesIn = ({
	colors,
	scanlines: { strokes, strokeLayout, fringeDrop },
}: Pick<TPatternOptions, "colors" | "scanlines">): TScanlinesStroke[] => {
	if (strokes.length > 0) {
		return strokes;
	}

	const own = Math.max(colors.length - 1, 1);
	const isBeside = strokeLayout === "beside";
	const count = Math.min(own, isBeside ? MOST_SCANLINES_STROKES : 2);

	return Array.from({ length: count }, (_, i) => ({
		id: `s${i + 1}`,
		color: null,
		x: isBeside ? thousandths((i + 0.5) / count) : 0.5,
		// Of three, the one in the middle is a little wider than those beside it.
		width: thousandths(
			isBeside ? (count === 1 ? 0.62 : i % 3 === 1 ? 0.98 : 0.92) / count : 0.72 + i * 0.04,
		),
		drop: thousandths(i * fringeDrop),
		strength: 1,
	}));
};

const PICTURE_NAMES: Record<TScanlinesPicture["picture"], string> = {
	sun: "Sun",
	moon: "Moon",
	ball: "Ball",
	ring: "Ring",
	globe: "Globe",
	cross: "Cross",
	polygon: "Polygon",
	star: "Star",
	heart: "Heart",
	letter: "Letter",
	spiral: "Spiral",
	tunnel: "Tunnel",
	boxes: "Boxes",
	floor: "Floor",
	hills: "Hills",
	trace: "Trace",
	waves: "Waves",
	ramp: "Fade",
	bars: "Color bars",
	slashes: "Slashes",
	stars: "Stars",
	clock: "Clock",
	grid: "Grid",
};

export const pictureNameOf = ({ picture }: Pick<TScanlinesPicture, "picture">) =>
	PICTURE_NAMES[picture];

/** What can be added, by what its button says. */
export const SCANLINES_ADDS = SCANLINES_PICTURES.map((value) => ({
	value,
	label: PICTURE_NAMES[value],
}));

/** What each picture is like when it's put on by hand. */
const NEW_PICTURES: Partial<Record<TScanlinesPicture["picture"], TWanted>> = {
	polygon: { count: 3, thickness: 0.3 },
	star: { count: 5, thickness: 0.4 },
	globe: { count: 7 },
	tunnel: { count: 9, size: 1.5, stretch: 1.5 },
	floor: { count: 10, size: 1.5, y: 0.6 },
	hills: { count: 3, y: 0.75, size: 0.5 },
	trace: { count: 6, size: 0.5, stretch: 2 },
	waves: { count: 4, size: 1 },
	ramp: { count: 1, size: 1 },
	bars: { count: 8, size: 1, stretch: 2 },
	slashes: { count: 6, size: 0.6, stretch: 2, angle: 28 },
	stars: { count: 5, size: 2, thickness: 0.1 },
	spiral: { count: 2, size: 1 },
	clock: { size: 0.36, hour: 12, minute: 0 },
	grid: { count: 8, size: 0.9, stretch: 1.6, strength: 0.4, thickness: 0 },
	boxes: { count: 9, size: 0.9, stretch: 1.6, angle: 30 },
};

/** One more picture, at a place or in the middle. */
export const newPicture = (settings: TDealtBy, id: string, what?: string): TScanlinesPicture => {
	const picture = SCANLINES_PICTURES.find((one) => one === what) ?? "ring";
	const count = picturesIn(settings).length;

	return ScanlinesPictureSchema.parse({
		size: 0.5,
		...NEW_PICTURES[picture],
		id,
		picture,
		// The first is in every stroke's light, and those after it take a color each.
		inks: count === 0 ? [] : [(count % 3) + 1],
	});
};

/** What's in its small picture where it's picked. */
export const PICTURED_SCANLINES = ScanlinesSchema.parse({
	dealsPictures: false,
	pictures: [{ id: "p1", picture: "cross", size: 1, thickness: 0.6, angle: 45 }],
	screenGlow: 0.1,
	halo: 0,
	edgeFade: 0,
});

/** The styles as often as each is thrown. */
const THROWN_STYLES: TStyle[] = [
	...(["closeup", "closeup", "closeup", "closeup", "dots", "dots", "dots"] as const),
	...(["wireframe", "wireframe", "wireframe", "slot", "slot", "rolling", "rolling"] as const),
	"torn",
];

/** A throw with its screen, its colors and what's on it picked to go together. */
export const scanlinesLook = <T extends TThrown>(
	thrown: T,
	sets: { colors: string[] }[],
	random: () => number,
): T => {
	const { between, pick, chance } = throwsOf(Math.floor(random() * 1e9));
	const variant = pick(THROWN_STYLES);
	const { sizes, colors: own, screen: brought } = styleOf(variant);
	// Red with green hanging under it is brown: those three go side by side.
	const suited =
		brought.strokeLayout === "over" ? sets.filter(({ colors }) => !isAlike(colors, TUBE)) : sets;
	const screen = screenOfStyle(variant);
	const colors = chance(0.42) || suited.length === 0 ? own : pick(suited).colors;

	return {
		...thrown,
		variant,
		colors,
		size: pick(sizes),
		scanlines: {
			...thrown.scanlines,
			...styleOf(variant).screen,
			bands: screen.bands.map((band) => ({
				...band,
				y: between(0.3, 1),
				height: between(0.25, 0.6),
				strength: between(0.35, 0.75),
			})),
			faults: screen.faults.map((fault) => ({
				...fault,
				y: clamp(fault.y + between(-0.16, 0.16), 0, 1),
				height: between(0.05, 0.22),
				slide: between(0.05, 0.2) * (chance(0.5) ? 1 : -1),
				tear: between(0.2, 1),
			})),
		},
	};
};
