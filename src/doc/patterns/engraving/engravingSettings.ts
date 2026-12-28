import { MOST_ENGRAVING_FORMS } from "#/doc/patterns/engraving/engravingSchema";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { thousandths } from "#/lib/math";

import { sizeTipIn, withSizeTip } from "../opArt/opArtLook";
import { oneColor } from "../sashiko/sashikoSettings";
import { freeIdIn, type IItemList, type IPlacedList, percent } from "../settings/items";
import type { IOwnGroup, TOwnSetting } from "../settings/kinds";

import {
	FORM_ADDS,
	formNameOf,
	hasSky,
	lightTipIn,
	newFold,
	newForm,
	newHatch,
	newLight,
	type TEngravingFold,
	type TEngravingForm,
	type TEngravingHatch,
	type TEngravingLight,
	withLightTip,
} from "./engravingLook";

export const ENGRAVING_GROUPS: IOwnGroup[] = [
	{
		id: "engraving-line",
		title: "Cutting",
		keywords: "engraving burin graver line weight ink bend hand flicks stipple outline",
		settings: [
			percent(
				"engraving.lineStrength",
				"Line weight",
				"How much ink all the lines carry: they swell more where it's dark.",
				{ min: 30, max: 180, thrown: [90, 115], moods: { loud: 1 } },
			),
			percent(
				"engraving.bend",
				"Bend",
				"How far lines bend over cloth, clouds and water. At 0% they run straight across.",
				{ max: 150 },
			),
			percent(
				"engraving.outlineStrength",
				"Outline",
				"How heavy the line round each object and wave is. At 0% there's none.",
				{ max: 300 },
			),
			percent(
				"engraving.flicks",
				"Flicks",
				"How far into the light lines go on as flicks and dots before the paper is left bare.",
				{ thrown: [45, 75], moods: { wild: 1 } },
			),
			percent(
				"engraving.handStrength",
				"By hand",
				"From ruled by a machine at 0% to cut by hand, each line wavering a little.",
				{ thrown: [10, 60], moods: { wild: 1 } },
			),
		],
	},
	{
		id: "engraving-tone",
		title: "Light and shade",
		keywords: "tone contrast brightness exposure shadow dark",
		settings: [
			percent("engraving.contrast", "Contrast", "How far apart light and shade are.", {
				min: 30,
				max: 250,
				thrown: [100, 125],
				moods: { loud: 1 },
			}),
			percent("engraving.brightness", "Brightness", "How light it is all over.", {
				min: -100,
				thrown: [-10, 12],
				moods: { light: 1 },
			}),
			percent(
				"engraving.shadowStrength",
				"Shadows",
				"How dark the shadows are that objects throw.",
				{
					whyOff: ({ engraving }) => (engraving.lights.length === 0 ? "Add a light first." : null),
					isLeftOut: ({ engraving }) => engraving.forms.length === 0,
				},
			),
			percent("engraving.horizon", "Horizon", "How far down the picture the sea begins.", {
				isLeftOut: ({ variant }) => variant !== "sea",
			}),
		],
	},
];

/** The settings of each thing in an Engraving (`engraving.forms`). */
export const FORM_SETTINGS: TOwnSetting<TEngravingForm>[] = [
	{
		type: "choice",
		path: "kind",
		name: "Kind",
		hint: "What it is.",
		options: FORM_ADDS,
		thrown: [],
	},
	percent("size", "Size", "How large it is, as a share of the picture's shorter side.", {
		min: 4,
		max: 200,
	}),
	{
		type: "number",
		path: "turn",
		name: "Turn",
		hint: "How far it's turned on the picture, and the lines round it.",
		min: -180,
		max: 180,
		step: 1,
		suffix: "°",
		isLeftOut: ({ kind }) => kind === "cloud",
	},
	{
		type: "number",
		path: "tilt",
		name: "Tilt",
		hint: "How far it leans towards you or away.",
		min: -80,
		max: 80,
		step: 1,
		suffix: "°",
		isLeftOut: ({ kind }) => kind === "cloud",
	},
	{
		type: "number",
		path: "links",
		name: "Links",
		hint: "How many rings hang in each other. The size is all of them together.",
		min: 1,
		max: 9,
		step: 1,
		isLeftOut: ({ kind }) => kind !== "ring",
	},
	percent(
		"flatness",
		"Flatness",
		"How low and long it lies: a heap at 0%, a thin bank with a level foot at 100%.",
		{ isLeftOut: ({ kind }) => kind !== "cloud" },
	),
	percent(
		"darkness",
		"Darkness",
		"How much darker it is in itself than white plaster. Below 0% it's lighter.",
		{ min: -100 },
	),
	{
		...percent<TEngravingForm>(
			"tone",
			"Ink",
			"Which ink it's cut in: at 0% the second color, at 100% the last.",
			{ whyOff: (_, whole) => (whole ? oneColor(whole) : null) },
		),
		isUnderAll: true,
	},
	percent("x", "Across", "How far across the picture its middle is."),
	percent("y", "Down", "How far down the picture its middle is."),
];

