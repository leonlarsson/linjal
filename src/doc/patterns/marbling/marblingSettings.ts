import type { TPatternSettings } from "#/doc/patterns/patternSchema";

import { type IPlacedList, percent } from "../settings/items";
import type { IOwnGroup, IOwnNumber, TOwnSetting } from "../settings/kinds";
import { placedEdits } from "../settings/placedEdits";

import {
	INK_TOUCHES,
	InkTouchSchema,
	MOST_INK_TOUCHES,
	type TInkTouch,
	type TInkTouchKind,
} from "./marblingSchema";
import { styleOfMarbling, type TLeftOut } from "./marblingStyles";

export const INK_TOUCH_NAMES: Record<TInkTouchKind, string> = {
	swirl: "Swirl",
	stroke: "Stroke",
	comb: "Comb",
	drop: "Drop",
	bloom: "Flower",
	ripple: "Ripple",
};

/** What a new touch of each kind starts as. */
const NEW_TOUCH: Record<TInkTouchKind, Partial<TInkTouch>> = {
	swirl: {},
	stroke: { size: 0.2, strength: 0.35 },
	comb: { size: 0.16, strength: 0.4 },
	drop: {},
	bloom: { size: 0.4, parts: 6 },
	ripple: { size: 0.4 },
};

const isOneOf = (...kinds: TInkTouchKind[]) => {
	const known = new Set<string>(kinds);

	return ({ kind }: TInkTouch) => known.has(kind);
};

const isRound = isOneOf("swirl", "drop");
const bringsInk = isOneOf("drop", "bloom");

/** The settings of each thing done by hand (`marbling.touches`). */
export const INK_TOUCH_SETTINGS: TOwnSetting<TInkTouch>[] = [
	{
		type: "choice",
		path: "kind",
		name: "Kind",
		hint: "What's done to the ink there.",
		options: INK_TOUCHES.map((value) => ({ value, label: INK_TOUCH_NAMES[value] })),
		thrown: [],
	},
	percent("size", "Size", "How far it reaches, or how far apart a comb's teeth are.", {
		min: 1,
		max: 400,
	}),
	percent("strength", "Strength", "How far it turns, is drawn or sways. Below 0% the other way.", {
		min: -400,
		max: 400,
		isLeftOut: ({ kind }) => kind === "drop",
	}),
	{
		type: "number",
		path: "angle",
		name: "Direction",
		hint: "Which way it's drawn.",
		min: -360,
		max: 360,
		step: 1,
		suffix: "°",
		isLeftOut: isRound,
	},
	{
		type: "number",
		path: "parts",
		name: "Rings or petals",
		hint: "How many rings a drop has, or petals a flower.",
		min: 1,
		max: 24,
		step: 1,
		isLeftOut: (touch) => !bringsInk(touch),
	},
	{
		type: "number",
		path: "colorShift",
		name: "First ink",
		hint: "Which color its first ring has: 0 is the first of them.",
		min: 0,
		max: 24,
		step: 1,
		isLeftOut: (touch) => !bringsInk(touch),
	},
	percent("unrest", "Give and take", "How much it eases and pulls again while the pattern flows.", {
		isUnderAll: true,
		isLeftOut: ({ kind }) => !["swirl", "stroke", "comb"].includes(kind),
	}),
	percent("x", "Across", "How far across the picture it is.", {
		min: -100,
		max: 200,
		isUnderAll: true,
	}),
	percent("y", "Down", "How far down the picture it is.", {
		min: -100,
		max: 200,
		isUnderAll: true,
	}),
];

/** What a hand has done to the ink, each thing held where it was done. */
export const placedTouchesOf = ({ marbling }: TPatternSettings): IPlacedList => {
	const { touches } = marbling;

	return {
		id: "inkTouches",
		name: "Touch",
		names: "By hand",
		items: touches.map(({ id, x, y, kind }) => ({
			id,
			x,
			y,
			name: INK_TOUCH_NAMES[kind],
			addedAs: kind,
		})),
		most: MOST_INK_TOUCHES,
		adds: INK_TOUCHES.map((value) => ({ value, label: INK_TOUCH_NAMES[value] })),
		...placedEdits({
			items: touches,
			letter: "t",
			withThem: (next: TInkTouch[]) => ({ marbling: { ...marbling, touches: next } }),
			newOne: (id, what) =>
				InkTouchSchema.parse({ id, kind: what, ...NEW_TOUCH[what as TInkTouchKind] }),
			isLike: (one, what) => one.kind === what,
		}),
	};
};

type TWhyOff = (settings: TPatternSettings) => string | null;

