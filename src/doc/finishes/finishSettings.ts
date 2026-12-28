import { clamp } from "#/lib/math";

import { type TPattern } from "../patterns/patternSchema";
import { placedListsOf } from "../patterns/settings/itemLists";
import {
	freeIdIn,
	type IItemList,
	type IPictureSize,
	type IPlacedList,
	keptShare,
} from "../patterns/settings/items";
import { type IOwnNumber, type TOwnSetting } from "../patterns/settings/kinds";
import { isRepeating } from "../patterns/shared/repeats";
import { PIXEL_PALETTES } from "../pixels/ramps";
import { type TDoc } from "../schema";

import { CHARACTER_SET_NAMES } from "./asciiCharacters";
import { finestAsciiSize } from "./finishAscii";
import { finestPixelSize } from "./finishPixels";
import {
	FinishLampSchema,
	FinishSchema,
	MOST_FINISHES,
	type TFinish,
	type TFinishKind,
} from "./finishSchema";
import { finestScreenSize } from "./finishScreen";
import { hasSplitMiddle } from "./finishSplit";

/**
 * What a finish is set by, as the settings column shows it: each kind's name, its settings with
 * their ranges, and how one more of it starts. The lamps of a light are a list of their own, which
 * are put on the picture by hand.
 */

type TSettings = Omit<TPattern, "box">;
type TFinishOf<K extends TFinishKind> = Extract<TFinish, { kind: K }>;
export type TLamp = TFinishOf<"light">["lamps"][number];

/** A color of a finish; `auto` says what it is while none is chosen, where it can be left open. */
export interface IFinishColor {
	path: string;
	name: string;
	hint: string;
	auto?: string;
	/** About what Auto looks like, for its swatch. */
	autoColor?: string;
	/** Whether the finish has no use for it as it is, so it isn't shown. */
	isLeftOut?: (finish: TFinish) => boolean;
}

interface IFinishKind<K extends TFinishKind> {
	name: string;
	/** What it does, in a sentence. */
	hint: string;
	settings: TOwnSetting<TFinishOf<K>>[];
	colors: IFinishColor[];
	/** What another throw of its seed deals again, where it goes by one. */
	throws?: string;
	/** One of them in a few words. */
	textOf: (finish: TFinishOf<K>) => string;
	/** What one more starts with, where that isn't how the schema has it. */
	startsWith?: Partial<TFinishOf<K>>;
}

const inPercent = (share: number) => `${Math.round(share * 100)}%`;

type TMore<T> = Partial<Omit<IOwnNumber<T>, "type" | "path" | "name" | "hint">>;

const share = <T>(
	path: string,
	name: string,
	hint: string,
	more: TMore<T> = {},
): IOwnNumber<T> => ({
	type: "number",
	path,
	name,
	hint,
	min: 0,
	max: 100,
	step: 1,
	suffix: "%",
	by: 100,
	...more,
});

const amount = <T>(
	path: string,
	name: string,
	hint: string,
	[min, max, step]: [number, number, number],
	more: TMore<T> = {},
): IOwnNumber<T> => ({ type: "number", path, name, hint, min, max, step, ...more });

const PAPER_COLOR = "The color of the paper that shows where the ink is gone.";

