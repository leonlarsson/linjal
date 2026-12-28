import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { WeaveAreaSchema } from "#/doc/patterns/weave/weaveSchema";

import { freeIdIn, percent } from "../settings/items";
import type { IOwnGroup, TOwnSetting } from "../settings/kinds";

import type { TWeaveArea } from "./weaveAreas";
import {
	hasDraft,
	showsUnder,
	type TDraftSettings,
	WEAVE_STYLES,
	weaveStyleOf,
} from "./weaveDrafts";
import { marksDealt, stripesFor, type TWeaveStripe } from "./weaveStripes";

/* Weave. */

/**
 * The settings that say how strands cross, along with a style: a cloth's own, or an area's.
 * `at` is where they are, and `draftFor` finds them there.
 */
const draftSettings = <T>(
	at: string,
	draftFor: (settings: T) => TDraftSettings & { style: string },
): TOwnSetting<T>[] => {
	/** Why one does nothing in the style in hand. */
	const onlyFor =
		(names: string, ...styles: string[]) =>
		(settings: T) =>
			styles.includes(draftFor(settings).style) ? null : `Only ${names}.`;

	return [
		{
			type: "number",
			path: `${at}overCount`,
			name: "Over",
			hint: "How many strands each one goes over before it goes under. In Basket, how many run down side by side.",
			min: 1,
			max: 16,
			step: 1,
			whyOff: onlyFor(
				"Twill, Herringbone, Diamond, Satin and Basket count strands",
				"twill",
				"herringbone",
				"diamond",
				"satin",
				"basket",
			),
		},
		{
			type: "number",
			path: `${at}underCount`,
			name: "Under",
			hint: "How many it then goes under before it comes up again. In Basket, how many run across side by side.",
			min: 1,
			max: 16,
			step: 1,
			whyOff: onlyFor(
				"Twill, Herringbone, Diamond, Satin and Basket count strands",
				"twill",
				"herringbone",
				"diamond",
				"satin",
				"basket",
			),
		},
		{
			type: "number",
			path: `${at}twillStep`,
			name: "Step",
			hint: "How far the diagonal moves on from one strand to the next: 1 is the usual one, more is steeper.",
			min: 1,
			max: 16,
			step: 1,
			whyOff: (settings) =>
				onlyFor("Twill has a step", "twill")(settings) ??
				(draftFor(settings).overCount + draftFor(settings).underCount < 3
					? "Over one and under one, there's no other step: turn up Over or Under."
					: null),
		},
		{
			type: "switch",
			path: `${at}leansLeft`,
			name: "Lean left",
			hint: "The diagonal climbs to the left instead of the right.",
			thrown: 0.3,
			whyOff: onlyFor(
				"Twill, Herringbone and Satin have a diagonal",
				"twill",
				"herringbone",
				"satin",
			),
		},
		{
			type: "number",
			path: `${at}turnEvery`,
			name: "Turn every",
			hint: "How many strands the diagonal climbs before it turns back.",
			min: 1,
			max: 64,
			step: 1,
			whyOff: onlyFor("Herringbone and Diamond turn", "herringbone", "diamond"),
		},
	];
};

/** How many colors the strands that run down have to go by, or (`sort` 1) those that run across. */
const strandColorCount = ({ colors, weave, variant }: TPatternSettings, sort: 0 | 1) => {
	// Split three ways where strands run three ways, the last two both going by the weft's.
	const sorts = weaveStyleOf(variant) === "hexagonal" ? 3 : 2;
	const count = Math.max(colors.length - 1, 1);

	return Math.max(
		...(sort === 0 ? [0] : sorts === 3 ? [1, 2] : [1]).map(
			(one) => marksDealt(weave.splitsColors, count, one, sorts).length,
		),
	);
};

const ONE_STRAND_COLOR = "These strands have one color: add colors.";

const IN_STRIPES = "These strands lie in the stripes listed under Stripes, in All.";

/** Whether the warp's order says anything: to its own strands, or to a weft that's dealt the same. */
const whyNoWarpOrder = (settings: TPatternSettings) => {
	const { weave } = settings;
	const isWarpDealt = stripesFor(weave, 0) === null;
	const isWeftDealt = weave.weftOrder === "same" && stripesFor(weave, 1) === null;

	if (
		(isWarpDealt && strandColorCount(settings, 0) > 1) ||
		(isWeftDealt && strandColorCount(settings, 1) > 1)
	) {
		return null;
	}

	return isWarpDealt ? ONE_STRAND_COLOR : IN_STRIPES;
};

