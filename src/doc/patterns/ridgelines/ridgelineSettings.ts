import type { TPattern, TPatternSettings } from "#/doc/patterns/patternSchema";
import {
	MOST_LANDFORMS,
	MOST_LINE_WAVES,
	MOST_ORBS,
	MOST_RIMS,
	RidgelinesOrbSchema,
	RidgelinesRimSchema,
} from "#/doc/patterns/ridgelines/ridgelineSchema";
import { lightnessOf } from "#/lib/color";
import { thousandths } from "#/lib/math";

import { oneColor } from "../sashiko/sashikoSettings";
import { freeIdIn, type IItemList, type IPlacedList, noGlow, percent } from "../settings/items";
import type { IOwnGroup, TOwnSetting } from "../settings/kinds";
import { alikeness, markColorsOf, rampOf } from "../shared/parts";

import {
	isPlain,
	landformNameOf,
	newLandform,
	standOf,
	type TLandform,
	withStandAt,
	withTipAt,
} from "./landforms";
import { newWave, type TLineWave, waveStandOf, withWaveAt, withWaveTip } from "./ridgelineWaves";

const noLandColors = (settings: TPatternSettings) =>
	settings.lineColor !== null && settings.ridgelines.landFill === "none"
		? "Line color is one color. Set it back to Auto first."
		: oneColor(settings);

const noPeakColor = (settings: TPatternSettings) =>
	noLandColors(settings) ??
	(settings.ridgelines.colorsBy === "peaks" ? null : "Color by Peaks first.");

const noSideLight = ({ ridgelines }: TPatternSettings) =>
	ridgelines.lights[0]?.strength ? null : "Turn up Side light first.";

export const hasNoWaves = ({ variant }: TPatternSettings) => variant !== "waves";

/** Massif and Crater are plains, which only what's put on them rises from. */
const noLandOfItsOwn = ({ variant }: TPatternSettings) =>
	isPlain(variant) ? "This land is a plain: only the peaks and valleys on it rise." : null;

