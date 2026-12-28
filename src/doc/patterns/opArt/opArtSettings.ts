import { MOST_WARPS } from "#/doc/patterns/opArt/opArtSchema";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { thousandths } from "#/lib/math";

import { oneColor } from "../sashiko/sashikoSettings";
import { freeIdIn, type IPlacedList, percent, withOneMoreBend } from "../settings/items";
import type { IOwnGroup, TOwnSetting } from "../settings/kinds";

import type { TWarp } from "./opArt";
import { newWarp, sizeTipIn, type TTunnel, WARP_ADDS, warpNameOf, withSizeTip } from "./opArtLook";

/** Whether there's nothing for a light on Op art to shade. */
const isFlatOpArt = ({ opArt }: TPatternSettings) =>
	!opArt.warps.some(({ kind }) => kind === "bulge" || kind === "roll");

export const OP_ART_GROUPS: IOwnGroup[] = [
	{
		id: "op-art",
		title: "Figure",
		keywords: "optical illusion bend warp strength ink checkerboard stripes dots cubes tunnel",
		settings: [
			percent(
				"opArt.overallStrength",
				"Overall strength",
				"How strongly all the warps and twists bend the figure together, each keeping its own strength beside the others.",
				{
					max: 200,
					moods: { wild: 1 },
					whyOff: ({ variant, opArt }) =>
						opArt.warps.length > 0 ||
						(variant === "tunnel" && opArt.tunnels.some((one) => one.twist))
							? null
							: "Add a warp first.",
				},
			),
			percent(
				"opArt.inkShare",
				"Ink",
				"How much of the figure is ink. The rest is the background. On cubes, how dark their lighter side is.",
				{ min: 10, max: 90 },
			),
			{
				type: "choice",
				path: "opArt.inksBy",
				name: "Ink colors",
				hint: "What the figure is inked in: the second color alone, or each color after the first in turn.",
				options: [
					{ value: "one", label: "One" },
					{ value: "turn", label: "In turn" },
				],
				thrown: ["one"],
				whyOff: (settings) => oneColor(settings),
			},
		],
	},
	{
		id: "op-art-light",
		title: "Shading",
		keywords: "light shadow ball sphere round shade 3d",
		settings: [
			percent(
				"opArt.lights.*.strength",
				"Shading",
				"How dark bulges and rolls turn away from the light, so they look round. Pinches darken towards their middle.",
				{ isLeftOut: isFlatOpArt },
			),
			{
				type: "number",
				path: "opArt.lights.*.angle",
				name: "Light angle",
				hint: "Where the light comes from: 0° from above, 90° from the right.",
				min: -180,
				max: 180,
				step: 1,
				suffix: "°",
				ownerPath: "opArt.lights.*.strength",
				isLeftOut: (settings) => isFlatOpArt(settings) || !settings.opArt.lights[0]?.strength,
			},
		],
	},
];

const isNoWave = ({ kind }: TWarp) => kind !== "wave";

/** Why nothing bends an Op art, however strong each warp and twist of it is. */
const whyNothingBends = (whole?: TPatternSettings) =>
	whole?.opArt.overallStrength === 0 ? "Turn up Overall strength first." : null;

/** The color that gathers in a warp or round a tunnel: how much, and which. */
const accentSettings = <T extends { accentStrength: number }>(hint: string): TOwnSetting<T>[] => [
	percent("accentStrength", "Accent", hint, {
		whyOff: (_, whole) => (whole ? oneColor(whole) : null),
	}),
	{
		...percent<T>(
			"tone",
			"Accent color",
			"Which color that is: at 0% the second one, at 100% the last.",
			{
				ownerPath: "accentStrength",
				label: "Color",
				whyOff: ({ accentStrength }, whole) =>
					(whole ? oneColor(whole) : null) ?? (accentStrength > 0 ? null : "Turn up Accent first."),
			},
		),
		isUnderAll: true,
	},
];