const whyNoWeftOrder = (settings: TPatternSettings) => {
	const { weave } = settings;

	if (weave.weftStripes.length > 0) {
		return IN_STRIPES;
	}

	// Taking the warp's stripes, it has their widths too, whatever its colors.
	return stripesFor(weave, 1) === null && strandColorCount(settings, 1) < 2
		? ONE_STRAND_COLOR
		: null;
};

/** The strands that run down, those that run across, or both: which a streak or a finish can be on. */
const STRANDS_ON = [
	{ value: "both", label: "Both" },
	{ value: "warp", label: "Warp" },
	{ value: "weft", label: "Weft" },
];

/** Whether every strand that runs one way has a finish from its stripe. */
const areStripesFinished = ({ weave }: TPatternSettings, sort: 0 | 1) =>
	!!stripesFor(weave, sort)?.stripes.every((stripe) => stripe.finish.enabled);

/** Whether one of the other finishes takes every strand that runs one way. */
const isOneFinish = ({ weave }: TPatternSettings, sort: 0 | 1) =>
	weave.finishes.some(
		({ share, strands }) => share === 1 && ["both", sort ? "weft" : "warp"].includes(strands),
	);

/** Why how all strands are spun changes nothing: each of them is spun another way. */
const allFinished = (settings: TPatternSettings) =>
	([0, 1] as const).every(
		(sort) => areStripesFinished(settings, sort) || isOneFinish(settings, sort),
	)
		? "Every strand has another finish."
		: null;

/** Why the ends of the rest change nothing: a stripe has the rest's ends whatever its finish. */
const allEnded = (settings: TPatternSettings) =>
	([0, 1] as const).every(
		(sort) =>
			!stripesFor(settings.weave, sort)?.stripes.some((stripe) => stripe.finish.enabled) &&
			isOneFinish(settings, sort),
	)
		? "Every strand has another finish."
		: null;

/** Why the first of the other finishes is on no strand, whatever its share. */
const noOtherFinish = (settings: TPatternSettings) => {
	const strands = settings.weave.finishes[0]?.strands ?? "weft";

	return ([0, 1] as const).every(
		(sort) =>
			(sort ? strands === "warp" : strands === "weft") || areStripesFinished(settings, sort),
	)
		? "Every stripe has a finish of its own."
		: null;
};

const noFinishes = (settings: TPatternSettings) =>
	(settings.weave.finishes[0]?.share ?? 0) === 0
		? "Turn up Other finish first."
		: noOtherFinish(settings);

/** Whether any strand catches the light, whichever way it's spun. */
const hasGloss = ({ weave }: TPatternSettings) =>
	[
		weave,
		...weave.finishes.filter((one) => one.share > 0),
		...[...weave.warpStripes, ...weave.weftStripes]
			.map((one) => one.finish)
			.filter((one) => one.enabled),
	].some((one) => one.gloss > 0);

const noMirror = (stripes: TWeaveStripe[]) =>
	stripes.length < 2 || stripes.reduce((sum, one) => sum + one.strandCount, 0) < 3
		? "Needs two stripes to go back and forth between."
		: null;

const noStreaks = ({ weave }: TPatternSettings) =>
	(weave.streaks[0]?.share ?? 0) === 0 ? "Turn up Streaks first." : null;

const noFinish = ({ finish }: TWeaveStripe) =>
	finish.enabled ? null : "Turn on Own finish first.";

const noShine = ({ weave }: TPatternSettings) =>
	(weave.shines[0]?.strength ?? 0) === 0 ? "Turn up Shine first." : null;

const STRAND_ORDERS = [
	{ value: "single", label: "One color" },
	{ value: "turns", label: "Stripes" },
	{ value: "tartan", label: "Tartan" },
	{ value: "cabin", label: "Log cabin" },
	{ value: "mixed", label: "Mixed" },
	{ value: "fade", label: "Fade" },
	{ value: "blend", label: "Blend" },
];