export const RIDGELINES_GROUPS: IOwnGroup[] = [
	{
		id: "ridgelines",
		title: "Land",
		keywords: "mountains hills terrain peaks landscape sea",
		settings: [
			percent(
				"ridgelines.spread",
				"Spread",
				"How much of the land rises: at 0% a hill or two, at 100% nearly all of it.",
				{ whyOff: noLandOfItsOwn },
			),
			percent(
				"ridgelines.landShift",
				"Look farther on",
				"Which stretch of the land it is: another part of the same one comes into view, back below 0. Peaks and valleys stay where they're put.",
				{ min: -300, max: 300, whyOff: noLandOfItsOwn },
			),
			percent(
				"ridgelines.likeness",
				"Likeness",
				"How alike each line and the next are: at 0% each is a ridge of its own, at 100% they're one smooth land.",
			),
			percent(
				"ridgelines.sharpness",
				"Sharpness",
				"How pointed the peaks are: at 0% they're rounded.",
				{ thrown: [10, 90], moods: { wild: 1 } },
			),
			percent(
				"ridgelines.winding",
				"Winding",
				"How far the land winds from side to side on its way to the front.",
			),
			percent("ridgelines.tremble", "Tremble", "How much every line trembles, the flat ones too.", {
				thrown: [5, 45],
				moods: { wild: 1 },
			}),
			percent(
				"ridgelines.waveDrift",
				"Own pace",
				"How far each line's waves run at a pace of their own, unlike the lines beside it, as Flow goes: at 0% they all keep in step.",
				{ isLeftOut: hasNoWaves },
			),
			percent(
				"ridgelines.inStepAt",
				"In step at",
				"When in a turn of Flow all lines are in step, their crests in rows through the land.",
				{ isLeftOut: hasNoWaves, ownerPath: "ridgelines.waveDrift" },
			),
		],
	},
	{
		id: "ridgelines-view",
		title: "View",
		keywords: "horizon perspective distance margin room sky planet",
		settings: [
			percent(
				"ridgelines.depth",
				"Depth",
				"How far off the back is: at 0% the lines are evenly apart, at 100% they crowd at the horizon.",
			),
			percent(
				"ridgelines.horizonCurve",
				"Horizon curve",
				"How far the lines bow down towards their ends, as on a small planet.",
			),
			percent(
				"ridgelines.roomAbove",
				"Room above",
				"How much of the height is left over the farthest line.",
				{ max: 90 },
			),
			percent(
				"ridgelines.roomBelow",
				"Room below",
				"How much of the height is left under the nearest line. Below 0, the land runs on past the bottom edge.",
				{ min: -40, max: 90 },
			),
			percent(
				"ridgelines.roomBeside",
				"Room beside",
				"How much of the width is left at either end of the lines. At 0% they run off the edges.",
				{ max: 45 },
			),
			percent(
				"ridgelines.backWidth",
				"Back width",
				"How wide the farthest line is beside the nearest: under 100% the land's sides run together towards the back.",
				{ min: 10 },
			),
		],
	},
	{
		id: "ridgelines-light",
		title: "Land colors",
		keywords: "colour fill mist fog snow light shading sky glow",
		settings: [
			{
				type: "choice",
				path: "ridgelines.landFill",
				name: "Land fill",
				hint: "What fills the land under each line: nothing but the background, its own color, or its color fading down into mist.",
				options: [
					{ value: "none", label: "None" },
					{ value: "flat", label: "Color" },
					{ value: "mist", label: "Mist" },
				],
				thrown: ["none"],
			},
			{
				type: "choice",
				path: "ridgelines.colorsBy",
				name: "Color by",
				hint: "What the land takes its colors by: each line's place from the horizon to the front, how high the land is, each line's place but for the peaks in the last color, or the last color alone.",
				options: [
					{ value: "line", label: "Line" },
					{ value: "height", label: "Height" },
					{ value: "peaks", label: "Peaks" },
					{ value: "one", label: "One" },
				],
				thrown: ["line"],
				whyOff: noLandColors,
			},
			percent(
				"ridgelines.peakLine",
				"Last color at",
				"How high up the last color is reached, as a share of the highest peak.",
				{
					min: 5,
					thrown: [45, 75],
					ownerPath: "ridgelines.colorsBy",
					whyOff: (settings) =>
						noLandColors(settings) ??
						(settings.ridgelines.colorsBy === "height" ? null : "Color by Height first."),
				},
			),
			percent(
				"ridgelines.peakBands.*.from",
				"Peaks from",
				"How high up the peaks' color begins, as a share of the highest peak.",
				{ min: 5, ownerPath: "ridgelines.colorsBy", whyOff: noPeakColor },
			),
			percent(
				"ridgelines.peakBands.*.tone",
				"Peaks color",
				"Which color the peaks take: at 0% the second one, at 100% the last.",
				{ ownerPath: "ridgelines.colorsBy", whyOff: noPeakColor },
			),
			percent(
				"ridgelines.lights.*.strength",
				"Side light",
				"How strongly the slopes are lit from the right, the other side in shade. Below 0, from the left.",
				{ min: -100 },
			),
			percent(
				"ridgelines.lights.*.tint",
				"Side light tint",
				"How much of a color the light has: at 0% it's all but white.",
				{ ownerPath: "ridgelines.lights.*.strength", label: "Tint", whyOff: noSideLight },
			),
			percent(
				"ridgelines.lights.*.tone",
				"Side light color",
				"Which color that is: at 0% the second one, at 100% the last.",
				{
					ownerPath: "ridgelines.lights.*.strength",
					label: "Tint color",
					whyOff: (settings) =>
						noSideLight(settings) ??
						(settings.ridgelines.lights[0]?.tint ? oneColor(settings) : "Turn up Tint first."),
				},
			),
			percent("ridgelines.haze", "Haze", "How much the far lines fade into the background."),
			percent(
				"ridgelines.skyLight",
				"Sky light",
				"How much the sky lights up towards the horizon.",
				{
					whyOff: ({ ridgelines }) =>
						ridgelines.roomBeside >= 0.005
							? "The land has to reach the edges: set Room beside to 0% first."
							: ridgelines.roomAbove === 0
								? "There's no sky: turn up Room above first."
								: null,
				},
			),
		],
	},
	{
		id: "ridgelines-lines",
		title: "Drawing",
		keywords: "cut covered see-through plotter thickness neon",
		settings: [
			{
				type: "choice",
				path: "ridgelines.hiddenLines",
				name: "Hidden lines",
				hint: "What becomes of lines behind nearer land: cut off where it begins, as a plotter needs them, covered by it, or shown.",
				options: [
					{ value: "cut", label: "Cut" },
					{ value: "covered", label: "Covered" },
					{ value: "shown", label: "Shown" },
				],
				thrown: ["cut"],
			},
			{
				type: "number",
				path: "ridgelines.widthGrowth",
				name: "Front width",
				hint: "How much wider the nearest line is than the farthest: at 0 they're alike, at 1 it's twice as wide.",
				min: 0,
				max: 6,
				step: 0.1,
				thrown: [0, 1.5],
			},
			{
				type: "number",
				path: "ridgelines.crossLineCount",
				name: "Cross lines",
				hint: "How many lines run from the horizon to the front, across the others, making the land a net.",
				min: 0,
				max: 80,
				step: 1,
			},
			{
				type: "number",
				path: "ridgelines.glowStrength",
				name: "Glow",
				hint: "How strongly the lines glow.",
				min: 0,
				max: 3,
				step: 0.05,
			},
			{
				type: "number",
				path: "ridgelines.glowReach",
				name: "Glow reach",
				hint: "How far the glow spreads.",
				min: 0,
				max: 120,
				step: 1,
				suffix: "px",
				isInPx: true,
				ownerPath: "ridgelines.glowStrength",
				label: "Reach",
				whyOff: ({ ridgelines }) => noGlow(ridgelines.glowStrength),
			},
		],
	},
];

