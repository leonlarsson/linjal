import { MOST_GUILLOCHE, MOST_RIBBON_PLACES } from "#/doc/patterns/guilloche/guillocheSchema";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { thousandths } from "#/lib/math";
import type { ISize } from "#/lib/size";

import { freeIdIn, type IItemList, type IPlacedList, percent } from "../settings/items";
import type { IOwnGroup, TOwnSetting } from "../settings/kinds";
import { markColorsOf } from "../shared/parts";

import {
	ADDED,
	BAND_DESIGNS,
	bandNameOf,
	FIELD_DESIGNS,
	MIXED,
	newBorder,
	newField,
	newRibbon,
	newRosette,
	ROSETTE_DESIGNS,
	ribbonHandleAt,
	ribbonTipIn,
	rosetteNameOf,
	rosetteTipIn,
	type TBorder,
	type TField as TGuillocheField,
	type TRibbon,
	type TRosette,
	withRibbonPlace,
	withRibbonPlaceAdded,
	withRibbonTip,
	withRosetteTip,
} from "./guillocheParts";
import { placeFrom, placeIn } from "./guillochePlaces";

/** What parts of a guilloche can be added, each by its design. */
type TGuillochePart = TRosette | TRibbon | TBorder | TGuillocheField;

/** Whether what a part is drawn in makes no difference to how it's laid: it's one ink. */
const isOneInk = ({ inks }: TGuillochePart, whole?: TPatternSettings) =>
	inks.length === 1 || (whole ? markColorsOf(whole.colors).length < 2 : false);

/** How a part of a guilloche is inked and how its lines lie, under what each sort has of its own. */
const partSettings = <T extends TGuillochePart>(kinds: {
	hasRings: (part: T) => boolean;
	/** What its rings are called as they share its colors out. */
	ringName?: string;
	/** Where colors that run outward start. */
	middleName: string;
	/** Which have strands to curl; left out, none has. */
	canCurl?: (part: T) => boolean;
	covers: boolean;
}): TOwnSetting<T>[] => [
	{
		type: "choice",
		path: "coloring",
		name: "Colors run",
		hint: `How its colors are shared out: line by line${kinds.ringName ? ", strip by strip" : ""}, or blending as they run out from ${kinds.middleName} or along the picture's longer side.`,
		options: [
			{ value: "strands", label: "By line" },
			{ value: "rings", label: kinds.ringName ?? "By ring" },
			{ value: "outward", label: "Outward" },
			{ value: "across", label: "Along" },
		],
		thrown: [],
		isOptionLeftOut: (part, value) => value === "rings" && !kinds.hasRings(part),
		whyOff: (part, whole) => (isOneInk(part, whole) ? "It has one color." : null),
	},
	percent("strength", "Strength", "How strong its colors are: faint when low.", { min: 5 }),
	{
		type: "number",
		path: "density",
		name: "Density",
		hint: "How close its lines lie, beside the pattern's Size.",
		min: 30,
		max: 300,
		step: 5,
		suffix: "%",
		by: 100,
		isUnderAll: true,
	},
	{
		type: "number",
		path: "lineScale",
		name: "Line width",
		hint: "How wide its lines are, beside the pattern's Line width.",
		min: 30,
		max: 400,
		step: 5,
		suffix: "%",
		by: 100,
		isUnderAll: true,
	},
	...(kinds.canCurl
		? [
				percent<T>("loop", "Curl", "How far its lines curl round where they turn back.", {
					isLeftOut: (part) => !kinds.canCurl?.(part),
					isUnderAll: true,
				}),
			]
		: []),
	...(kinds.covers
		? [
				{
					type: "switch" as const,
					path: "isBacked",
					name: "Opaque",
					hint: "Whether the background fills it, hiding what lies behind it. Off, everything shows through.",
					thrown: 0,
					isUnderAll: true,
				},
			]
		: []),
];

/** Whether a rosette is the first thing drawn whether or not it's set to lie behind. */
const isAtBack = (id: string, { guilloche }: TPatternSettings) => {
	const { fields, ribbons, borders, rosettes } = guilloche;
	const at = rosettes.findIndex((one) => one.id === id);

	return (
		fields.length + ribbons.length + borders.length === 0 &&
		rosettes.every((one, i) => i === at || one.isBehind === i < at)
	);
};