/** The groups that show a weave's lists whole. */
export const WEAVE_STRIPES_GROUP = "weave-stripes";

export const WEAVE_AREAS_GROUP = "weave-areas";

export const WEAVE_GROUPS: IOwnGroup[] = [
	{
		id: "weave-structure",
		title: "Structure",
		keywords: "draft binding weave threads twill satin basket",
		settings: [
			...draftSettings<TPatternSettings>("weave.", (settings) => ({
				style: weaveStyleOf(settings.variant),
				...settings.weave,
			})),
			percent(
				"weave.weftScale",
				"Weft width",
				"How wide the strands that run across (the weft) are, against those that run down (the warp).",
				{
					min: 20,
					max: 500,
					whyOff: (settings) =>
						hasDraft(settings.variant) ? null : "Cane and Hexagonal have strands of one width.",
				},
			),
			{
				type: "switch",
				path: "weave.tucksUnder",
				name: "Tuck under",
				hint: "Strands go on under each other. Off, each stretch on top is cut free and lies by itself.",
				thrown: 0.85,
				whyOff: (settings) =>
					hasDraft(settings.variant) && !settings.hasLines && !showsUnder(settings)
						? "Nothing shows between the strands: turn up Gap first."
						: null,
			},
		],
	},
	{
		id: WEAVE_AREAS_GROUP,
		title: "Areas",
		keywords: "border bands checks squares diamonds structures damask",
		settings: [],
	},
	{
		id: "weave-colors",
		title: "Strand colors",
		keywords: "warp weft stripes check plaid tartan ombre thread order",
		settings: [
			{
				type: "choice",
				path: "weave.warpOrder",
				name: "Warp colors",
				hint: "How the strands that run down (the warp) take the colors, from Color 2 on.",
				options: STRAND_ORDERS,
				thrown: ["single", "turns", "tartan"],
				whyOff: whyNoWarpOrder,
			},
			{
				type: "number",
				path: "weave.warpRun",
				name: "Warp run",
				ownerPath: "weave.warpOrder",
				label: "Run",
				hint: "How many strands side by side take one color.",
				min: 1,
				max: 64,
				step: 1,
				whyOff: (settings) =>
					whyNoWarpOrder(settings) ??
					(settings.weave.warpOrder === "single" ? "One color has no runs." : null),
			},
			{
				type: "choice",
				path: "weave.weftOrder",
				name: "Weft colors",
				hint: "How the strands that run across (the weft) take the colors.",
				options: [{ value: "same", label: "Same as warp" }, ...STRAND_ORDERS],
				thrown: ["same"],
				whyOff: whyNoWeftOrder,
			},
			{
				type: "number",
				path: "weave.weftRun",
				name: "Weft run",
				ownerPath: "weave.weftOrder",
				label: "Run",
				hint: "How many strands side by side take one color.",
				min: 1,
				max: 64,
				step: 1,
				whyOff: (settings) =>
					whyNoWeftOrder(settings) ??
					(settings.weave.weftOrder === "same"
						? "It goes by the warp's run."
						: settings.weave.weftOrder === "single"
							? "One color has no runs."
							: null),
			},
			{
				type: "switch",
				path: "weave.splitsColors",
				name: "Split colors",
				hint: "The strands that run down take the first half of the colors and those that run across the rest, so the structure shows.",
				thrown: 0.5,
				whyOff: ({ colors, weave }) => {
					const { warpStripes, weftStripes, weftOrder } = weave;

					if (warpStripes.length > 0 && weftStripes.length > 0) {
						return IN_STRIPES;
					}

					// With them split, the weft no longer takes the warp's stripes.
					const isTaken = warpStripes.length > 0 && weftOrder === "same";

					return colors.length < 3 && !isTaken ? "Needs two strand colors: add one." : null;
				},
			},
		],
	},
	{
		id: WEAVE_STRIPES_GROUP,
		title: "Stripes",
		keywords: "threads warp weft tartan sett plaid order widths strands finish metallic",
		settings: [
			{
				type: "switch",
				path: "weave.mirrorsWarpStripes",
				name: "Mirror warp",
				label: "Mirror",
				hint: "The stripes run to the last strand and back again, as a tartan's do, instead of starting over.",
				thrown: 0,
				whyOff: ({ weave }) => noMirror(weave.warpStripes),
			},
			{
				type: "switch",
				path: "weave.mirrorsWeftStripes",
				name: "Mirror weft",
				label: "Mirror",
				hint: "The stripes run to the last strand and back again, as a tartan's do, instead of starting over.",
				thrown: 0,
				whyOff: ({ weave }) => noMirror(weave.weftStripes),
			},
		],
	},
	{
		id: "weave-strands",
		title: "Strands",
		keywords: "ribbon cord thread shading shadow thickness texture",
		settings: [
			percent(
				"weave.endRoundness",
				"Round ends",
				"How round the ends of each stretch on top are: at 100% they're pills.",
				{ whyOff: allEnded },
			),
			percent(
				"weave.depth",
				"Depth",
				"How much darker strands get where they go under each other: 0% is flat.",
				{ thrown: [15, 70], moods: { loud: 1 } },
			),
			percent(
				"weave.depthReach",
				"Shade reach",
				"How far in from there they're darker: a thin shadow, or a curve all the way up.",
				{
					min: 5,
					whyOff: (settings) =>
						settings.weave.depth === 0 && !hasGloss(settings)
							? "Turn up Depth or Gloss first."
							: null,
				},
			),
			percent(
				"weave.roundness",
				"Roundness",
				"How round each strand is: a flat ribbon at 0%, a cord at 100%.",
				{
					whyOff: (settings) =>
						allFinished(settings) ??
						(settings.weave.depth === 0 && settings.weave.gloss === 0
							? "Turn up Depth or Gloss first."
							: null),
				},
			),
			percent("weave.gloss", "Gloss", "How bright the top of each strand is.", {
				thrown: [0, 35],
				moods: { loud: 1 },
				whyOff: allFinished,
			}),
			{
				type: "number",
				path: "weave.fiberCount",
				name: "Fibers",
				hint: "How many fine lines run along each strand, as in cane, straw or yarn.",
				min: 0,
				max: 16,
				step: 1,
				whyOff: allFinished,
			},
		],
	},
	{
		id: "weave-finish",
		title: "Other finish",
		keywords: "warp weft strands spun yarn metallic gold thread straw cord slub second",
		settings: [
			percent(
				"weave.finishes.*.share",
				"Other finish",
				"How many of the strands are spun another way than the rest: all of the weft, as straw over cord, or a shiny thread now and then.",
				{ whyOff: noOtherFinish },
			),
			{
				type: "choice",
				path: "weave.finishes.*.strands",
				name: "Other finish on",
				ownerPath: "weave.finishes.*.share",
				label: "On",
				hint: "Which strands can have it: those that run down (the warp), across (the weft), or both.",
				options: STRANDS_ON,
				thrown: ["weft"],
				whyOff: (settings) =>
					(settings.weave.finishes[0]?.share ?? 0) === 0
						? "Turn up Other finish first."
						: areStripesFinished(settings, 0) && areStripesFinished(settings, 1)
							? "Every stripe has a finish of its own."
							: null,
			},
			percent(
				"weave.finishes.*.widthShare",
				"Other finish width",
				"How wide its strands are, against a usual one in their place: less leaves more open beside them.",
				{ min: 10, ownerPath: "weave.finishes.*.share", label: "Width", whyOff: noFinishes },
			),
			percent(
				"weave.finishes.*.stray",
				"Other finish uneven",
				"How much its strands differ in width, as those spun by hand do.",
				{ ownerPath: "weave.finishes.*.share", label: "Uneven", whyOff: noFinishes },
			),
			percent(
				"weave.finishes.*.endRoundness",
				"Other finish round ends",
				"How round the ends of each stretch on top are.",
				{ ownerPath: "weave.finishes.*.share", label: "Round ends", whyOff: noFinishes },
			),
			percent(
				"weave.finishes.*.roundness",
				"Other finish roundness",
				"How round its strands are: flat ribbons at 0%, cords at 100%.",
				{
					ownerPath: "weave.finishes.*.share",
					label: "Roundness",
					whyOff: (settings) =>
						noFinishes(settings) ??
						(settings.weave.depth === 0 && settings.weave.finishes[0].gloss === 0
							? "Turn up Depth or its Gloss first."
							: null),
				},
			),
			percent(
				"weave.finishes.*.gloss",
				"Other finish gloss",
				"How bright the top of its strands is.",
				{ ownerPath: "weave.finishes.*.share", label: "Gloss", whyOff: noFinishes },
			),
			{
				type: "number",
				path: "weave.finishes.*.fiberCount",
				name: "Other finish fibers",
				ownerPath: "weave.finishes.*.share",
				label: "Fibers",
				hint: "How many fine lines run along each of its strands.",
				min: 0,
				max: 16,
				step: 1,
				whyOff: noFinishes,
			},
		],
	},
	{
		id: "weave-streaks",
		title: "Streaks",
		keywords: "dashes runs along strands dyed ikat flow",
		settings: [
			percent(
				"weave.streaks.*.share",
				"Streaks",
				"How many of the strands have stretches of another color along them. The Flow motion sends them along.",
			),
			{
				type: "choice",
				path: "weave.streaks.*.colorFrom",
				name: "Streak color",
				ownerPath: "weave.streaks.*.share",
				label: "Color",
				hint: "What they're drawn in: the strand's next color, the last of the colors, or a lighter shade of its own.",
				options: [
					{ value: "next", label: "Next" },
					{ value: "last", label: "Last" },
					{ value: "light", label: "Lighter" },
				],
				thrown: ["next", "last", "last", "light"],
				whyOff: noStreaks,
			},
			{
				type: "choice",
				path: "weave.streaks.*.strands",
				name: "Streaks on",
				ownerPath: "weave.streaks.*.share",
				label: "On",
				hint: "Which strands can have them: those that run down (the warp), across (the weft), or both.",
				options: STRANDS_ON,
				thrown: ["both", "both", "warp", "weft"],
				whyOff: noStreaks,
			},
			{
				type: "number",
				path: "weave.streaks.*.length",
				name: "Streak length",
				ownerPath: "weave.streaks.*.share",
				label: "Length",
				hint: "How many strands one crosses.",
				min: 0.5,
				max: 80,
				step: 0.5,
				thrown: [3, 16],
				whyOff: noStreaks,
			},
			{
				type: "number",
				path: "weave.streaks.*.spacing",
				name: "Streak spacing",
				ownerPath: "weave.streaks.*.share",
				label: "Spacing",
				hint: "How many strands it is from one to the next.",
				min: 0.5,
				max: 80,
				step: 0.5,
				thrown: [6, 30],
				whyOff: noStreaks,
			},
			percent(
				"weave.streaks.*.softness",
				"Streak softness",
				"How much of its length each one fades in and out over.",
				{ ownerPath: "weave.streaks.*.share", label: "Softness", whyOff: noStreaks },
			),
			{
				type: "number",
				path: "weave.streaks.*.speed",
				name: "Streak speed",
				ownerPath: "weave.streaks.*.share",
				label: "Speed",
				hint: "How far they run as Flow plays. Below 0 they run back, and at 0 they hold still.",
				min: -8,
				max: 8,
				step: 1,
				whyOff: noStreaks,
			},
		],
	},
	{
		id: "weave-shine",
		title: "Shine",
		keywords: "light silk satin sheen highlight",
		settings: [
			percent(
				"weave.shines.*.strength",
				"Shine",
				"How strong the light that lies across the strands is. The Flow motion sends it over them.",
				{ thrown: [10, 45], thrownOften: 0.6, moods: { loud: 1 } },
			),
			percent(
				"weave.shines.*.width",
				"Shine width",
				"How wide the light is, as a share of the picture.",
				{
					min: 5,
					max: 200,
					ownerPath: "weave.shines.*.strength",
					label: "Width",
					thrown: [30, 120],
					whyOff: noShine,
				},
			),
			{
				type: "number",
				path: "weave.shines.*.angle",
				name: "Shine angle",
				ownerPath: "weave.shines.*.strength",
				label: "Angle",
				hint: "Which way the light goes over: 0° to the right, 90° down.",
				min: -360,
				max: 360,
				step: 1,
				suffix: "°",
				thrown: [15, 75],
				whyOff: noShine,
			},
			percent("weave.shines.*.place", "Shine place", "Where along its way the light lies.", {
				ownerPath: "weave.shines.*.strength",
				label: "Place",
				thrown: [15, 85],
				whyOff: noShine,
			}),
		],
	},
];