export type TRim = TPattern["ridgelines"]["rims"][number];

/** The settings of each wave the lines of a land run in (`ridgelines.waves`). */
export const LINE_WAVE_SETTINGS: TOwnSetting<TLineWave>[] = [
	percent("height", "Height", "How high it rises, as a share of Land height. Waves add up.", {
		max: 200,
		whyOff: (_, whole) => (whole?.height === 0 ? "Turn up Land height first." : null),
	}),
	percent(
		"length",
		"Length",
		"How far it is from one crest to the next, as a share of the land's Size.",
		{ min: 5, max: 400 },
	),
	{
		type: "number",
		path: "angle",
		name: "Direction",
		hint: "Which way it rolls: along the lines at 0°, towards you at 90°, away from you at -90°.",
		min: -180,
		max: 180,
		step: 1,
		suffix: "°",
	},
	percent("x", "Across", "Where it's highest, across the land: 50% is the middle."),
	percent("y", "Down", "Where it's highest, from the back of the land at 0% to its front."),
	percent("width", "Width", "How far it spreads to the sides, against the land's Spread.", {
		min: 10,
		max: 600,
	}),
	percent("depth", "Depth", "How far it spreads to the back and the front.", {
		min: 10,
		max: 600,
	}),
	{
		type: "number",
		path: "turns",
		name: "Speed",
		hint: "How many crests go by in each turn of Flow, a little more or fewer on each line. Below 0, the other way.",
		min: -120,
		max: 120,
		step: 1,
	},
	percent(
		"place",
		"Middle",
		"What's where it's highest when the lines are in step: a crest at 0%, a trough at 50%.",
	),
];

/** The settings of each rim round a land (`ridgelines.rims`). */
export const RIM_SETTINGS: TOwnSetting<TRim>[] = [
	{
		type: "number",
		path: "width",
		name: "Width",
		hint: "How wide it is beside the nearest line, which is 1.",
		min: 0.1,
		max: 12,
		step: 0.1,
	},
	percent("offset", "Offset", "How far out from the land it runs.", { max: 30 }),
	percent(
		"drop",
		"Front",
		"How far down the front of the slab goes, as a share of the picture. At 0% it's flat.",
	),
	percent("tone", "Color", "Which color it takes: at 0% the second one, at 100% the last."),
	percent("opacity", "Opacity", "How strongly it shows.", { min: 1 }),
];

export type TOrb = TPattern["ridgelines"]["orbs"][number];