const KINDS: { [K in TFinishKind]: IFinishKind<K> } = {
	ink: {
		name: "One ink",
		hint: "The whole picture in a single ink, thicker or thinner, as if printed in one color.",
		settings: [
			share("strength", "Strength", "How much ink there is where there's most of it."),
			{
				type: "choice",
				path: "prints",
				name: "Prints",
				hint: "Which parts take the ink. Auto leaves what there's most of as paper.",
				options: [
					{ value: "auto", label: "Auto" },
					{ value: "dark", label: "Dark" },
					{ value: "light", label: "Light" },
				],
				thrown: [],
			},
		],
		colors: [
			{ path: "color", name: "Ink color", hint: "The color of the ink where it's thickest." },
			{ path: "paperColor", name: "Paper color", hint: "What shows where there's no ink." },
		],
		textOf: ({ color }) => color,
	},
	grain: {
		name: "Grain",
		hint: "Fine specks in the ink: light ones where the picture is dark, dark ones where it's light.",
		settings: [
			share("strength", "Strength", "How clearly the grain is seen."),
			amount(
				"size",
				"Speck size",
				"How coarse the grain is. It grows with the picture, so it looks the same at every size.",
				[0.5, 8, 0.1],
			),
			share(
				"balance",
				"Dark specks",
				"How much of the grain is dark: 0% is light specks alone, 100% dark ones alone.",
			),
			share(
				"shift",
				"Grain shift",
				"How far the grain has lived on: at 100% it's back where it started.",
				{ min: -200, max: 200, isForMotion: true },
			),
		],
		colors: [],
		textOf: ({ strength }) => inPercent(strength),
	},
	misprint: {
		name: "Misprint",
		hint: "Prints the picture in plates, a color each, a little out of place.",
		settings: [
			amount(
				"shift",
				"Plate shift",
				"How far out of place the plates lie. It grows with the picture.",
				[0, 30, 0.5],
			),
			{
				type: "choice",
				path: "inks",
				name: "Inks",
				hint: "A plate for each of the picture's colors, or three inks that make them all.",
				options: [
					{ value: "own", label: "Its colors" },
					{ value: "three", label: "Three inks" },
				],
				thrown: [],
			},
		],
		colors: [
			{
				path: "paperColor",
				name: "Paper color",
				hint: "What it's printed on, which shows where plates part.",
				auto: "Auto is the picture's own background where that can be paper, else a warm white.",
			},
		],
		throws: "Shuffle plates",
		textOf: ({ shift, inks }) => `${shift} out${inks === "three" ? ", three inks" : ""}`,
	},
	glow: {
		name: "Glow",
		hint: "Light parts of the picture shine softly over what's round them.",
		settings: [
			share("strength", "Strength", "How strongly the light parts shine.", { max: 200 }),
			amount("reach", "Reach", "How far the light spreads.", [4, 240, 2]),
			share(
				"from",
				"Shines from",
				"How light a color has to be to shine: 0% is every color, 100% only white.",
			),
		],
		colors: [],
		textOf: ({ strength }) => inPercent(strength),
	},
	light: {
		name: "Light",
		hint: "Light falls on the picture, and it's darker where none reaches.",
		settings: [
			share("shade", "Shade", "How dark it is where no light reaches."),
			{
				type: "choice",
				path: "texture",
				name: "Shade drawn",
				hint: "Smooth like a shadow, strewn in specks, or in printed dots.",
				options: [
					{ value: "smooth", label: "Smooth" },
					{ value: "specks", label: "Specks" },
					{ value: "dots", label: "Dots" },
				],
				thrown: [],
			},
			amount("textureSize", "Speck size", "How large the specks or dots are.", [1, 12, 0.1], {
				ownerPath: "texture",
				label: "Size",
				isLeftOut: ({ texture }) => texture === "smooth",
			}),
		],
		colors: [{ path: "shadeColor", name: "Shade color", hint: "The color the shade darkens to." }],
		textOf: ({ shade, texture }) =>
			`${inPercent(shade)} shade${texture === "smooth" ? "" : ` in ${texture}`}`,
	},
	wear: {
		name: "Worn ink",
		hint: "Flecks where the ink never took or has worn off, in patches and along the edges.",
		settings: [
			share("amount", "Amount", "How much of the ink is gone."),
			amount("size", "Fleck size", "How large the largest flecks are.", [1, 40, 0.5]),
			share(
				"patchiness",
				"Patchiness",
				"How much the flecks gather in patches: at 0% they lie evenly.",
			),
			share("edges", "Edges", "How much more the picture's edges are worn."),
		],
		colors: [{ path: "color", name: "Paper color", hint: PAPER_COLOR }],
		throws: "Shuffle flecks",
		textOf: ({ amount: gone }) => inPercent(gone),
		startsWith: { amount: 0.25 },
	},
	folds: {
		name: "Folds",
		hint: "The paper has been folded and laid flat again.",
		settings: [
			share("strength", "Strength", "How deep the creases are."),
			amount("columns", "Across", "How many panels it was folded into, across.", [1, 8, 1]),
			amount("rows", "Down", "How many panels it was folded into, down.", [1, 8, 1]),
			share("wear", "Cracks", "How much of the ink has cracked off along the creases."),
		],
		colors: [{ path: "color", name: "Paper color", hint: PAPER_COLOR }],
		throws: "Shuffle cracks",
		textOf: ({ columns, rows }) => `${columns} × ${rows}`,
	},
	screen: {
		name: "Screen",
		hint: "Shows the picture as a screen does from close by, in short upright strokes of light.",
		settings: [
			amount(
				"size",
				"Row height",
				"How high a row of strokes is. It grows with the picture, so it looks the same at every size.",
				[6, 120, 1],
			),
			{
				type: "choice",
				path: "tube",
				name: "Light",
				hint: "Red, green and blue strokes that make every color between them, or strokes of one color.",
				options: [
					{ value: "color", label: "RGB" },
					{ value: "mono", label: "One color" },
				],
				thrown: [],
			},
			share("fringeDrop", "Color drop", "How much lower each color sits than the last.", {
				max: 60,
				isLeftOut: ({ tube }) => tube === "mono",
			}),
			share("brightness", "Brightness", "How bright the screen is set.", { min: -100 }),
			share("contrast", "Contrast", "How far light and dark are parted."),
			share("screenGlow", "Screen glow", "How much the glass glows where the picture is dark."),
			share("halo", "Halo", "How far bright strokes light the glass round them."),
			share("swell", "Swell", "How much longer and wider a bright stroke is than a dim one."),
			share("cellWidth", "Cell width", "How wide a cell of strokes is, next to a row's height.", {
				min: 15,
			}),
			share("stagger", "Stagger", "How much lower every other cell sits: 100% is half a row."),
		],
		colors: [
			{
				path: "tubeColor",
				name: "Light color",
				hint: "The color of the strokes.",
				isLeftOut: (finish) => finish.kind === "screen" && finish.tube === "color",
			},
			{ path: "screenColor", name: "Glass color", hint: "The screen where there's no light." },
		],
		textOf: ({ size, tube }) => `${size} high${tube === "mono" ? ", one color" : ""}`,
	},
	split: {
		name: "Split color",
		hint: "The picture's colors come apart, each a step out of place, and show along its edges.",
		settings: [
			amount(
				"distance",
				"Distance",
				"How far apart the colors lie. It grows with the picture, so it looks the same at every size.",
				[0, 80, 0.5],
			),
			amount("angle", "Angle", "Which way they come apart.", [-180, 180, 1], {
				suffix: "°",
				isLeftOut: ({ distance }) => distance === 0,
			}),
			share("strength", "Strength", "How much of the picture comes apart: the rest stays."),
			amount(
				"copies",
				"Colors",
				"How many colors it comes apart in: 3 are red, green and blue, and more run as a rainbow.",
				[2, 9, 1],
			),
			{
				type: "choice",
				path: "middleColor",
				name: "In place",
				hint: "The color that stays where it is, between the others.",
				options: [
					{ value: "red", label: "Red" },
					{ value: "green", label: "Green" },
					{ value: "blue", label: "Blue" },
				],
				thrown: [],
			},
			share(
				"zoom",
				"Grow",
				"How much larger each color is than the last: more towards the edges.",
				{
					min: -30,
					max: 30,
					step: 0.5,
				},
			),
			amount(
				"turn",
				"Turn",
				"How much further round each color is than the last.",
				[-45, 45, 0.5],
				{
					suffix: "°",
				},
			),
			amount("slant", "Slant", "How much more each color leans than the last.", [-45, 45, 0.5], {
				suffix: "°",
			}),
			share("x", "Across", "Where they're all in place, from the picture's left to its right.", {
				min: -50,
				max: 150,
				isLeftOut: (finish) => !hasSplitMiddle(finish),
			}),
			share("y", "Down", "Where they're all in place, from the picture's top to its bottom.", {
				min: -50,
				max: 150,
				isLeftOut: (finish) => !hasSplitMiddle(finish),
			}),
			share("shift", "Orbit", "How far they've gone round each other: at 100% they're back.", {
				min: -200,
				max: 200,
				isForMotion: true,
				isLeftOut: ({ distance }) => distance === 0,
			}),
		],
		colors: [],
		textOf: ({ distance, copies }) =>
			`${distance} apart${copies === 3 ? "" : `, ${copies} colors`}`,
	},
	pixels: {
		name: "Pixels",
		hint: "Draws the picture in large pixels and few colors, as pixel art is.",
		settings: [
			amount(
				"size",
				"Size",
				"How large a pixel is. It grows with the picture, so it looks the same at every size.",
				[4, 120, 1],
			),
			{
				type: "choice",
				path: "palette",
				name: "Palette",
				hint: "What it's drawn in: colors picked from the picture, those the pattern is set in alone, or a palette of the pixel editor.",
				options: [
					{ value: "own", label: "Picture's own" },
					{ value: "set", label: "Pattern's colors" },
					...PIXEL_PALETTES.map(({ id, name }) => ({ value: id, label: name })),
				],
				thrown: [],
			},
			amount("colorCount", "Color count", "The most colors it's drawn in.", [2, 64, 1], {
				isLeftOut: ({ palette }) => palette !== "own",
			}),
			share(
				"dither",
				"Dither",
				"Makes colors in between of dots of two. Further up, the dots stand out more and fewer colors are left.",
			),
			{
				type: "choice",
				path: "ditherStyle",
				name: "Dither dots",
				hint: "How the dots of a color in between lie.",
				options: [
					{ value: "checks", label: "Checks" },
					{ value: "rows", label: "Rows" },
					{ value: "slants", label: "Slants" },
					{ value: "specks", label: "Specks" },
				],
				thrown: [],
				isLeftOut: ({ dither }) => dither === 0,
			},
			share("brightness", "Brightness", "How light it is all over.", { min: -100 }),
			share("contrast", "Contrast", "How far light and dark are parted.", { min: 20, max: 400 }),
			share("saturation", "Saturation", "How vivid its colors are: at 0% it's gray.", {
				max: 300,
			}),
			share("outline", "Outlines", "Lines along the edges in the picture, the sharpest first."),
			{
				type: "switch",
				path: "isTidied",
				name: "Tidy up",
				hint: "Gives a pixel alone among others their color.",
				thrown: 0,
			},
			{
				type: "choice",
				path: "shape",
				name: "Shape",
				hint: "What each pixel is drawn as.",
				options: [
					{ value: "square", label: "Square" },
					{ value: "circle", label: "Circle" },
					{ value: "diamond", label: "Diamond" },
				],
				thrown: [],
			},
			share("pixelScale", "Scale", "How large a pixel is in its place.", { min: 20 }),
			share("stretch", "Width", "How wide a pixel is, next to its height.", {
				min: 25,
				max: 400,
			}),
			share("relief", "Relief", "How far pixels stand out, lit from the top left.", {
				isLeftOut: ({ shape, pixelScale }) => shape !== "square" || pixelScale < 1,
			}),
			{
				type: "switch",
				path: "isStaggered",
				name: "Brick rows",
				hint: "Moves every other row half a pixel along.",
				thrown: 0,
			},
			share("shift", "Shimmer", "How far its dots have changed places: at 100% they're back.", {
				min: -200,
				max: 200,
				isForMotion: true,
				isLeftOut: ({ dither }) => dither === 0,
			}),
		],
		colors: [
			{
				path: "outlineColor",
				name: "Outline color",
				hint: "The color of the lines along edges.",
				auto: "Auto is the darkest there is.",
				autoColor: "#14141c",
				isLeftOut: (finish) => finish.kind === "pixels" && finish.outline === 0,
			},
			{
				path: "paperColor",
				name: "Paper color",
				hint: "What shows between pixels.",
				auto: "Auto is the picture's own background.",
				isLeftOut: (finish) =>
					finish.kind === "pixels" && finish.shape === "square" && finish.pixelScale >= 1,
			},
		],
		textOf: ({ size }) => `${size} px`,
	},
	ascii: {
		name: "ASCII",
		hint: "Types the picture in characters, with more ink where more of it stands out.",
		settings: [
			amount(
				"size",
				"Size",
				"How tall a character is. It grows with the picture, so it looks the same at every size.",
				[8, 120, 1],
			),
			{
				type: "choice",
				path: "characters",
				name: "Characters",
				hint: "What it's typed with, from a character with little ink to one with much.",
				options: CHARACTER_SET_NAMES,
				thrown: [],
			},
			{
				type: "choice",
				path: "inks",
				name: "Inks",
				hint: "Characters in the picture's own colors, or all of them in one.",
				options: [
					{ value: "own", label: "Its colors" },
					{ value: "one", label: "One ink" },
				],
				thrown: [],
			},
			share("brightness", "Brightness", "How much ink there is all over.", { min: -100 }),
			share("contrast", "Contrast", "How far strong and faint places are parted.", {
				min: 20,
				max: 400,
			}),
			share("fade", "Fade", "How far faint places sink into the paper."),
			share("backlight", "Backlight", "How much of its color each character has behind it."),
			share(
				"edgeStrength",
				"Outlines",
				"Lines along the edges in the picture, the sharpest first, in characters that lean as they do.",
			),
			share("swell", "Swell", "How much larger strong characters are than faint ones.", {
				max: 200,
			}),
			share("unrest", "Strays", "How often a character is lighter or heavier than its place."),
			{
				type: "switch",
				path: "isBold",
				name: "Bold",
				hint: "Heavier characters.",
				thrown: 0,
				isLeftOut: ({ characters }) => ["dots", "blocks"].includes(characters),
			},
			share("characterScale", "Scale", "How large a character is in its place.", {
				min: 30,
				max: 300,
			}),
			share("letterSpacing", "Letter spacing", "How far apart characters are.", {
				min: 50,
				max: 300,
			}),
			share("lineSpacing", "Line spacing", "How far apart lines are.", { min: 40, max: 300 }),
			share("shift", "Retype", "How far it's typed over: at 100% it's back where it started.", {
				min: -200,
				max: 200,
				isForMotion: true,
			}),
		],
		colors: [
			{
				path: "color",
				name: "Ink color",
				hint: "The color of every character.",
				isLeftOut: (finish) => finish.kind === "ascii" && finish.inks === "own",
			},
			{
				path: "paperColor",
				name: "Paper color",
				hint: "What it's typed on.",
				auto: "Auto is the picture's own background.",
			},
		],
		throws: "Shuffle strays",
		textOf: ({ size, inks }) => `${size} high${inks === "one" ? ", one ink" : ""}`,
	},
	glass: {
		name: "Ribbed glass",
		hint: "The picture seen through the ribbed glass of a shower door or an office wall.",
		settings: [
			amount(
				"size",
				"Rib width",
				"How wide a rib is. It grows with the picture, so it looks the same at every size.",
				[8, 400, 1],
			),
			{
				type: "choice",
				path: "shape",
				name: "Ribs",
				hint: "Round ribs with an edge between them, waves that roll on, or flat facets.",
				options: [
					{ value: "round", label: "Round" },
					{ value: "wave", label: "Wave" },
					{ value: "flat", label: "Flat" },
				],
				thrown: [],
			},
			share("bend", "Bend", "How far each rib bends what's behind it. Below 0% it's turned over.", {
				min: -200,
				max: 200,
			}),
			amount("turn", "Angle", "Which way the ribs lie: upright at 0°.", [-90, 90, 1], {
				suffix: "°",
			}),
			amount("softness", "Blur", "How much the glass blurs what's behind it.", [0, 60, 0.5]),
			share("parting", "Color split", "How far red and blue are bent apart, as in thick glass.", {
				isLeftOut: ({ bend }) => bend === 0,
			}),
			share("shine", "Shine", "How bright the light down each rib is."),
			share("shade", "Edge shade", "How dark it is where two ribs meet."),
			share("unevenness", "Uneven ribs", "How much some ribs are wider than others."),
			share("paneStart", "Starts at", "Where the glass starts, of the way across the picture."),
			share("paneEnd", "Ends at", "Where the glass ends, of the way across the picture."),
			share(
				"shift",
				"Rib shift",
				"How far the ribs have moved on: at 100% each is where the next was.",
				{
					min: -400,
					max: 400,
					isForMotion: true,
				},
			),
		],
		colors: [],
		throws: "Shuffle ribs",
		textOf: ({ size, shape }) => `${size} wide, ${shape}`,
	},
};