/** The settings of each rosette of a guilloche (`guilloche.rosettes`). */
export const ROSETTE_SETTINGS: TOwnSetting<TRosette>[] = [
	{
		type: "choice",
		path: "design",
		name: "Design",
		hint: "What it's woven as.",
		options: ROSETTE_DESIGNS,
		thrown: [],
	},
	percent("size", "Size", "How wide it is, as a share of the picture's shorter side.", {
		min: 5,
		max: 400,
	}),
	{
		type: "number",
		path: "petalCount",
		name: "Petals",
		hint: "How many petals go round it. On a wheel, how many waves its rings and grains have.",
		min: 3,
		max: 48,
		step: 1,
	},
	percent("petalDepth", "Petal depth", "How deep its petals are cut.", {
		max: 200,
		isLeftOut: ({ design }) => design === "wheel",
	}),
	percent("hole", "Opening", "How much of its middle is left open.", { max: 90 }),
	{
		type: "number",
		path: "turn",
		name: "Turn",
		hint: "Turns it round its middle.",
		min: -180,
		max: 180,
		step: 1,
		suffix: "°",
	},
	{
		type: "number",
		path: "stretch",
		name: "Stretch",
		hint: "How wide it is beside how tall: 100% is round.",
		min: 25,
		max: 400,
		step: 5,
		suffix: "%",
		by: 100,
		isUnderAll: true,
	},
	...partSettings<TRosette>({
		hasRings: () => true,
		ringName: "By ring",
		middleName: "its middle",
		canCurl: ({ design }) => design !== "loops",
		covers: true,
	}),
	{
		type: "switch",
		path: "isBehind",
		name: "Behind",
		hint: "Whether it lies behind everything else: the fields, ribbons, borders and other rosettes.",
		thrown: 0,
		whyOff: ({ id }, whole) =>
			whole && isAtBack(id, whole) ? "It's behind the rest already." : null,
		isUnderAll: true,
	},
	percent("x", "Lengthwise", "How far along the picture's longer side its middle is.", {
		isUnderAll: true,
	}),
	percent("y", "Crosswise", "How far along the picture's shorter side its middle is.", {
		isUnderAll: true,
	}),
];

/** What a border and a ribbon both have. */
const bandSettings = <T extends TRibbon | TBorder>(): TOwnSetting<T>[] => [
	{
		type: "choice",
		path: "design",
		name: "Design",
		hint: "What it's woven as.",
		options: BAND_DESIGNS,
		thrown: [],
	},
	percent("width", "Width", "How wide it is, as a share of the picture's shorter side.", {
		min: 1,
		max: 100,
	}),
	{
		type: "number",
		path: "waveLength",
		name: "Wave length",
		hint: "How long each of its waves is, beside its width.",
		min: 20,
		max: 600,
		step: 5,
		suffix: "%",
		by: 100,
	},
];

const BAND_PART = {
	// Loops are one strip alone.
	hasRings: ({ design }: TRibbon | TBorder) => design !== "loops",
	ringName: "By strip",
	middleName: "the picture's middle",
	canCurl: ({ design }: TRibbon | TBorder) => design !== "loops" && design !== "grain",
	covers: true,
};

/** The settings of each ribbon of a guilloche (`guilloche.ribbons`). */
export const RIBBON_SETTINGS: TOwnSetting<TRibbon>[] = [
	...bandSettings<TRibbon>(),
	...partSettings<TRibbon>(BAND_PART),
];

/** The settings of each border of a guilloche (`guilloche.borders`). */
export const BORDER_SETTINGS: TOwnSetting<TBorder>[] = [
	...bandSettings<TBorder>(),
	percent("inset", "Distance from edge", "How far in from the picture's edge it lies.", {
		max: 45,
	}),
	percent("cornerRoundness", "Corner roundness", "How round its corners are."),
	{
		type: "switch",
		path: "clearsOutside",
		name: "Clears outside",
		hint: "Whether the background covers the fields and ribbons outside it, so they end at the border.",
		thrown: 0,
		whyOff: (_, whole) =>
			whole && whole.guilloche.fields.length + whole.guilloche.ribbons.length === 0
				? "There's no field or ribbon to cover."
				: null,
	},
	...partSettings<TBorder>(BAND_PART),
];

/** The settings of each field of a guilloche (`guilloche.fields`). */
export const FIELD_SETTINGS: TOwnSetting<TGuillocheField>[] = [
	{
		type: "choice",
		path: "design",
		name: "Design",
		hint: "What it's woven as.",
		options: FIELD_DESIGNS,
		thrown: [],
	},
	percent("depth", "Wave depth", "How deep its waves are.", { max: 300, step: 5 }),
	percent(
		"waveLength",
		"Wave length",
		"How long its waves are, as a share of the picture's shorter side.",
		{
			min: 5,
			max: 300,
		},
	),
	{
		type: "number",
		path: "angle",
		name: "Angle",
		hint: "Which way its lines run: 0° is along the picture's longer side.",
		min: -180,
		max: 180,
		step: 1,
		suffix: "°",
	},
	...partSettings<TGuillocheField>({
		hasRings: () => false,
		middleName: "the picture's middle",
		covers: false,
	}),
];