/** The settings of each sun, moon or planet behind Ridgelines (`ridgelines.orbs`). */
export const ORB_SETTINGS: TOwnSetting<TOrb>[] = [
	{
		type: "choice",
		path: "style",
		name: "Style",
		hint: "How it's drawn: whole, fading out downward, as a ring, or in lines like the land.",
		options: [
			{ value: "full", label: "Full" },
			{ value: "fading", label: "Fade" },
			{ value: "ring", label: "Ring" },
			{ value: "lines", label: "Lines" },
		],
		thrown: [],
	},
	{
		type: "number",
		path: "angle",
		name: "Angle",
		hint: "Which way its lines run or it fades. At 0° the lines are level and it fades downward, at 90° they're upright and it fades to the left.",
		min: -180,
		max: 180,
		step: 1,
		suffix: "°",
		whyOff: ({ style }) =>
			style === "full" || style === "ring"
				? `Drawn ${style === "full" ? "full" : "as a ring"}, it's the same all round. Choose Fade or Lines to turn it.`
				: null,
	},
	percent(
		"fillOpacity",
		"Fill",
		"How much it hides of the suns and moons behind it. At 100% it's solid, and at 0% they show through. The sky always shows, so it changes nothing until one is behind it.",
		{
			whyOff: ({ style }) =>
				style === "full"
					? "Drawn full, it's solid. Choose Fade, Ring or Lines to see through it."
					: null,
		},
	),
	percent("size", "Size", "How wide it is, as a share of the picture's shorter side.", {
		min: 2,
		max: 150,
	}),
	percent("x", "Across", "How far across the picture it is: 50% is the middle."),
	percent("y", "Down", "How far down the picture it is."),
	percent("tone", "Color", "Which color it has: at 0% the second one, at 100% the last."),
	{
		...percent<TOrb>(
			"separation",
			"Separation",
			"How clearly it stands out from what's behind it: one of its color there takes on a little of the sky's, and a ring or lines leave a gap round them. At 0% suns of one color melt into one.",
		),
		isUnderAll: true,
	},
	percent("halo", "Halo", "How strongly the air round it is lit."),
	percent(
		"shine",
		"Reflection",
		"How much of its light lies on the lines in front of it, as on water.",
	),
	percent(
		"slopeLight",
		"Slope light",
		"How strongly it lights the slopes that face it, those that face away in shade.",
	),
];

/** The settings of each peak and valley put on a land (`ridgelines.landforms`). */
export const LANDFORM_SETTINGS: TOwnSetting<TLandform>[] = [
	percent(
		"height",
		"Height",
		"How high it rises from the land. Below 0% it's a valley, sunk that deep.",
		{ min: -100 },
	),
	percent("width", "Width", "How wide it is, as a share of the land's width.", {
		min: 3,
		max: 200,
	}),
	{
		type: "choice",
		path: "shape",
		name: "Shape",
		hint: "What rises there: a mountain with lower summits round it, or a crater, a ring of them.",
		options: [
			{ value: "mountain", label: "Mountain" },
			{ value: "crater", label: "Crater" },
		],
		thrown: [],
		whyOff: ({ height }) =>
			height < 0 ? "A valley has no summits. Raise its height first." : null,
	},
	percent("x", "Across", "How far across the picture it is: 50% is the middle."),
	percent(
		"y",
		"Down",
		"Where its foot is, down the picture: the farther down, the nearer it stands.",
	),
];

/** Another orb's size beside those there: a smaller one and a larger one in turn, none like the last. */
const NEXT_SIZES = [0.13, 0.08, 0.18, 0.05, 0.1];

/** How finely the sky is searched for a place for it. */
const PLACES_ASKED = 24;

/**
 * Another orb: where it's put, or, put nowhere, where the sky has most room for it, clear of the
 * others, the land and the picture's edge. It's another size and another color than those there.
 */
