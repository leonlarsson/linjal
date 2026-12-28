import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import {
	MOST_SCANLINES_BANDS,
	MOST_SCANLINES_PICTURES,
	MOST_SCANLINES_STROKES,
	ScanlinesGhostSchema,
	ScanlinesStrokeSchema,
} from "#/doc/patterns/scanlines/scanlineSchema";
import { clamp, thousandths } from "#/lib/math";
import type { ISize } from "#/lib/size";

import { freeIdIn, type IItemList, type IPlacedList, percent } from "../settings/items";
import type { IOwnGroup, TOwnSetting } from "../settings/kinds";

import { isSolid, type TScanlinesPicture } from "./scanlinePictures";
import {
	ghostsShownWith,
	newPicture,
	pictureNameOf,
	SCANLINES_ADDS,
	strokesIn,
	type TScanlinesStroke,
} from "./scanlinesAdded";
import { picturesIn } from "./scanlinesStyles";

type TScanlinesBand = TPatternSettings["scanlines"]["bands"][number];

type TScanlinesFault = TPatternSettings["scanlines"]["faults"][number];

type TScanlinesGhost = TPatternSettings["scanlines"]["ghosts"][number];

const noPixels = ({ scanlines }: TPatternSettings) =>
	scanlines.pixelWidth < 0.5 ? "Turn up Pixel width first." : null;

export const SCANLINES_GROUPS: IOwnGroup[] = [
	{
		id: "scanlines-strokes",
		title: "Strokes of light",
		keywords: "scanlines phosphor triad mask cell subpixel rgb tube crt fringe",
		settings: [
			{
				type: "choice",
				path: "scanlines.strokeLayout",
				name: "Strokes",
				hint: "Each color a stroke of its own beside the others, or one color with the next hanging out under it.",
				options: [
					{ value: "beside", label: "Side by side" },
					{ value: "over", label: "One under another" },
				],
				thrown: [],
			},
			percent(
				"scanlines.fringeDrop",
				"Color drop",
				"How much lower each color sits than the last, so the last one shows under everything.",
				{
					max: 60,
					whyOff: (settings) =>
						settings.scanlines.strokes.length > 0
							? "Each stroke in the list has a drop of its own."
							: strokesIn(settings).length < 2
								? "There's one color only."
								: null,
				},
			),
			percent("scanlines.strokeWidth", "Stroke width", "How wide strokes are.", {
				min: 30,
				max: 200,
				thrown: [100, 118],
				moods: { loud: 1 },
			}),
			percent(
				"scanlines.strokeLength",
				"Stroke length",
				"How long strokes are. Past 100% a bright one reaches into the next row.",
				{ min: 30, max: 160, thrown: [92, 106] },
			),
			percent(
				"scanlines.swell",
				"Swelling",
				"How much wider and longer a bright stroke is than a dim one.",
			),
			percent("scanlines.cellWidth", "Cell width", "How wide a cell is, next to a row's height.", {
				min: 12,
				max: 150,
			}),
			percent(
				"scanlines.stagger",
				"Stagger",
				"How much lower every other cell sits: at 100% by half a row.",
			),
		],
	},
	{
		id: "scanlines-light",
		title: "Light",
		keywords: "scanlines brightness contrast glow bloom halation exposure",
		settings: [
			percent("scanlines.brightness", "Brightness", "How bright the picture is.", {
				min: -100,
				thrown: [0, 18],
				moods: { light: 1 },
			}),
			percent("scanlines.contrast", "Contrast", "How far apart dark and light are.", {
				thrown: [45, 60],
				moods: { loud: 1 },
			}),
			percent(
				"scanlines.screenGlow",
				"Screen glow",
				"How much every stroke glows where nothing is on the screen.",
				{ moods: { busy: 1 } },
			),
			percent("scanlines.heat", "Hot middles", "How pale the middle of a bright stroke gets.", {
				thrown: [20, 50],
			}),
			percent(
				"scanlines.tipFade",
				"Soft ends",
				"How dark strokes get towards their ends and sides.",
			),
			percent("scanlines.halo", "Halo", "How far bright strokes light the glass round them.", {
				thrown: [30, 50],
			}),
			{
				type: "number",
				path: "scanlines.lightSteps",
				name: "Light steps",
				hint: "How many steps of brightness strokes come in.",
				min: 2,
				max: 16,
				step: 1,
			},
			percent(
				"scanlines.edgeFade",
				"Dark edges",
				"How much darker the screen is towards its corners.",
				{ thrown: [0, 40], thrownOften: 0.4 },
			),
			percent("scanlines.bulge", "Bulge", "How far the glass bulges, like an old tube's.", {
				thrown: [30, 80],
				thrownOften: 0.12,
			}),
		],
	},
	{
		id: "scanlines-pixels",
		title: "Picture",
		keywords: "scanlines pixels dither dots resolution soft sharp blur",
		settings: [
			{
				type: "number",
				path: "scanlines.pixelWidth",
				name: "Pixel width",
				hint: "How many cells wide a pixel of the picture is. At 0 it's as fine as the cells are.",
				min: 0,
				max: 12,
				step: 1,
				suffix: "×",
			},
			percent(
				"scanlines.ditherStrength",
				"Dither",
				"How much of the shading is broken into pixels that are lit or not.",
				{ whyOff: noPixels },
			),
			{
				type: "number",
				path: "scanlines.softness",
				name: "Softness",
				hint: "How many cells it takes the light to come on or go off along a row.",
				min: 0,
				max: 6,
				step: 0.1,
				suffix: "×",
				thrown: [0.8, 1.6],
				moods: { loud: -1 },
			},
			percent("scanlines.noiseStrength", "Static", "How much snow there is over the picture.", {
				moods: { wild: 1 },
			}),
			percent(
				"scanlines.flickerStrength",
				"Uneven rows",
				"How unevenly rows are lit. Flicker, under Motion, changes which.",
				{ moods: { wild: 1 } },
			),
		],
	},
	{
		id: "scanlines-motion",
		title: "Rolling and flicker",
		keywords: "scanlines roll flicker fault static motion",
		settings: [
			percent("scanlines.rollShift", "Roll", "How far bands of light have gone down the screen.", {
				isForMotion: true,
				whyOff: ({ scanlines }) => (scanlines.bands.length === 0 ? "Add a band first." : null),
			}),
			percent("scanlines.faultShift", "Faults' way", "How far faults have gone down the screen.", {
				isForMotion: true,
				whyOff: ({ scanlines }) => (scanlines.faults.length === 0 ? "Add a fault first." : null),
			}),
			percent("scanlines.flickerShift", "Flicker", "How far static and uneven rows have changed.", {
				isForMotion: true,
				whyOff: ({ scanlines }) =>
					scanlines.noiseStrength === 0 && scanlines.flickerStrength === 0
						? "Turn up Static or Uneven rows first."
						: null,
			}),
		],
	},
];