/** The settings of each stripe a weave's strands lie in (`weave.warpStripes`, `weave.weftStripes`). */
export const STRIPE_SETTINGS: TOwnSetting<TWeaveStripe>[] = [
	{
		type: "number",
		path: "colorNumber",
		name: "Color",
		hint: "Which of the pattern's colors it is, so a color set or Cycle colors changes it too.",
		min: 1,
		max: 64,
		step: 1,
	},
	{
		type: "number",
		path: "strandCount",
		name: "Strands",
		hint: "How many strands side by side it is.",
		min: 1,
		max: 64,
		step: 1,
	},
	percent(
		"widthScale",
		"Width",
		"How wide each of its strands is, against the pattern's own size.",
		{
			min: 20,
			max: 800,
			step: 5,
		},
	),
	{
		type: "switch",
		path: "finish.enabled",
		name: "Own finish",
		hint: "Its strands are spun another way than the rest: a metal thread in wool, a cord among ribbons.",
		thrown: 0,
	},
	percent("finish.roundness", "Roundness", "How round its strands are.", {
		ownerPath: "finish.enabled",
		whyOff: noFinish,
	}),
	percent("finish.gloss", "Gloss", "How bright the top of its strands is.", {
		ownerPath: "finish.enabled",
		whyOff: noFinish,
	}),
	{
		type: "number",
		path: "finish.fiberCount",
		name: "Fibers",
		hint: "How many fine lines run along each of its strands.",
		ownerPath: "finish.enabled",
		min: 0,
		max: 16,
		step: 1,
		whyOff: noFinish,
	},
];