export const newOrb = (
	{ colors, ridgelines }: Pick<TPatternSettings, "colors" | "ridgelines">,
	at?: { x: number; y: number },
): TOrb => {
	const { orbs, roomAbove } = ridgelines;
	const made = RidgelinesOrbSchema.parse({ id: freeIdIn(orbs, "o"), isPlaced: true });

	if (orbs.length === 0) {
		// The first stands on the horizon, a little of it behind the land.
		const y = Math.max(roomAbove - 0.14, 0.12);

		return { ...made, x: thousandths(at?.x ?? 0.5), y: thousandths(at?.y ?? y) };
	}

	const largest = orbs.reduce((best, orb) => (orb.size > best.size ? orb : best));
	const wanted = largest.size < 0.2 ? 0.34 : NEXT_SIZES[(orbs.length - 1) % NEXT_SIZES.length];
	// The colors there are to draw with, the clearest on the ground first, and the least used of them.
	const last = Math.max(colors.length - 2, 1);
	const marks = markColorsOf(colors);
	const tones = colors
		.slice(1)
		.map((color, i) => ({
			tone: Math.round((i / last) * 100) / 100,
			clear: Math.abs(lightnessOf(color) - lightnessOf(colors[0])),
		}))
		.filter(({ clear }) => clear > 0.3)
		.sort((a, b) => b.clear - a.clear);
	const usedBy = (tone: number) =>
		orbs.filter((orb) => Math.abs(orb.tone - tone) < 0.5 / last).length;
	/** The best place in the sky for one of this size, and how much room there is round it. */
	const placeFor = (size: number) => {
		// As in a square picture, which has the least room there can be.
		const roomAt = (x: number, y: number) =>
			Math.min(
				// The land's peaks stand up into the lower part of the sky.
				(Math.max(roomAbove, 0.16) * 0.8 - y) * 1.2,
				(y - size / 2) * 1.6,
				(x - size / 2) * 1.2,
				(1 - x - size / 2) * 1.2,
				...orbs.map((orb) => Math.hypot(orb.x - x, orb.y - y) - (orb.size + size) / 2),
			);
		let best = { size, x: 0.5, y: size, room: Number.NEGATIVE_INFINITY };

		for (let i = 1; i < PLACES_ASKED; i++) {
			for (let k = 1; k < PLACES_ASKED; k++) {
				const [x, y] = [i / PLACES_ASKED, (k / PLACES_ASKED) * Math.max(roomAbove, 0.2)];
				// Past what a sky needs, more room is no better: near the others they read as one sky.
				const room = Math.min(roomAt(x, y), 0.09) - Math.hypot(largest.x - x, largest.y - y) * 0.02;
				best = room > best.room ? { size, x, y, room } : best;
			}
		}

		return best;
	};
	// In a full sky, a smaller one.
	const places = [1, 0.7, 0.5].map((by) => placeFor(Math.round(wanted * by * 100) / 100));
	const best = places.find(({ room }) => room > 0.02) ?? places[places.length - 1];
	const size = at ? wanted : best.size;
	const { x, y } = at ?? best;
	// Easy to tell from those it's put before, if there's a color that is.
	const overlapped = orbs.filter((orb) => Math.hypot(orb.x - x, orb.y - y) < (orb.size + size) / 2);
	const lostOn = (tone: number) =>
		overlapped.reduce(
			(sum, orb) => sum + alikeness(rampOf(marks, orb.tone), rampOf(marks, tone)),
			0,
		);
	const worse = (one: number, other: number) =>
		lostOn(one) - lostOn(other) || usedBy(one) - usedBy(other);
	const tone = tones.reduce(
		(chosen, one) => (worse(one.tone, chosen) < 0 ? one.tone : chosen),
		tones[0]?.tone ?? 1,
	);

	return {
		...made,
		size,
		tone,
		x: thousandths(x),
		y: thousandths(y),
		halo: Math.round(largest.halo * 70) / 100,
		shine: Math.round(largest.shine * 60) / 100,
		slopeLight: Math.round(largest.slopeLight * 50) / 100,
	};
};

export const placedLandformsOf = ({ ridgelines }: TPatternSettings): IPlacedList => {
	const { landforms } = ridgelines;
	const withThem = (next: TLandform[]) => ({ ridgelines: { ...ridgelines, landforms: next } });
	const withOne = (id: string, change: (one: TLandform) => TLandform) =>
		withThem(landforms.map((one) => (one.id === id ? change(one) : one)));

	return {
		id: "landforms",
		name: "Peak or valley",
		names: "Peaks and valleys",
		items: landforms.map((one) => ({
			id: one.id,
			x: one.x,
			y: standOf(one, ridgelines, { width: 1, height: 1 }).y,
			name: landformNameOf(one),
			tipIn: (size) => standOf(one, ridgelines, size).tip,
		})),
		most: MOST_LANDFORMS,
		adds: [
			{ value: "peak", label: "Peak" },
			{ value: "valley", label: "Valley" },
		],
		withAdded: (at, what) => {
			const added = newLandform({ ridgelines }, freeIdIn(landforms, "p"), what === "valley", at);

			return { patch: withThem([...landforms, added]), id: added.id };
		},
		withMoved: (id, x, y) => withOne(id, (one) => withStandAt(one, ridgelines, [x, y])),
		without: (id) => withThem(landforms.filter((one) => one.id !== id)),
		tipName: "Height",
		withTip: (id, size, tip) => withOne(id, (one) => withTipAt(one, ridgelines, size, tip)),
	};
};