const noGuillocheShine = ({ guilloche }: TPatternSettings) =>
	(guilloche.shines[0]?.strength ?? 0) === 0 ? "Turn up Shine first." : null;

export const GUILLOCHE_GROUPS: IOwnGroup[] = [
	{
		id: "guilloche",
		title: "Engraving",
		keywords: "swell thick thin line width pressure relief depth petals waves",
		settings: [
			percent(
				"guilloche.relief",
				"Relief",
				"How deep all its petals and waves are, beside what each is set to.",
				{ max: 200, thrown: [75, 140], moods: { wild: 1 } },
			),
			percent(
				"guilloche.swell",
				"Swell",
				"How much the lines thicken along their waves, as if cut deeper there.",
				{ thrown: [0, 80], thrownOften: 0.2, moods: { loud: 1 } },
			),
		],
	},
	{
		id: "guilloche-shine",
		title: "Shine",
		keywords: "light sheen gleam highlight foil metal",
		settings: [
			percent(
				"guilloche.shines.*.strength",
				"Shine",
				"How strong the light that lies across the lines is. The Flow motion sends it over them.",
				{ thrown: [20, 80], thrownOften: 0.3 },
			),
			percent(
				"guilloche.shines.*.width",
				"Shine width",
				"How wide the light is, as a share of the picture.",
				{
					min: 5,
					max: 200,
					ownerPath: "guilloche.shines.*.strength",
					label: "Width",
					thrown: [35, 90],
					whyOff: noGuillocheShine,
				},
			),
			{
				type: "number",
				path: "guilloche.shines.*.angle",
				name: "Shine angle",
				ownerPath: "guilloche.shines.*.strength",
				label: "Angle",
				hint: "Which way the light goes over: 0° to the right, 90° down.",
				min: -360,
				max: 360,
				step: 1,
				suffix: "°",
				thrown: [15, 65],
				whyOff: noGuillocheShine,
			},
			percent("guilloche.shines.*.place", "Shine place", "Where along its way the light lies.", {
				ownerPath: "guilloche.shines.*.strength",
				label: "Place",
				thrown: [15, 85],
				whyOff: noGuillocheShine,
			}),
		],
	},
];

/** Added without saying which design. */
const MIXED_ADD = {
	value: MIXED,
	label: "Mixed",
	hint: "Another design each time, in other colors.",
};

export const placedRosettesOf = (settings: TPatternSettings, size: ISize): IPlacedList => {
	const { guilloche, seed, variant } = settings;
	const { rosettes } = guilloche;
	const picture = { variant, size };
	const withThem = (next: TRosette[]) => ({ guilloche: { ...guilloche, rosettes: next } });
	const withOne = (id: string, change: (one: TRosette) => TRosette) =>
		withThem(rosettes.map((one) => (one.id === id ? change(one) : one)));

	return {
		id: "rosettes",
		name: "Rosette",
		names: "Rosettes",
		items: rosettes.map((one) => ({
			id: one.id,
			...placeIn(variant, one, size),
			name: `${rosetteNameOf(one)} rosette`,
			tipIn: () => rosetteTipIn(one, picture),
		})),
		most: MOST_GUILLOCHE.rosettes,
		adds: [
			{ ...MIXED_ADD, itemName: "rosette" },
			...ROSETTE_DESIGNS.map((one) => ({ ...one, itemName: `${one.label} rosette` })),
		],
		withAdded: (at, what) => {
			const place = at && placeFrom(variant, at, size);
			const added = newRosette(guilloche, freeIdIn(rosettes, ADDED), seed, what, place);

			return { patch: withThem([...rosettes, added]), id: added.id };
		},
		withMoved: (id, x, y) =>
			withOne(id, (one) => {
				const place = placeFrom(variant, { x, y }, size);

				return { ...one, x: thousandths(place.x), y: thousandths(place.y), isPlaced: true };
			}),
		without: (id) => withThem(rosettes.filter((one) => one.id !== id)),
		tipName: "Size",
		withTip: (id, _size, tip) => withOne(id, (one) => withRosetteTip(one, picture, tip)),
	};
};

/** One more place for a ribbon to run through, among what a click can add. */
const BEND = "bend";

/** Which ribbon a handle is of, and which of its places: `a1:p2`. */
export const ribbonIdOf = (handleId: string) => handleId.split(":")[0];