/** Why a setting does nothing in a style: it draws no comb, or none that sways. */
const notInStyle =
	(setting: TLeftOut): TWhyOff =>
	({ variant, marbling }) => {
		const { label, leavesOut } = styleOfMarbling(variant);
		// The second comb goes by the same teeth.
		const isInSecond = marbling.crossPull !== 0 && (setting === "combGap" || setting === "grip");

		return leavesOut.includes(setting) && !isInSecond ? `${label} doesn't go by it.` : null;
	};

/** Why Pull does nothing, or null when it does. */
export const whyNoPull = notInStyle("pull");

const noSwirls: TWhyOff = ({ variant, marbling }) =>
	styleOfMarbling(variant).leavesOut.includes("swirl") && marbling.swirlCount === 0
		? "Add Swirls first."
		: null;

/** Why turning it changes nothing, or null when it does: drops alone lie any way. */
export const whyNoMarblingAngle: TWhyOff = ({ variant, marbling }) =>
	styleOfMarbling(variant).leavesOut.includes("angle") &&
	marbling.crossPull === 0 &&
	marbling.foldStrength === 0 &&
	!["rows", "bands"].includes(marbling.dropLayout)
		? "Drops alone have no direction: turn up Second comb, or pick a style that's combed."
		: null;

const needs =
	(key: keyof TPatternSettings["marbling"], name: string): TWhyOff =>
	({ marbling }) =>
		marbling[key] === 0 ? `Turn up ${name} first.` : null;

const count = (
	path: string,
	name: string,
	hint: string,
	more: Partial<IOwnNumber>,
): IOwnNumber => ({
	type: "number",
	path,
	name,
	hint,
	min: 0,
	max: 40,
	step: 1,
	...more,
});