/** What a picture's `count` counts, where it has one, and from how many to how many it draws. */
const PICTURE_COUNTS: [
	name: string,
	min: number,
	max: number,
	...TScanlinesPicture["picture"][],
][] = [
	["Slits", 1, 40, "sun"],
	["Corners", 3, 12, "polygon"],
	["Points", 3, 24, "star"],
	["Arms", 1, 12, "spiral"],
	["Frames", 2, 24, "tunnel"],
	["Boxes", 1, 40, "boxes"],
	["Lines", 2, 40, "globe", "floor"],
	["Lines", 2, 32, "grid"],
	["Ranges", 1, 8, "hills"],
	["Waves", 1, 40, "trace", "waves"],
	["Turns", 1, 40, "ramp"],
	["Bars", 1, 16, "bars"],
	["Slashes", 1, 40, "slashes"],
	["Dozens", 1, 40, "stars"],
];

const THIN: TScanlinesPicture["picture"][] = ["heart", "letter", "clock"];

const UNTURNED: TScanlinesPicture["picture"][] = ["floor", "hills", "trace", "stars"];

/** The settings of each picture on a screen (`scanlines.pictures`). */
export const SCREEN_PICTURE_SETTINGS: TOwnSetting<TScanlinesPicture>[] = [
	{
		type: "choice",
		path: "letter",
		name: "Letter",
		hint: "Which letter or digit it is.",
		options: [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"].map((value) => ({ value, label: value })),
		thrown: [],
		isLeftOut: ({ picture }) => picture !== "letter",
	},
	{
		type: "number",
		path: "hour",
		name: "Hour",
		hint: "The hour it shows.",
		min: 0,
		max: 23,
		step: 1,
		isLeftOut: ({ picture }) => picture !== "clock",
	},
	{
		type: "number",
		path: "minute",
		name: "Minute",
		hint: "The minute it shows.",
		min: 0,
		max: 59,
		step: 1,
		isLeftOut: ({ picture }) => picture !== "clock",
	},
	percent("size", "Size", "How tall it is, next to the screen's shorter side.", {
		min: 2,
		max: 300,
	}),
	...PICTURE_COUNTS.map(
		([name, min, max, ...pictures]): TOwnSetting<TScanlinesPicture> => ({
			type: "number",
			path: "count",
			name,
			hint:
				name === "Dozens"
					? "How many dozens of stars there are."
					: `How many ${name.toLowerCase()} it has.`,
			min,
			max,
			step: 1,
			isLeftOut: ({ picture }) => !pictures.includes(picture),
		}),
	),
	percent("thickness", "Thickness", "How wide the bars are. At 50% each touches the next.", {
		max: 50,
		isLeftOut: ({ picture }) => picture !== "bars",
	}),
	percent("thickness", "Thickness", "How thick what it's made of is.", {
		isLeftOut: ({ picture }) => THIN.includes(picture) || picture === "bars",
	}),
	{
		type: "number",
		path: "angle",
		name: "Angle",
		hint: "How far it's turned.",
		min: -180,
		max: 180,
		step: 1,
		suffix: "°",
		isLeftOut: ({ picture }) => picture === "slashes" || UNTURNED.includes(picture),
	},
	{
		type: "number",
		path: "angle",
		name: "Lean",
		hint: "How far they lean: 0° is upright.",
		min: -80,
		max: 80,
		step: 1,
		suffix: "°",
		isLeftOut: ({ picture }) => picture !== "slashes",
	},
	{
		type: "color",
		path: "color",
		name: "Color",
		hint: "What it's lit in. Auto goes by the pattern's colors.",
		autoColor: "#ffffff",
	},
	percent("strength", "Brightness", "How bright it is. Below 0% it darkens what's behind it.", {
		min: -100,
		max: 150,
	}),
	{
		type: "switch",
		path: "addsLight",
		name: "Adds light",
		hint: "Its light adds to what's behind it, rather than covering that.",
		thrown: 0,
		isUnderAll: true,
		isLeftOut: ({ picture }) => !isSolid(picture),
		whyOff: ({ strength }) => (strength < 0 ? "It takes light away as it is." : null),
	},
	percent(
		"fade",
		"Fade",
		"How much darker it gets towards its foot, or below 0% towards its top.",
		{
			min: -100,
			isUnderAll: true,
		},
	),
	{
		type: "number",
		path: "stretch",
		name: "Stretch",
		hint: "How many times as wide as tall it is.",
		min: 0.1,
		max: 6,
		step: 0.1,
		suffix: "×",
		isUnderAll: true,
		isLeftOut: ({ picture, count }) =>
			picture === "hills" || picture === "ramp" || (picture === "boxes" && count === 1),
	},
	{
		type: "number",
		path: "pace",
		name: "Flow speed",
		hint: "How many times it turns or goes by while Flow goes once, below 0 the other way.",
		min: -8,
		max: 8,
		step: 1,
		isUnderAll: true,
	},
	percent("x", "Across", "How far across the screen its middle is.", {
		isUnderAll: true,
		isLeftOut: ({ picture }) => picture === "ramp",
	}),
	percent("y", "Down", "How far down the screen its middle is.", { isUnderAll: true }),
];

/** The settings of each stroke of a cell (`scanlines.strokes`). */
export const SCREEN_STROKE_SETTINGS: TOwnSetting<TScanlinesStroke>[] = [
	{
		type: "color",
		path: "color",
		name: "Color",
		hint: "The light it gives. Auto takes one of the pattern's colors.",
		autoColor: "#ffffff",
	},
	percent("x", "Place", "How far across its cell it stands."),
	percent("width", "Width", "How wide it is at its brightest, next to its cell.", {
		min: 5,
		max: 200,
	}),
	percent("drop", "Drop", "How much lower than its row it hangs.", { min: -100 }),
	percent("strength", "Brightness", "How bright it gets.", { max: 150 }),
];

const pace = <T extends { pace: number }>(what: string): TOwnSetting<T> => ({
	type: "number",
	path: "pace",
	name: "Speed",
	hint: `How many times it goes down the screen while ${what} goes once, below 0 up it.`,
	min: -8,
	max: 8,
	step: 1,
	isUnderAll: true,
});

/** The settings of each band of light (`scanlines.bands`). */
export const SCREEN_BAND_SETTINGS: TOwnSetting<TScanlinesBand>[] = [
	percent("y", "Down", "How far down the screen its lower edge is."),
	percent("height", "Height", "How tall it is, next to the screen.", { min: 2 }),
	percent("strength", "Brightness", "How much brighter it is. Below 0% it's a band of dark.", {
		min: -100,
	}),
	pace("Roll"),
];

/** The settings of each fault (`scanlines.faults`). */
export const SCREEN_FAULT_SETTINGS: TOwnSetting<TScanlinesFault>[] = [
	percent("y", "Down", "How far down the screen its middle is."),
	percent("height", "Height", "How tall it is, next to the screen.", { min: 1 }),
	percent("slide", "Slide", "How far its rows are slid to the right, or below 0% to the left.", {
		min: -100,
	}),
	percent("tear", "Tear", "How unlike each other its rows are: at 0% they lean as one.", {
		whyOff: ({ slide }) => (slide === 0 ? "Turn Slide up or down first." : null),
	}),
	{
		type: "number",
		path: "lostStroke",
		name: "Lost color",
		hint: "Which stroke of a cell its rows lose, counted from the left. At 0 they keep them all.",
		min: 0,
		max: 8,
		step: 1,
		isUnderAll: true,
	},
	pace("Fault"),
];

/** Why a ghost doesn't show: every one of them is all the pictures over again. */
const whyNoGhost = ({ id }: TScanlinesGhost, settings: TPatternSettings) => {
	const count = picturesIn(settings).length;
	const shown = ghostsShownWith(count);

	return settings.scanlines.ghosts.findIndex((one) => one.id === id) < shown
		? null
		: `With ${count} pictures only the first ${shown} ghosts show.`;
};

/** The settings of each ghost (`scanlines.ghosts`). */
export const SCREEN_GHOST_SETTINGS: TOwnSetting<TScanlinesGhost>[] = [
	percent<TScanlinesGhost>("strength", "Brightness", "How much of the picture is left in it."),
	percent<TScanlinesGhost>("x", "Across", "How far to the right of the picture it is.", {
		min: -100,
	}),
	percent<TScanlinesGhost>("y", "Down", "How far under the picture it is.", { min: -100 }),
	percent<TScanlinesGhost>("lag", "Lag", "How long ago it was, as a share of one round of Flow."),
].map((one) => ({ ...one, whyOff: (ghost, whole) => (whole ? whyNoGhost(ghost, whole) : null) }));

/** What's on the screen of Scanlines. What the seed dealt is taken over, all of it, once one is changed. */
export const placedPicturesOf = (settings: TPatternSettings): IPlacedList => {
	const { scanlines } = settings;
	const pictures = picturesIn(settings);
	const withThem = (next: TScanlinesPicture[]) => ({
		scanlines: { ...scanlines, dealsPictures: false, pictures: next },
	});
	const withOne = (id: string, change: (one: TScanlinesPicture) => Partial<TScanlinesPicture>) =>
		withThem(pictures.map((one) => (one.id === id ? { ...one, ...change(one) } : one)));
	const shorter = (size: ISize) => Math.min(size.width, size.height) / size.height;

	return {
		id: "pictures",
		name: "Picture",
		names: "Pictures",
		items: pictures.map((one) => ({
			id: one.id,
			x: one.x,
			y: one.y,
			name: pictureNameOf(one),
			addedAs: one.picture,
			tipIn: (size) => one.y - (one.size / 2) * shorter(size),
		})),
		most: MOST_SCANLINES_PICTURES,
		adds: SCANLINES_ADDS,
		withAdded: (at, what, pickedId) => {
			const id = freeIdIn(pictures, "p");
			const like = pictures.find((one) => one.id === pickedId && one.picture === what);
			const added = like && at ? { ...like, id } : newPicture(settings, id, what);
			const placed = at ? { ...added, x: thousandths(at.x), y: thousandths(at.y) } : added;

			return { patch: withThem([...pictures, placed]), id };
		},
		withMoved: (id, x, y) => withOne(id, () => ({ x: thousandths(x), y: thousandths(y) })),
		without: (id) => withThem(pictures.filter((one) => one.id !== id)),
		tipName: "Size",
		withTip: (id, size, tip) =>
			withOne(id, (one) => ({
				size: thousandths(clamp((Math.abs(one.y - tip) * 2) / shorter(size), 0.02, 4)),
			})),
	};
};

/** Bands of light and faults go right across, so their handles stand one side each and move up and down. */
export const placedRowsOf = <K extends "bands" | "faults">(
	settings: TPatternSettings,
	key: K,
	{ x, ...names }: Pick<IPlacedList, "id" | "name" | "names"> & { x: number },
	makeOne: (id: string) => TPatternSettings["scanlines"][K][number],
): IPlacedList => {
	const { scanlines } = settings;
	const items: { id: string; y: number; isPlaced: boolean }[] = scanlines[key];
	// Once one is somebody's, so are they all, and a throw leaves them alone.
	const withThem = (next: { id: string }[]) => ({
		scanlines: { ...scanlines, [key]: next.map((one) => ({ ...one, isPlaced: true })) },
	});

	return {
		...names,
		items: items.map(({ id, y }) => ({ id, x, y })),
		most: MOST_SCANLINES_BANDS,
		withAdded: (at) => {
			const added = makeOne(freeIdIn(items, key.charAt(0)));
			const placed = at ? { ...added, y: thousandths(at.y) } : added;

			return { patch: withThem([...items, placed]), id: added.id };
		},
		withMoved: (id, _, y) =>
			withThem(items.map((one) => (one.id === id ? { ...one, y: thousandths(y) } : one))),
		without: (id) => withThem(items.filter((one) => one.id !== id)),
	};
};

/** The strokes of a cell. Those made of the colors are taken over, all of them, once one is changed. */
export const strokeListOf = (settings: TPatternSettings): IItemList => {
	const { scanlines } = settings;
	const strokes = strokesIn(settings);
	const withThem = (next: TScanlinesStroke[]) => ({ scanlines: { ...scanlines, strokes: next } });

	return {
		name: "Stroke",
		names: "Strokes",
		items: strokes,
		most: MOST_SCANLINES_STROKES,
		least: 1,
		withAdded: () => {
			const id = freeIdIn(strokes, "s");
			const last = strokes.at(-1);
			const added = ScanlinesStrokeSchema.parse({
				...last,
				id,
				x: thousandths(((last?.x ?? 0) + 0.25) % 1),
			});

			return { patch: withThem([...strokes, added]), id };
		},
		without: (id) => withThem(strokes.filter((one) => one.id !== id)),
	};
};

export const ghostListOf = ({ scanlines }: TPatternSettings): IItemList => {
	const { ghosts } = scanlines;
	const withThem = (next: TScanlinesGhost[]) => ({
		scanlines: { ...scanlines, ghosts: next.map((one) => ({ ...one, isPlaced: true })) },
	});

	return {
		name: "Ghost",
		names: "Ghosts",
		items: ghosts,
		most: MOST_SCANLINES_BANDS,
		withAdded: () => {
			// Each as far from the last as that is from the one before, and half as bright.
			const last = ghosts.at(-1);
			const added = ScanlinesGhostSchema.parse({
				id: freeIdIn(ghosts, "g"),
				...(last && {
					x: thousandths(clamp(last.x + 0.03, -1, 1)),
					y: last.y,
					lag: thousandths(clamp(last.lag + 0.03, 0, 1)),
					strength: thousandths(last.strength * 0.6),
				}),
			});

			return { patch: withThem([...ghosts, added]), id: added.id };
		},
		without: (id) => withThem(ghosts.filter((one) => one.id !== id)),
	};
};