/** The settings of each place Op art's figure is bent (`opArt.warps`), the ones reached for first. */
const EACH_WARP_SETTING: TOwnSetting<TWarp>[] = [
	{
		type: "choice",
		path: "kind",
		name: "Kind",
		hint: "What it does to the figure: swells its middle, turns it, swells a strip across the picture, or waves. Below 0% strength a bulge pinches and a roll folds.",
		options: [
			{ value: "bulge", label: "Bulge" },
			{ value: "twirl", label: "Twirl" },
			{ value: "roll", label: "Roll" },
			{ value: "wave", label: "Wave" },
		],
		thrown: [],
	},
	percent(
		"strength",
		"Strength",
		"How strong it is. Below 0% a bulge is a pinch and a roll a fold, and a twirl or a wave goes the other way.",
		{ min: -100 },
	),
	percent("size", "Size", "How wide it is, as a share of the picture's shorter side.", {
		min: 5,
		max: 300,
	}),
	{
		type: "number",
		path: "angle",
		name: "Angle",
		hint: "Which way it runs: 0° is across, 90° down.",
		min: -180,
		max: 180,
		step: 1,
		suffix: "°",
		// The others are round, the same every way.
		isLeftOut: ({ kind }) => kind !== "roll" && kind !== "wave",
	},
	{
		type: "number",
		path: "waveCount",
		name: "Waves",
		hint: "How many waves there are across it.",
		min: 0.5,
		max: 12,
		step: 0.5,
		isLeftOut: isNoWave,
	},
	{
		...percent<TWarp>(
			"waveShift",
			"Wave position",
			"How far the waves have run on: 100% is one whole wave.",
			{ min: -300, max: 300 },
		),
		isLeftOut: isNoWave,
		isUnderAll: true,
	},
	{
		...percent<TWarp>(
			"rim",
			"Edge",
			"How it ends: at 0% it runs out softly, at 100% at a clear edge, like a ball's.",
		),
		isUnderAll: true,
	},
	...accentSettings<TWarp>("How much of a color gathers in its middle."),
	percent("x", "Across", "How far across the picture its middle is."),
	percent("y", "Down", "How far down the picture its middle is."),
];

/** The same, each saying so when Overall strength holds every warp down to nothing. */
export const WARP_SETTINGS = EACH_WARP_SETTING.map(
	(one): TOwnSetting<TWarp> => ({
		...one,
		whyOff: (warp, whole) => whyNothingBends(whole) ?? one.whyOff?.(warp, whole) ?? null,
	}),
);

/** The settings of each tunnel (`opArt.tunnels`): how it winds, its color, and where its far end is. */
export const TUNNEL_SETTINGS: TOwnSetting<TTunnel>[] = [
	percent(
		"twist",
		"Twist",
		"How far the way in winds round it. Below 0% it winds the other way, and at 0% it goes straight in.",
		{ min: -100, whyOff: (_, whole) => whyNothingBends(whole) },
	),
	...accentSettings<TTunnel>("How much of a color gathers round it."),
	percent("x", "Across", "How far across the picture its end is."),
	percent("y", "Down", "How far down the picture its end is."),
];

export const placedWarpsOf = (settings: TPatternSettings): IPlacedList => {
	const { opArt } = settings;
	const { warps } = opArt;
	const withThem = (next: TWarp[]) => ({ opArt: { ...opArt, warps: next } });
	const withOne = (id: string, change: (one: TWarp) => TWarp) =>
		withThem(warps.map((one) => (one.id === id ? change(one) : one)));

	return {
		id: "warps",
		name: "Warp",
		names: "Warps",
		items: warps.map((one) => ({
			id: one.id,
			x: one.x,
			y: one.y,
			name: warpNameOf(one),
			tipIn: (size) => sizeTipIn(one, size),
		})),
		most: MOST_WARPS,
		adds: WARP_ADDS,
		withAdded: (at, what) => {
			const added = newWarp(settings, freeIdIn(warps, "w"), what, at && [at.x, at.y]);

			return { patch: withOneMoreBend(opArt, { warps: [...warps, added] }), id: added.id };
		},
		withMoved: (id, x, y) =>
			withOne(id, (one) => ({ ...one, x: thousandths(x), y: thousandths(y), isPlaced: true })),
		without: (id) => withThem(warps.filter((one) => one.id !== id)),
		tipName: "Size",
		withTip: (id, size, tip) => withOne(id, (one) => withSizeTip(one, size, tip, [0.05, 3])),
	};
};