/** Which styles a setting of a light has something to do in. */
const isIndoors = (whole?: TPatternSettings) => whole !== undefined && !hasSky(whole.variant);

/** The settings of each light on an Engraving (`engraving.lights`). */
export const ENGRAVING_LIGHT_SETTINGS: TOwnSetting<TEngravingLight>[] = [
	percent("strength", "Strength", "How bright it is.", { max: 200 }),
	percent("height", "Height", "How high it hangs over the picture: low, and shadows are long.", {
		min: 5,
		max: 300,
	}),
	percent("rayStrength", "Rays", "How strongly its rays show in the sky.", {
		whyOff: (_, whole) => (isIndoors(whole) ? "Only a sky shows rays: pick Clouds or Sea." : null),
	}),
	percent("x", "Across", "How far across the picture it is. It can be off the edge.", {
		min: -50,
		max: 150,
	}),
	percent("y", "Down", "How far down the picture it is. It can be off the edge.", {
		min: -50,
		max: 150,
	}),
];

/** The settings of each laying of lines (`engraving.hatches`). */
export const HATCH_SETTINGS: TOwnSetting<TEngravingHatch>[] = [
	{
		type: "number",
		path: "angle",
		name: "Angle",
		hint: "How it crosses the way the form runs: 0° goes with it.",
		min: -90,
		max: 90,
		step: 1,
		suffix: "°",
	},
	percent("spacing", "Spacing", "How far apart its lines are, against the pattern's size.", {
		min: 40,
		max: 400,
	}),
	percent("weight", "Weight", "How much of the paper it covers where it's darkest.", { max: 90 }),
	percent(
		"startsAt",
		"Starts at",
		"How dark it has to be before it begins: at 0% it's nearly everywhere.",
	),
	percent(
		"tone",
		"Ink",
		"Which ink it's printed in: at 0% that of what it lies on, at 100% the last color.",
		{ whyOff: (_, whole) => (whole ? oneColor(whole) : null) },
	),
	percent(
		"shiftX",
		"Shift across",
		"How far off its place it's printed, against the pattern's size.",
		{ min: -400, max: 400 },
	),
	percent(
		"shiftY",
		"Shift down",
		"How far off its place it's printed, against the pattern's size.",
		{ min: -400, max: 400 },
	),
];

/** The settings of each set of folds or waves (`engraving.folds`). */
export const FOLD_SETTINGS: TOwnSetting<TEngravingFold>[] = [
	percent("size", "Size", "How wide each is, as a share of the picture's shorter side.", {
		min: 3,
		max: 200,
	}),
	percent("depth", "Depth", "How deep they are. At 0% it's flat.", { max: 200 }),
	{
		type: "number",
		path: "angle",
		name: "Angle",
		hint: "Which way folds run: 0° is down. On the sea, how far each row of waves is ahead of the next.",
		min: -90,
		max: 90,
		step: 1,
		suffix: "°",
	},
	percent("wander", "Wander", "How far they stray, part and run together."),
];

/** An Engraving with one of its lists changed. */
const withEngraved = (
	{ engraving }: TPatternSettings,
	patch: Partial<TPatternSettings["engraving"]>,
): Partial<TPatternSettings> => ({ engraving: { ...engraving, ...patch } });