/** A guilloche's ribbons, by the places each runs through: a handle on every one. */
export const placedRibbonsOf = (settings: TPatternSettings, size: ISize): IPlacedList => {
	const { guilloche, seed, variant } = settings;
	const { ribbons } = guilloche;
	const picture = { variant, size };
	const withThem = (next: TRibbon[]) => ({ guilloche: { ...guilloche, ribbons: next } });
	const withOne = (handleId: string, change: (one: TRibbon, pointId: string) => TRibbon) => {
		const [id, pointId] = handleId.split(":");

		return withThem(ribbons.map((one) => (one.id === id ? change(one, pointId) : one)));
	};
	const yOf = (one: TRibbon, pointId: string) =>
		ribbonHandleAt(one.points.find(({ id }) => id === pointId) ?? one.points[0], picture).y;
	/** The ribbon a bend goes to: the picked one, else the last, as in the list. */
	const bent = (pickedId?: string | null) =>
		ribbons.find(({ id }) => pickedId && id === ribbonIdOf(pickedId)) ?? ribbons.at(-1);

	return {
		id: "ribbons",
		name: "Ribbon",
		names: "Ribbons",
		items: ribbons.flatMap((one) =>
			one.points.map((point) => ({
				id: `${one.id}:${point.id}`,
				...ribbonHandleAt(point, picture),
				name: `Bend in ${bandNameOf(one).toLowerCase()} ribbon`,
				tipIn: () => ribbonTipIn(one, ribbonHandleAt(point, picture).y, picture),
			})),
		),
		count: ribbons.length,
		most: MOST_GUILLOCHE.ribbons,
		adds: [
			{ ...MIXED_ADD, itemName: "ribbon" },
			...BAND_DESIGNS.map((one) => ({ ...one, itemName: `${one.label} ribbon` })),
			...(ribbons.length > 0
				? [
						{
							value: BEND,
							label: "Bend",
							itemName: "bend to the picked ribbon",
							hint: "One more place for the picked ribbon to run through.",
						},
					]
				: []),
		],
		withAdded: (at, what, pickedId) => {
			const place = at && placeFrom(variant, at, size);
			const one = what === BEND ? bent(pickedId) : undefined;

			if (one && one.points.length >= MOST_RIBBON_PLACES) {
				return { patch: {}, id: `${one.id}:${one.points[0].id}` };
			}

			if (one) {
				const pointId = freeIdIn(one.points, "p");

				return {
					patch: withOne(one.id, (ribbon) => withRibbonPlaceAdded(ribbon, pointId, place)),
					id: `${one.id}:${pointId}`,
				};
			}

			const added = newRibbon(guilloche, freeIdIn(ribbons, ADDED), seed, what, place);

			return { patch: withThem([...ribbons, added]), id: `${added.id}:${added.points[1].id}` };
		},
		withMoved: (id, x, y) =>
			withOne(id, (one, pointId) => withRibbonPlace(one, pointId, { x, y }, picture)),
		// A place goes by itself as long as two are left to run between; then, or named whole, the ribbon does.
		without: (handleId) => {
			const [id, pointId] = handleId.split(":");

			return withThem(
				ribbons.flatMap((one) => {
					if (one.id !== id) {
						return [one];
					}

					return pointId && one.points.length > 2
						? [{ ...one, points: one.points.filter((p) => p.id !== pointId), isPlaced: true }]
						: [];
				}),
			);
		},
		tipName: "Width",
		withTip: (id, _size, tip) =>
			withOne(id, (one, pointId) => withRibbonTip(one, yOf(one, pointId), picture, tip)),
	};
};

/** The borders round a guilloche. */
export const borderListOf = ({ guilloche, seed }: TPatternSettings): IItemList => {
	const { borders } = guilloche;

	return {
		name: "Border",
		names: "Engraved borders",
		items: borders,
		most: MOST_GUILLOCHE.borders,
		adds: [MIXED_ADD, ...BAND_DESIGNS],
		withAdded: (_at, what) => {
			const added = newBorder(guilloche, freeIdIn(borders, ADDED), seed, what);

			return { patch: { guilloche: { ...guilloche, borders: [...borders, added] } }, id: added.id };
		},
		without: (id) => ({
			guilloche: { ...guilloche, borders: borders.filter((one) => one.id !== id) },
		}),
	};
};

/** The fields behind a guilloche. */
export const fieldListOf = ({ guilloche, seed }: TPatternSettings): IItemList => {
	const { fields } = guilloche;

	return {
		name: "Field",
		names: "Fields",
		items: fields,
		most: MOST_GUILLOCHE.fields,
		adds: [MIXED_ADD, ...FIELD_DESIGNS],
		withAdded: (_at, what) => {
			const added = newField(guilloche, freeIdIn(fields, ADDED), seed, what);

			return { patch: { guilloche: { ...guilloche, fields: [...fields, added] } }, id: added.id };
		},
		without: (id) => ({
			guilloche: { ...guilloche, fields: fields.filter((one) => one.id !== id) },
		}),
	};
};
