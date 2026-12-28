import {
	MOST_COMPANIONS,
	MOST_SHAPES,
	OneLineCompanionSchema,
	OneLineFocusSchema,
} from "#/doc/patterns/oneLine/oneLineSchema";
import type { TPattern, TPatternSettings } from "#/doc/patterns/patternSchema";
import { clamp, thousandths } from "#/lib/math";

import { freeIdIn, type IItemList, type IPlacedList, percent } from "../settings/items";
import type { IOwnGroup, TOwnSetting } from "../settings/kinds";

export type TLineShape = TPattern["oneLine"]["focuses"][number];

export type TLineCompanion = TPattern["oneLine"]["companions"][number];

/** What each shape in a line is called, and what's said of one that lies all over the picture. */
const LINE_SHAPES: { value: TLineShape["shape"]; label: string; hint?: string }[] = [
	{ value: "heart", label: "Heart" },
	{ value: "star", label: "Star" },
	{ value: "ball", label: "Ball", hint: "Lit from one side" },
	{ value: "disc", label: "Disc" },
	{ value: "ring", label: "Ring" },
	{ value: "moon", label: "Moon" },
	{ value: "band", label: "Band", hint: "Right across the picture" },
	{ value: "hills", label: "Hills", hint: "Soft, all over the picture" },
];

export const lineShapeNameOf = ({ shape }: Pick<TLineShape, "shape">) =>
	LINE_SHAPES.find(({ value }) => value === shape)?.label ?? "Shape";

/** The lines that can go beside One line's, and what each is for. */
const LINE_COMPANIONS: { value: TLineCompanion["style"]; label: string; hint: string }[] = [
	{ value: "inline", label: "Inline", hint: "Down its middle: a tube, or a road" },
	{ value: "casing", label: "Casing", hint: "Along both its sides" },
	{ value: "shadow", label: "Shadow", hint: "Under it, to one side" },
	{ value: "track", label: "Track", hint: "Where it's yet to be drawn" },
];

export const companionNameOf = ({ style }: Pick<TLineCompanion, "style">) =>
	LINE_COMPANIONS.find(({ value }) => value === style)?.label ?? "Line";

/** Whether a line's colors all come out as one, so how they lie on it changes nothing. */
const isOneColor = ({ colors, lineColor }: TPatternSettings) =>
	lineColor !== null || colors.length < 3;

/** Whether One line has no ends to put a dot at: it comes back to where it began. */
const hasNoEnds = ({ variant, oneLine }: TPatternSettings) =>
	["wander", "keys"].includes(variant) && oneLine.drawnShare === 1 && oneLine.drawShift % 1 === 0;

const hasNoPulses = ({ oneLine }: TPatternSettings) => (oneLine.pulses[0]?.strength ?? 0) === 0;