export const MARBLING_GROUPS: IOwnGroup[] = [
	{
		id: "marbling-ink",
		title: "Ink",
		keywords: "drops rings water float color hollow outline made done grow draw",
		settings: [
			percent(
				"marbling.progress",
				"Finished",
				"How far it has come: first drops fall on clear water, then combs go through them.",
				{ isForMotion: true },
			),
			{
				type: "choice",
				path: "marbling.dropLayout",
				name: "Drops fall",
				hint: "Where on the water the drops fall.",
				options: [
					{ value: "auto", label: "The style's way" },
					{ value: "scattered", label: "Anywhere" },
					{ value: "grid", label: "In a grid" },
					{ value: "rows", label: "In rows" },
					{ value: "bands", label: "In bands of one color" },
					{ value: "rings", label: "In a few places" },
					{ value: "ring", label: "Round one place" },
				],
				thrown: ["auto"],
			},
			count("marbling.ringCount", "Rings", "How many times ink falls in the same place.", {
				thrown: [0, 0],
			}),
			percent("marbling.dropVariation", "Unlike", "How different in size the drops are.", {
				moods: { wild: 1 },
				thrown: [25, 85],
			}),
			percent("marbling.bareShare", "Bare water", "How many of the drops are of the first color.", {
				max: 90,
				moods: { light: 1 },
				thrown: [8, 43],
			}),
			percent(
				"marbling.hollowShare",
				"Lines alone",
				"How many of the inks are drawn along their edges alone.",
			),
		],
	},
	{
		id: "marbling-comb",
		title: "Combs",
		keywords: "rake teeth pull drag comb nonpareil feather sharp",
		settings: [
			percent("marbling.pull", "Pull", "How far the ink is drawn along. Below 0% the other way.", {
				min: -400,
				max: 400,
				thrown: [75, 135],
				whyOff: whyNoPull,
			}),
			percent("marbling.combGap", "Tooth gap", "How far apart the teeth are.", {
				min: 15,
				max: 600,
				thrown: [70, 160],
				whyOff: notInStyle("combGap"),
			}),
			percent(
				"marbling.grip",
				"Sharpness",
				"How closely the ink keeps to the teeth: low hangs in arches, high stands in spikes.",
				{ max: 400, whyOff: notInStyle("grip") },
			),
			percent("marbling.combSway", "Sway", "How far the comb sways to the sides as it's drawn.", {
				max: 400,
				whyOff: notInStyle("combSway"),
			}),
			percent(
				"marbling.crossPull",
				"Second comb",
				"A finer comb drawn across all of it afterwards.",
				{ min: -400, max: 400 },
			),
		],
	},
	{
		id: "marbling-stir",
		title: "Swirls and stirring",
		keywords: "swirl curl spiral stylus stroke wave ripple water move",
		settings: [
			count("marbling.swirlCount", "Swirls", "How many there are besides the style's own.", {
				max: 80,
			}),
			percent("marbling.swirlSize", "Swirl size", "How far each swirl reaches.", {
				min: 10,
				max: 600,
				whyOff: noSwirls,
			}),
			percent(
				"marbling.swirlTurn",
				"Swirl turns",
				"How far round swirls go. Below 0% the other way.",
				{ min: -600, max: 600, whyOff: noSwirls },
			),
			count(
				"marbling.strokeCount",
				"Strokes",
				"How many lines a stylus is drawn along, right through the ink.",
				{},
			),
			percent("marbling.strokeWidth", "Stroke width", "How much ink the stylus takes along.", {
				min: 5,
				max: 600,
				whyOff: ({ marbling, variant }) =>
					marbling.strokeCount === 0 && variant !== "hearts" && variant !== "stirred"
						? "Add Strokes first."
						: null,
			}),
			percent("marbling.stir", "Stir", "How far the water carries the ink about, last of all.", {
				max: 300,
				moods: { wild: 1 },
				thrown: [0, 60],
			}),
			percent("marbling.stirLength", "Wave length", "How long the water's waves are.", {
				min: 10,
				max: 400,
				whyOff: ({ marbling, variant }) =>
					marbling.stir === 0 && !["rings", "agate", "marble", "strata"].includes(variant)
						? "Turn up Stir first."
						: null,
			}),
		],
	},
	{
		id: "marbling-look",
		title: "How the ink lies",
		keywords:
			"washed out ghost soft blur bleed edge dark rim wet watercolor faded pale worn retro thick paint light relief glossy",
		settings: [
			percent("marbling.bleed", "Bleed", "How far the inks run into each other."),
			percent("marbling.thinning", "Thinning", "How much paler ink gets where it's drawn out."),
			percent("marbling.unevenness", "Uneven", "How badly the paper took the ink in places."),
			percent("marbling.patchSize", "Uneven size", "How large those places are.", {
				min: 1,
				max: 200,
				whyOff: needs("unevenness", "Uneven"),
				ownerPath: "marbling.unevenness",
				label: "Size",
			}),
			percent("marbling.rimStrength", "Dark edges", "How much ink gathers along the edges.", {}),
			percent("marbling.rimWidth", "Dark edge width", "How far in from the edges that reaches.", {
				whyOff: needs("rimStrength", "Dark edges"),
				ownerPath: "marbling.rimStrength",
				label: "Width",
			}),
			percent("marbling.relief", "Thick paint", "How much the ink stands up, lit from one side."),
			percent("marbling.reliefWidth", "Thick paint width", "How round its edges are.", {
				min: 1,
				whyOff: needs("relief", "Thick paint"),
				ownerPath: "marbling.relief",
				label: "Roundness",
			}),
			{
				type: "number",
				path: "marbling.lightAngle",
				name: "Thick paint light",
				hint: "Which way its light comes from.",
				min: -180,
				max: 180,
				step: 1,
				suffix: "°",
				whyOff: needs("relief", "Thick paint"),
				ownerPath: "marbling.relief",
				label: "Light from",
			},
		],
	},
	{
		id: "marbling-specks",
		title: "Late drops",
		keywords: "specks spatter spray stones splash dots",
		settings: [
			count(
				"marbling.speckCount",
				"Late drops",
				"How many small drops fall last, on top of what's combed.",
				{ max: 600 },
			),
			percent("marbling.speckSize", "Late drop size", "How large those are.", {
				min: 10,
				max: 800,
				whyOff: needs("speckCount", "Late drops"),
			}),
			percent("marbling.speckSpread", "Spread", "How far out from the middle they fall.", {
				min: 2,
				max: 200,
				whyOff: needs("speckCount", "Late drops"),
			}),
		],
	},
	{
		id: "marbling-paper",
		title: "Paper and accidents",
		keywords: "fold mirror kaleidoscope slice glitch grain paper odd",
		settings: [
			{
				type: "choice",
				path: "marbling.mirror",
				name: "Mirror",
				hint: "Folds the sheet over, so what's on one side is on the other too.",
				options: [
					{ value: "none", label: "None" },
					{ value: "sides", label: "Side to side" },
					{ value: "ends", label: "Top to bottom" },
					{ value: "four", label: "Both ways" },
				],
				thrown: ["none"],
			},
			percent(
				"marbling.foldStrength",
				"Folds",
				"How dark the soft folds are that a sheet laid down in jerks gets.",
			),
			count("marbling.foldCount", "Fold count", "How many folds there are.", {
				min: 1,
				max: 60,
				whyOff: needs("foldStrength", "Folds"),
				ownerPath: "marbling.foldStrength",
				label: "Count",
			}),
			percent("marbling.sliced", "Slices", "How far strips of it have slid aside."),
			count("marbling.sliceCount", "Slice count", "How many strips it's cut in.", {
				min: 2,
				max: 60,
				whyOff: needs("sliced", "Slices"),
				ownerPath: "marbling.sliced",
				label: "Count",
			}),
			percent("marbling.grainStrength", "Grain", "How rough the paper is."),
		],
	},
];