const FINISH_KINDS = Object.keys(KINDS) as TFinishKind[];

/** A finish's kind, whichever that is. */
const kindOf = (kind: TFinishKind) => KINDS[kind] as unknown as IFinishKind<TFinishKind>;

export const finishNameOf = ({ kind }: Pick<TFinish, "kind">) => KINDS[kind].name;
export const finishTextOf = (finish: TFinish) => kindOf(finish.kind).textOf(finish);
export const finishThrowOf = ({ kind }: TFinish) => KINDS[kind].throws;

/** Why another throw of its seed would change nothing just now. */
export const whyNoFinishThrow = (finish: TFinish) =>
	finish.kind === "glass" && finish.unevenness === 0
		? "The ribs are all alike. Turn up Uneven ribs first."
		: undefined;
export const finishColorsOf = (finish: TFinish) =>
	KINDS[finish.kind].colors.filter((one) => !one.isLeftOut?.(finish));

/**
 * What a finish is set by: those that only move something, where motion is set alone. On a picture
 * of a size, a screen's rows, pixels and typed characters start at the finest there can be on it.
 */
export const finishSettingsOf = (
	finish: TFinish,
	showsMotion: boolean,
	pictureSize?: { width: number; height: number },
): TOwnSetting<TFinish>[] => {
	const all = kindOf(finish.kind).settings.filter((one) => showsMotion || !one.isForMotion);
	const finest =
		pictureSize && finish.kind === "screen"
			? finestScreenSize(finish, pictureSize)
			: pictureSize && finish.kind === "pixels"
				? finestPixelSize(finish, pictureSize)
				: pictureSize && finish.kind === "ascii"
					? finestAsciiSize(finish, pictureSize)
					: 0;
	const shown = all.map((one) =>
		one.type === "number" && one.path === "size" && finest > one.min
			? { ...one, min: finest }
			: one,
	);

	return shown as TOwnSetting<TFinish>[];
};