export const ONE_LINE_GROUPS: IOwnGroup[] = [
	{
		id: "one-line-course",
		title: "The line",
		keywords: "thickness width corners round turns rows inset bare end dots",
		settings: [
			percent(
				"oneLine.thickness",
				"Thickness",
				"How wide the line is in the room it has: at the most, only a hairline is left between.",
				{ min: 2, max: 95 },
			),
			percent(
				"oneLine.endDots.*.size",
				"End dots",
				"How large the dots are where the line starts and ends. At 0% there are none.",
				{ isLeftOut: hasNoEnds },
			),
			{
				type: "choice",
				path: "oneLine.endDots.*.at",
				name: "End dots at",
				label: "At",
				hint: "Which end of the line has a dot: both, the one it starts from, or the one it comes to.",
				ownerPath: "oneLine.endDots.*.size",
				options: [
					{ value: "both", label: "Both" },
					{ value: "start", label: "Start" },
					{ value: "end", label: "End" },
				],
				thrown: ["both"],
				isLeftOut: (settings) =>
					hasNoEnds(settings) || (settings.oneLine.endDots[0]?.size ?? 0) === 0,
			},
			percent(
				"oneLine.roundness",
				"Roundness",
				"How round it turns: square at 0%, every turn a half circle at 50%, and past that turns side by side open out together.",
			),
			{
				type: "switch",
				path: "oneLine.runsDown",
				name: "Runs down",
				hint: "Its long runs go down the picture instead of across.",
				thrown: 0,
				// These run as much down as across.
				isLeftOut: ({ variant }) => ["wander", "spiral"].includes(variant),
			},
			percent(
				"oneLine.zigzag",
				"Zigzag",
				"Shifts every other row, so what runs straight down goes from side to side.",
			),
			percent(
				"oneLine.inset",
				"Bare edge",
				"How much ground is left bare all round it, as a share of the picture's shorter side.",
				{ max: 40 },
			),
			percent("oneLine.drawnShare", "Drawn", "How much of the line is there, from its start.", {
				min: 1,
				isForMotion: true,
			}),
			percent(
				"oneLine.drawShift",
				"Redrawn",
				"Takes the line back from its start and draws it again: gone at 50%, whole again at 100%. The Draw motion runs it.",
				{ isForMotion: true },
			),
		],
	},
	{
		id: "one-line-color",
		title: "Color along it",
		keywords: "rainbow gradient bands run pulses comets light glow neon angle",
		settings: [
			{
				type: "choice",
				path: "oneLine.coloring",
				name: "Colors go",
				hint: "How the colors lie on the line: blending from one end to the other, in bands along it, across the picture by an angle, by the shapes in it, or one for all of it.",
				options: [
					{ value: "length", label: "Along" },
					{ value: "bands", label: "In bands" },
					{ value: "place", label: "Across" },
					{ value: "focus", label: "By shape" },
					{ value: "single", label: "All one" },
				],
				isOptionLeftOut: ({ oneLine }, value) => value === "focus" && oneLine.focuses.length === 0,
				thrown: ["length"],
				isLeftOut: isOneColor,
			},
			{
				type: "number",
				path: "oneLine.colorRuns",
				name: "Color runs",
				label: "Times",
				hint: "How many times it goes through the colors on its way.",
				ownerPath: "oneLine.coloring",
				min: 1,
				max: 60,
				step: 1,
				isLeftOut: (settings) => {
					const { coloring, focuses } = settings.oneLine;

					return (
						isOneColor(settings) ||
						coloring === "single" ||
						(coloring === "focus" && focuses.length === 0)
					);
				},
			},
			percent(
				"oneLine.pulses.*.strength",
				"Pulses",
				"Light that runs along the line, which dims between. The Flow motion sends it on its way.",
			),
			{
				type: "number",
				path: "oneLine.pulses.*.count",
				name: "Pulse count",
				label: "Count",
				hint: "How many pulses are on the line at once.",
				ownerPath: "oneLine.pulses.*.strength",
				min: 1,
				max: 60,
				step: 1,
				isLeftOut: hasNoPulses,
			},
			percent(
				"oneLine.pulses.*.length",
				"Pulse length",
				"How long a pulse's tail is, as a share of the way to the next one.",
				{
					min: 1,
					ownerPath: "oneLine.pulses.*.strength",
					label: "Length",
					isLeftOut: hasNoPulses,
				},
			),
			{
				type: "number",
				path: "oneLine.pulses.*.speed",
				name: "Pulse speed",
				label: "Speed",
				hint: "How fast the pulses run as Flow plays. Below 0 they run back, and at 0 they hold still.",
				ownerPath: "oneLine.pulses.*.strength",
				min: -8,
				max: 8,
				step: 1,
				isLeftOut: hasNoPulses,
				isForMotion: true,
			},
			percent("oneLine.glows.*.strength", "Glow", "How strongly the line glows.", {
				max: 300,
				moods: { loud: 1, light: -1 },
				thrown: [0, 35],
			}),
			{
				type: "number",
				path: "oneLine.glows.*.reach",
				name: "Glow reach",
				label: "Reach",
				hint: "How far the glow spreads.",
				ownerPath: "oneLine.glows.*.strength",
				min: 0,
				max: 120,
				step: 1,
				suffix: "px",
				isInPx: true,
				isLeftOut: ({ oneLine }) => (oneLine.glows[0]?.strength ?? 0) === 0,
			},
		],
	},
	{
		id: "one-line-bends",
		title: "Sway and swell",
		keywords: "bend warp waves thick thin even drift calligraphy nib pen angle",
		saysWhatIsOn: true,
		settings: [
			percent(
				"oneLine.sways.*.strength",
				"Sway",
				"Bends the whole of it like cloth, never so far that it crosses itself. The Drift motion moves it.",
				{ moods: { wild: 1 }, thrown: [0, 60] },
			),
			percent(
				"oneLine.sways.*.scale",
				"Sway size",
				"How far apart the bends are, as a share of the picture's longer side.",
				{
					min: 5,
					ownerPath: "oneLine.sways.*.strength",
					label: "Size",
					isLeftOut: ({ oneLine }) => (oneLine.sways[0]?.strength ?? 0) === 0,
				},
			),
			percent(
				"oneLine.nib",
				"Broad pen",
				"Thins the line where it runs one way, as a broad pen held at an angle does. The Turn motion turns the pen.",
			),
			percent(
				"oneLine.swells.*.strength",
				"Swell",
				"How much the line thins and thickens as it goes. The Flow motion runs it along.",
				{ moods: { wild: 1 }, thrown: [0, 52] },
			),
			{
				type: "number",
				path: "oneLine.swells.*.spacing",
				name: "Swell every",
				label: "Every",
				hint: "How far it is from one swell to the next, counted in steps as long as the line's spacing.",
				ownerPath: "oneLine.swells.*.strength",
				min: 2,
				max: 200,
				step: 1,
				isLeftOut: ({ oneLine }) => (oneLine.swells[0]?.strength ?? 0) === 0,
			},
			percent(
				"oneLine.evenWidth",
				"Even width",
				"Keeps the line one width where it runs finer or closer, which comes out darker, as with a pen.",
				{
					// One width already.
					isLeftOut: ({ oneLine: { sways, focuses } }) =>
						sways.every(({ strength }) => strength === 0) &&
						focuses.every(({ detail, pull }) => detail === 0 && pull === 0),
				},
			),
		],
	},
];