/** The waves the lines of a land run in, each where it's highest. */
export const placedWavesOf = (settings: TPatternSettings): IPlacedList => {
	const { ridgelines } = settings;
	const { waves } = ridgelines;
	const withThem = (next: TLineWave[]) => ({ ridgelines: { ...ridgelines, waves: next } });

	return {
		id: "waves",
		name: "Wave",
		names: "Waves",
		items: waves.map((one) => {
			const { x, y } = waveStandOf(one, settings, { width: 1, height: 1 });

			return { id: one.id, x, y, tipIn: (size) => waveStandOf(one, settings, size).tip };
		}),
		most: MOST_LINE_WAVES,
		withAdded: (at) => {
			const added = newWave(settings, freeIdIn(waves, "w"), at);

			return { patch: withThem([...waves, added]), id: added.id };
		},
		withMoved: (id, x, y) =>
			withThem(waves.map((one) => (one.id === id ? withWaveAt(ridgelines, one, x, y) : one))),
		without: (id) => withThem(waves.filter((one) => one.id !== id)),
		tipName: "Height",
		withTip: (id, size, tip) =>
			withThem(waves.map((one) => (one.id === id ? withWaveTip(one, settings, size, tip) : one))),
	};
};

export const placedOrbsOf = (settings: TPatternSettings): IPlacedList => {
	const { ridgelines } = settings;
	const withOrbs = (orbs: TOrb[]) => ({ ridgelines: { ...ridgelines, orbs } });

	return {
		id: "orbs",
		name: "Sun or moon",
		names: "Suns and moons",
		items: ridgelines.orbs,
		most: MOST_ORBS,
		withAdded: (at) => {
			const added = newOrb(settings, at);

			return { patch: withOrbs([...ridgelines.orbs, added]), id: added.id };
		},
		withMoved: (id, x, y) =>
			withOrbs(
				ridgelines.orbs.map((orb) =>
					orb.id === id ? { ...orb, x: thousandths(x), y: thousandths(y), isPlaced: true } : orb,
				),
			),
		without: (id) => withOrbs(ridgelines.orbs.filter((orb) => orb.id !== id)),
	};
};

/** The rims round a land. */
export const rimListOf = ({ ridgelines }: TPatternSettings): IItemList => {
	const { rims } = ridgelines;
	const withThem = (next: typeof rims) => ({ ridgelines: { ...ridgelines, rims: next } });

	return {
		name: "Rim",
		names: "Rims",
		items: rims,
		most: MOST_RIMS,
		withAdded: () => {
			// Another goes round the last, like it.
			const last = rims.at(-1);
			const added = RidgelinesRimSchema.parse({
				...(last && { ...last, offset: Math.min(last.offset + 0.02, 0.3), drop: 0 }),
				id: freeIdIn(rims, "r"),
				isPlaced: true,
			});

			return { patch: withThem([...rims, added]), id: added.id };
		},
		without: (id) => withThem(rims.filter((one) => one.id !== id)),
	};
};

/** Each peak's and valley's where the lines run in waves: how much of it does too. */
export const WAVED_LANDFORM_SETTINGS: TOwnSetting<TLandform>[] = [
	...LANDFORM_SETTINGS,
	percent(
		"waveShare",
		"Wave share",
		"How much of it runs in the lines' waves. At 0% it stands still among them.",
	),
];

/** The settings of each peak and valley (`ridgelines.landforms`), the rest being as it is. */
export const landformSettingsOf = (settings: TPatternSettings) =>
	hasNoWaves(settings) ? LANDFORM_SETTINGS : WAVED_LANDFORM_SETTINGS;