/** Whether anything in a document has a finish of a kind that shows. */
export const hasFinish = ({ shapes }: Pick<TDoc, "shapes">, kind: TFinish["kind"]) =>
	shapes.some(
		({ finish, isHidden }) =>
			!isHidden && finish?.finishes.some((one) => one.kind === kind && !one.isHidden),
	);

/** What a search finds the finishes by: their names and those of their settings. */
export const FINISH_WORDS = FINISH_KINDS.flatMap((kind) => [
	KINDS[kind].name,
	...KINDS[kind].settings.map(({ name }) => name),
]).join(" ");

export const LAMP_COLORS: IFinishColor[] = [
	{ path: "color", name: "Light color", hint: "The color the light gives what it falls on." },
];

export const LAMP_SETTINGS: TOwnSetting<TLamp>[] = [
	{
		type: "choice",
		path: "shape",
		name: "Shape",
		hint: "A round pool of light, a band across the picture, or the light of a window.",
		options: [
			{ value: "pool", label: "Pool" },
			{ value: "sheen", label: "Band" },
			{ value: "window", label: "Window" },
		],
		thrown: [],
	},
	share("strength", "Strength", "How bright it is.", { max: 200 }),
	share("reach", "Reach", "How far its light goes, of the way from corner to corner.", {
		min: 5,
		max: 200,
	}),
	amount("turn", "Turn", "Which way the band or the window lies.", [-180, 180, 1], {
		suffix: "°",
		isLeftOut: ({ shape }) => shape === "pool",
	}),
	share("x", "Across", "Where it falls, from the picture's left to its right.", {
		min: -50,
		max: 150,
	}),
	share("y", "Down", "Where it falls, from the picture's top to its bottom.", {
		min: -50,
		max: 150,
	}),
];