/** The settings of each shape in a line, whose colors go by its shapes or don't. */
export const lineShapeSettings = (isColored: boolean): TOwnSetting<TLineShape>[] => {
	/** Whether anything goes by its outline: what's pulled goes by its middle alone. */
	const showsOutline = ({ detail, swell }: TLineShape) => detail > 0 || swell !== 0 || isColored;
	const isUnused = (one: TLineShape) => one.pull === 0 && !showsOutline(one);
	/** A band runs right across one way, so its place that way changes nothing. */
	const isAlongBand = ({ shape, turn, pull }: TLineShape, turned: number) =>
		shape === "band" && pull === 0 && Math.abs(turn % 180) === turned;

	return [
		{
			type: "choice",
			path: "shape",
			name: "Shape",
			hint: "What the line draws there, without ever leaving it.",
			options: LINE_SHAPES,
			thrown: [],
		},
		{
			type: "number",
			path: "detail",
			name: "Finer",
			hint: "How many times over the line runs twice as fine inside the shape.",
			min: 0,
			max: 3,
			step: 1,
			suffix: "×",
		},
		percent(
			"swell",
			"Thicker",
			"How much thicker the line is inside the shape. Below 0, thinner.",
			{ min: -100 },
		),
		percent("size", "Size", "How large it is, as a share of the picture's shorter side.", {
			min: 5,
			max: 200,
			isLeftOut: isUnused,
		}),
		percent("x", "Across", "How far across the picture its middle is.", {
			isLeftOut: (one) => one.shape === "hills" || isUnused(one) || isAlongBand(one, 0),
		}),
		percent("y", "Down", "How far down the picture its middle is.", {
			isLeftOut: (one) => one.shape === "hills" || isUnused(one) || isAlongBand(one, 90),
		}),
		{
			type: "number",
			path: "turn",
			name: "Turned",
			hint: "How far the shape is turned. A ball's light turns with it.",
			min: -180,
			max: 180,
			step: 1,
			suffix: "°",
			isLeftOut: (one) =>
				["disc", "ring", "hills"].includes(one.shape) ||
				(one.shape === "band" ? isUnused(one) : !showsOutline(one)),
			isUnderAll: true,
		},
		percent(
			"softness",
			"Soft edge",
			"How gently the shape ends: at 0% where it does, higher little by little.",
			{ isLeftOut: (one) => !showsOutline(one), isUnderAll: true },
		),
		percent(
			"pull",
			"Pull",
			"Draws the lines in towards the shape's middle. Below 0, pushes them apart like a lens.",
			{ min: -100, isUnderAll: true },
		),
	];
};

/** The settings of each shape in a line (`oneLine.focuses`), the rest of the pattern being as it is. */
export const lineShapeSettingsOf = (settings: TPatternSettings) =>
	lineShapeSettings(settings.oneLine.coloring === "focus" && !isOneColor(settings));

/** The settings of each line beside One line's (`oneLine.companions`). */
export const COMPANION_SETTINGS: TOwnSetting<TLineCompanion>[] = [
	{
		type: "choice",
		path: "style",
		name: "Style",
		hint: "Where it goes: down the line's middle, along both its sides, under it like a shadow, or where it's yet to be drawn.",
		options: LINE_COMPANIONS,
		thrown: [],
	},
	percent(
		"width",
		"Width",
		"How wide it is beside the line's own width. A shadow falls that much further off.",
		{ min: 2 },
	),
	percent("strength", "Strength", "How strongly it shows.", { min: 1 }),
];

