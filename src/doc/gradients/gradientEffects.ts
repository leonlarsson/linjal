import type { TGradientEffectKind } from "./gradientSchema";

interface IGradientEffectKind {
	id: TGradientEffectKind;
	name: string;
	line: string;
	/** What its amount and size are called, or null where it has none. */
	amount: string;
	/** Whether less than none of it is its opposite. */
	goesBothWays?: boolean;
	size: string | null;
	hasAngle?: boolean;
	starts: { amount: number; size: number; angle?: number };
}

export const GRADIENT_EFFECT_LIST: IGradientEffectKind[] = [
	{
		id: "pattern",
		name: "Pattern",
		line: "Seen through a pattern, each cell of it a piece of cut glass",
		amount: "Strength",
		size: "Size",
		starts: { amount: 0.7, size: 0.5 },
	},
	{
		id: "depth",
		name: "Depth",
		line: "Its light parts are nearer, and it's looked at from where the pointer is",
		amount: "Depth",
		goesBothWays: true,
		size: "Sharpness",
		starts: { amount: 0.5, size: 0.5 },
	},
	{
		id: "lamps",
		name: "Lamps",
		line: "Lit by lamps in the dark, with its light parts raised",
		amount: "Darkness",
		size: "Relief",
		starts: { amount: 0.85, size: 0.55 },
	},
	{
		id: "trails",
		name: "Trails",
		line: "What moves leaves its light behind",
		amount: "Length",
		size: "Light",
		starts: { amount: 0.6, size: 0.4 },
	},
	{
		id: "streaks",
		name: "Streaks",
		line: "Smeared along one way, as from a moving train",
		amount: "Length",
		size: "Width",
		hasAngle: true,
		starts: { amount: 0.6, size: 0.45, angle: 25 },
	},
	{
		id: "stars",
		name: "Stars",
		line: "Stars where it's dark, and a few that glint",
		amount: "Amount",
		size: "Glints",
		hasAngle: true,
		starts: { amount: 0.6, size: 0.5 },
	},
	{
		id: "flutes",
		name: "Fluted glass",
		line: "Seen through ribs of glass",
		amount: "Strength",
		size: "Width",
		hasAngle: true,
		starts: { amount: 0.6, size: 0.5 },
	},
	{
		id: "rings",
		name: "Ringed glass",
		line: "Glass in rings, as a lighthouse has",
		amount: "Strength",
		size: "Width",
		starts: { amount: 0.6, size: 0.5 },
	},
	{
		id: "frost",
		name: "Frosted glass",
		line: "Seen through a rough pane",
		amount: "Strength",
		size: "Roughness",
		starts: { amount: 0.4, size: 0.3 },
	},
	{
		id: "fisheye",
		name: "Fisheye",
		line: "Bulges out at you, or caves in",
		amount: "Bulge",
		goesBothWays: true,
		size: "Reach",
		starts: { amount: 0.7, size: 0.5 },
	},
	{
		id: "mirrors",
		name: "Mirrors",
		line: "One piece of it, again all round",
		amount: "On",
		size: "Count",
		hasAngle: true,
		starts: { amount: 1, size: 0.4 },
	},
	{
		id: "halo",
		name: "Halo",
		line: "What's bright glows past its edge",
		amount: "Strength",
		size: "Reach",
		starts: { amount: 0.5, size: 0.5 },
	},
	{
		id: "prism",
		name: "Prism",
		line: "Its colors come apart",
		amount: "Strength",
		size: "Edges",
		hasAngle: true,
		starts: { amount: 0.4, size: 0.4 },
	},
	{
		id: "bands",
		name: "Bands",
		line: "Steps in place of a blend",
		amount: "Strength",
		size: "Hardness",
		starts: { amount: 0.55, size: 0.5 },
	},
	{
		id: "dots",
		name: "Dots",
		line: "Printed in dots, larger where it's light",
		amount: "Strength",
		size: "Size",
		hasAngle: true,
		starts: { amount: 1, size: 0.45, angle: 45 },
	},
	{
		id: "dither",
		name: "Dither",
		line: "Few tones, and a fine screen of dots between them",
		amount: "Strength",
		size: "Size",
		starts: { amount: 0.6, size: 0.3 },
	},
	{
		id: "pixels",
		name: "Pixels",
		line: "Squares, larger and larger toward one side",
		amount: "Reach",
		size: "Size",
		hasAngle: true,
		starts: { amount: 0.6, size: 0.5, angle: 0 },
	},
	{
		id: "edges",
		name: "Edges",
		line: "Darker toward its edges, or lighter",
		amount: "Darkness",
		goesBothWays: true,
		size: "Size",
		starts: { amount: 0.5, size: 0.5 },
	},
];

export const gradientEffectOf = (id: TGradientEffectKind) =>
	GRADIENT_EFFECT_LIST.find((effect) => effect.id === id) ?? GRADIENT_EFFECT_LIST[0];