/** One more finish of a kind: as they start, but another throw than those of its kind there. */
export const newFinish = (finishes: TFinish[], kind: TFinishKind): TFinish => {
	const alike = finishes.filter((one) => one.kind === kind);
	const more: Record<string, unknown> =
		alike.length === 0
			? {}
			: kind === "folds"
				? { columns: 3, rows: 3 }
				: kind === "glow"
					? { reach: 160 }
					: kind === "screen" || kind === "ascii"
						? { size: 60 }
						: kind === "glass"
							? { turn: 90 }
							: kind === "split"
								? { angle: 90 }
								: {};

	return FinishSchema.parse({
		...KINDS[kind].startsWith,
		...more,
		...(kind === "light" && { lamps: [newLamp([])] }),
		...(!["glow", "ink", "screen", "split"].includes(kind) && { seed: alike.length + 1 }),
		id: freeIdIn(finishes, kind),
		kind,
	});
};

/** The finishes, for what adds and removes them. */
export const finishListOf = ({ finishes }: Pick<TSettings, "finishes">): IItemList => ({
	name: "Finish",
	names: "Finishes",
	items: finishes,
	most: MOST_FINISHES,
	adds: FINISH_KINDS.map((value) => ({
		value,
		label: KINDS[value].name,
		hint: KINDS[value].hint,
	})),
	withAdded: (_at, what) => {
		const added = newFinish(finishes, FINISH_KINDS.find((one) => one === what) ?? "grain");

		return { patch: { finishes: [...finishes, added] }, id: added.id };
	},
	without: (id) => ({ finishes: finishes.filter((one) => one.id !== id) }),
});