/** The settings of each area of a weave woven another way (`weave.areas`). */
export const AREA_SETTINGS: TOwnSetting<TWeaveArea>[] = [
	{
		type: "choice",
		path: "shape",
		name: "Shape",
		hint: "Where it is: a border round the picture, or bands, squares, checks or diamonds that come again across it.",
		options: [
			{ value: "border", label: "Border" },
			{ value: "down", label: "Bands down" },
			{ value: "across", label: "Bands across" },
			{ value: "squares", label: "Squares" },
			{ value: "checks", label: "Checks" },
			{ value: "diamonds", label: "Diamonds" },
		],
		thrown: [],
	},
	{
		type: "number",
		path: "strandCount",
		name: "Width",
		hint: "How many strands wide each is.",
		min: 1,
		max: 100,
		step: 1,
	},
	{
		type: "number",
		path: "spacing",
		name: "Spacing",
		hint: "How many strands it is from one to the next.",
		min: 0,
		max: 100,
		step: 1,
		whyOff: ({ shape }) => (shape === "border" ? "A border runs round the picture once." : null),
	},
	{
		type: "number",
		path: "offset",
		name: "Offset",
		hint: "How many strands it's moved over, or a border in from the edge.",
		min: 0,
		max: 100,
		step: 1,
	},
	{
		type: "choice",
		path: "style",
		name: "Style",
		hint: "How its strands go over and under each other.",
		options: WEAVE_STYLES.filter(({ value }) => hasDraft(value)),
		thrown: [],
	},
	...draftSettings<TWeaveArea>("", (area) => area),
];

/** The most stripes a way, and the most areas, the panel adds. */
export const MOST_STRIPES = 48;

export const MOST_AREAS = 8;

/** Another area: a border to begin with, then one like the last in another shape, each a style that shows on the cloth. */
export const newArea = ({ variant, weave, size }: TPatternSettings): TWeaveArea => {
	const last = weave.areas.at(-1);
	const under = last?.style ?? weaveStyleOf(variant);
	// About as wide whatever the strands are, so broad ones leave some of the cloth inside it.
	const strands = Math.round(Math.min(Math.max(130 / size, 2), 14));

	return WeaveAreaSchema.parse({
		strandCount: strands,
		spacing: strands,
		turnEvery: Math.max(Math.round(strands / 2), 2),
		...last,
		id: freeIdIn(weave.areas, "a"),
		shape: last ? (last.shape === "border" ? "checks" : "border") : "border",
		style: under === "herringbone" ? "plain" : "herringbone",
	});
};