/** How fine the line has to run inside a shape to draw it well, in px. */
const SHOWS_AT = 9;

/** Where shapes go that were added by a button, one after the other. */
const FREE_SPOTS = [
	[0.5, 0.5],
	[0.82, 0.25],
	[0.18, 0.75],
	[0.82, 0.75],
	[0.18, 0.25],
	[0.5, 0.9],
];

/** The shapes in a line. */
export const placedShapesOf = ({ size: square, oneLine }: TPatternSettings): IPlacedList => {
	const { focuses } = oneLine;
	const withThem = (next: typeof focuses) => ({ oneLine: { ...oneLine, focuses: next } });
	const withOne = (id: string, patch: Partial<TLineShape>) =>
		withThem(focuses.map((one) => (one.id === id ? { ...one, ...patch, isPlaced: true } : one)));

	return {
		id: "shapes",
		name: "Shape",
		names: "Shapes",
		items: focuses.map((one) => {
			const { id, x, y, size } = one;
			const isEverywhere = one.shape === "hills";

			return {
				id,
				x,
				y,
				name: lineShapeNameOf(one),
				isEverywhere,
				// Over its middle low in the picture and under it high up, so it's never out of reach.
				tipIn: isEverywhere
					? undefined
					: ({ width, height }) => {
							const reach = (size * Math.min(width, height)) / 2 / height;

							return clamp(y + (y < 0.5 ? reach : -reach), 0, 1);
						},
			};
		}),
		most: MOST_SHAPES,
		adds: LINE_SHAPES.map((one) => ({
			...one,
			isEverywhere: one.value === "hills" || one.value === "band",
		})),
		withAdded: (at, what) => {
			// Put nowhere, each takes another place than those before it.
			const [x, y] = at ? [at.x, at.y] : FREE_SPOTS[focuses.length % FREE_SPOTS.length];
			const shape = LINE_SHAPES.find(({ value }) => value === what)?.value ?? LINE_SHAPES[0].value;
			const added = OneLineFocusSchema.parse({
				id: freeIdIn(focuses, "f"),
				shape,
				x: thousandths(x),
				y: thousandths(y),
				// As fine inside as it takes for its outline to show, however coarse the line is.
				detail: clamp(Math.round(Math.log2(square / SHOWS_AT)), 1, 3),
				size: focuses.length === 0 ? 0.72 : 0.5,
				isPlaced: true,
			});

			return { patch: withThem([...focuses, added]), id: added.id };
		},
		withMoved: (id, x, y) => withOne(id, { x: thousandths(x), y: thousandths(y) }),
		without: (id) => withThem(focuses.filter((one) => one.id !== id)),
		tipName: "Size",
		withTip: (id, { width, height }, tip) => {
			const y = focuses.find((one) => one.id === id)?.y ?? 0.5;
			const reach = Math.max(y < 0.5 ? tip - y : y - tip, 0) * height;
			const size = (reach * 2) / Math.min(width, height);

			return withOne(id, { size: Math.round(clamp(size, 0.05, 2) * 100) / 100 });
		},
	};
};

/** How each line beside One line's starts: wide and strong enough to be seen for what it is. */
const NEW_COMPANIONS: Record<TLineCompanion["style"], Partial<TLineCompanion>> = {
	inline: { width: 0.3 },
	casing: { width: 0.5, strength: 0.4 },
	shadow: { width: 0.5 },
	track: { width: 0.25, strength: 0.35 },
};

/** The lines beside One line's. */
export const companionListOf = ({ oneLine }: TPatternSettings): IItemList => {
	const { companions } = oneLine;
	const withThem = (next: typeof companions) => ({ oneLine: { ...oneLine, companions: next } });

	return {
		name: "Line",
		names: "Lines beside it",
		items: companions,
		most: MOST_COMPANIONS,
		adds: LINE_COMPANIONS,
		withAdded: (_at, what) => {
			const style = LINE_COMPANIONS.find(({ value }) => value === what)?.value ?? "inline";
			const added = OneLineCompanionSchema.parse({
				...NEW_COMPANIONS[style],
				id: freeIdIn(companions, "c"),
				style,
				isPlaced: true,
			});

			return { patch: withThem([...companions, added]), id: added.id };
		},
		without: (id) => withThem(companions.filter((one) => one.id !== id)),
	};
};