/** Where lamps go one after the other, each away from those before it. */
const LAMP_SPOTS = [
	[0.3, 0.25],
	[0.75, 0.7],
	[0.78, 0.22],
	[0.22, 0.78],
	[0.5, 0.5],
];

const newLamp = (lamps: TLamp[], at?: { x: number; y: number }): TLamp => {
	const [x, y] = at ? [at.x, at.y] : LAMP_SPOTS[lamps.length % LAMP_SPOTS.length];

	return FinishLampSchema.parse({
		...lamps.at(-1),
		id: freeIdIn(lamps, "l"),
		x: keptShare(clamp(x, -0.5, 1.5)),
		y: keptShare(clamp(y, -0.5, 1.5)),
	});
};

const isLight = (finish: TFinish): finish is TFinishOf<"light"> => finish.kind === "light";

/** A lamp as one of all there are, by a name that's also its place in the finishes. */
export type TPlacedLamp = TLamp & { isPlaced: boolean };

/** Every lamp of every light, in one list. Its `id` is its path in the finishes. */
export const lampsOf = ({ finishes }: Pick<TSettings, "finishes">): TPlacedLamp[] =>
	finishes
		.filter(isLight)
		.flatMap(({ id, lamps }) =>
			lamps.map((lamp) => ({ ...lamp, id: `${id}.lamps.${lamp.id}`, isPlaced: true })),
		);