export const placedFormsOf = (settings: TPatternSettings): IPlacedList => {
	const { forms } = settings.engraving;
	const withThem = (next: TEngravingForm[]) => withEngraved(settings, { forms: next });
	const withOne = (id: string, change: (one: TEngravingForm) => TEngravingForm) =>
		withThem(forms.map((one) => (one.id === id ? change(one) : one)));
	const isOutdoors = hasSky(settings.variant);

	return {
		id: "forms",
		name: "Object",
		names: "Objects",
		items: forms.map((one) => ({
			id: one.id,
			x: one.x,
			y: one.y,
			name: formNameOf(one),
			tipIn: (size) => sizeTipIn(one, size),
		})),
		most: MOST_ENGRAVING_FORMS,
		// What belongs there first.
		adds: isOutdoors ? [...FORM_ADDS].reverse() : FORM_ADDS,
		withAdded: (at, what) => {
			const added = newForm(settings, freeIdIn(forms, "o"), what, at && [at.x, at.y]);

			return { patch: withThem([...forms, added]), id: added.id };
		},
		withMoved: (id, x, y) =>
			withOne(id, (one) => ({ ...one, x: thousandths(x), y: thousandths(y), isPlaced: true })),
		without: (id) => withThem(forms.filter((one) => one.id !== id)),
		tipName: "Size",
		withTip: (id, size, tip) => withOne(id, (one) => withSizeTip(one, size, tip, [0.04, 2])),
	};
};

/** The most lights, layings of lines and sets of folds there can be. */
const MOST_OF_EACH = 6;

export const placedEngravingLightsOf = (settings: TPatternSettings): IPlacedList => {
	const { lights } = settings.engraving;
	const withThem = (next: TEngravingLight[]) => withEngraved(settings, { lights: next });
	const withOne = (id: string, change: (one: TEngravingLight) => TEngravingLight) =>
		withThem(lights.map((one) => (one.id === id ? change(one) : one)));

	return {
		id: "engravingLights",
		name: "Light",
		names: "Lights",
		items: lights.map((one) => ({
			id: one.id,
			x: one.x,
			y: one.y,
			tipIn: (size) => lightTipIn(one, size),
		})),
		most: MOST_OF_EACH,
		withAdded: (at) => {
			const added = newLight(lights, freeIdIn(lights, "l"), at && [at.x, at.y]);

			return { patch: withThem([...lights, added]), id: added.id };
		},
		withMoved: (id, x, y) =>
			withOne(id, (one) => ({ ...one, x: thousandths(x), y: thousandths(y), isPlaced: true })),
		without: (id) => withThem(lights.filter((one) => one.id !== id)),
		tipName: "Height",
		withTip: (id, size, tip) => withOne(id, (one) => withLightTip(one, size, tip)),
	};
};

/** An Engraving's layings of lines, one over the other. */
export const hatchListOf = (settings: TPatternSettings): IItemList => {
	const { hatches } = settings.engraving;

	return {
		name: "Hatching",
		names: "Hatching",
		items: hatches,
		most: MOST_OF_EACH,
		withAdded: () => {
			const added = newHatch(hatches, freeIdIn(hatches, "h"));

			return { patch: withEngraved(settings, { hatches: [...hatches, added] }), id: added.id };
		},
		without: (id) =>
			withEngraved(settings, {
				// What's left is as someone wants it, so a throw leaves it alone.
				hatches: hatches.filter((one) => one.id !== id).map((one) => ({ ...one, isPlaced: true })),
			}),
	};
};

/** The folds in an Engraving's cloth, or the waves on its sea. */
export const foldListOf = (settings: TPatternSettings): IItemList => {
	const { folds } = settings.engraving;
	const isSea = settings.variant === "sea";

	return {
		name: isSea ? "Waves" : "Folds",
		names: isSea ? "Waves" : "Folds",
		items: folds,
		most: MOST_OF_EACH,
		withAdded: () => {
			const added = newFold(folds, freeIdIn(folds, "f"));

			return { patch: withEngraved(settings, { folds: [...folds, added] }), id: added.id };
		},
		without: (id) => withEngraved(settings, { folds: folds.filter((one) => one.id !== id) }),
	};
};