/** The finishes with their lamps as they are in such a list: those left out of it are gone. */
export const withLamps = (finishes: TFinish[], lamps: TPlacedLamp[]): TFinish[] =>
	finishes.map((finish) => {
		if (!isLight(finish)) {
			return finish;
		}

		const own = `${finish.id}.lamps.`;

		return {
			...finish,
			lamps: lamps
				.filter(({ id }) => id.startsWith(own))
				.map(({ isPlaced: _, ...lamp }) => ({ ...lamp, id: lamp.id.slice(own.length) })),
		};
	});

/** The lamps, to be added and moved on the picture; none where no finish is a light. */
const placedLampsOf = (settings: Pick<TSettings, "finishes">): IPlacedList | null => {
	const { finishes } = settings;
	// One more goes to the light set last.
	const light = finishes.filter(isLight).at(-1);

	if (!light) {
		return null;
	}

	const lamps = lampsOf(settings);
	const withThem = (next: TPlacedLamp[]) => ({ finishes: withLamps(finishes, next) });

	return {
		id: "lamps",
		isOnWhole: true,
		name: "Lamp",
		names: "Lamps",
		items: lamps,
		most: lamps.length - light.lamps.length + 8,
		withAdded: (at) => {
			const added = newLamp(light.lamps, at);

			return {
				patch: {
					finishes: finishes.map((one) =>
						one === light ? { ...light, lamps: [...light.lamps, added] } : one,
					),
				},
				id: `${light.id}.lamps.${added.id}`,
			};
		},
		withMoved: (id, x, y) =>
			withThem(
				lamps.map((one) => (one.id === id ? { ...one, x: keptShare(x), y: keptShare(y) } : one)),
			),
		without: (id) => withThem(lamps.filter((one) => one.id !== id)),
	};
};

/** Where each split that grows, turns or leans has its colors in place, to be moved on the picture. */
const splitMiddlesOf = ({ finishes }: Pick<TSettings, "finishes">): IPlacedList | null => {
	const items = finishes
		.filter((one) => one.kind === "split")
		.filter(hasSplitMiddle)
		.map(({ id, x, y }) => ({ id, x, y }));
	const withMoved = (id: string, x: number, y: number) => ({
		finishes: finishes.map((one) =>
			one.id === id && one.kind === "split" ? { ...one, x: keptShare(x), y: keptShare(y) } : one,
		),
	});

	return items.length === 0
		? null
		: {
				id: "splitMiddles",
				isOnWhole: true,
				name: "Split middle",
				names: "Split middles",
				items,
				most: items.length,
				least: items.length,
				withAdded: () => ({ patch: {}, id: items[0].id }),
				withMoved,
				without: (id) => withMoved(id, 0.5, 0.5),
			};
};

/** All that can be placed on a picture of a size: what its pattern has, and what its finishes have. */
export const allPlacedOf = (settings: TSettings, picture?: IPictureSize): IPlacedList[] => {
	const ofFinishes = isRepeating(settings)
		? []
		: [placedLampsOf(settings), splitMiddlesOf(settings)].filter((one) => one !== null);

	return [...placedListsOf(settings, picture), ...ofFinishes];
};

/** What a setting of a finish is called, by its path: `finishes.grain1.strength` is Grain strength. */
export const finishSettingName = (
	{ finishes = [] }: Partial<Pick<TSettings, "finishes">>,
	path: string,
): string | null => {
	const [list, id, first, lampId, last] = path.split(".");
	const finish = list === "finishes" ? finishes.find((one) => one.id === id) : undefined;

	if (!finish) {
		return null;
	}

	const named = (settings: { path: string; name: string }[], key: string) =>
		(settings.find((one) => one.path === key)?.name ?? key).toLowerCase();

	if (isLight(finish) && first === "lamps") {
		const place = lampsOf({ finishes }).findIndex((one) => path.startsWith(`finishes.${one.id}.`));

		return `Lamp ${place + 1} ${named([...LAMP_SETTINGS, ...LAMP_COLORS], last)}`;
	}

	const { name, settings, colors } = kindOf(finish.kind);
	const key = [first, lampId, last].filter(Boolean).join(".");
	const alike = finishes.filter((one) => one.kind === finish.kind);
	const which = alike.length > 1 ? ` ${alike.indexOf(finish) + 1}` : "";

	return `${name}${which} ${named([...settings, ...colors], key)}`;
};
