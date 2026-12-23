import { contrastOf, mixColors } from "#/lib/color";

/** What letters this large need to be read, by WCAG. */
export const LEAST_CONTRAST = 3;

export interface INameTones {
	/** What's round the letters: near one another, so nothing there reads as a letter. */
	quiet: [string, string, string];
	/** What's in them: each stands out from every quiet one. */
	loud: [string, string, string];
}

/** Colors that go together: a ground, what it shades towards, and those that stand out from both. */
export interface INamePalette {
	name: string;
	ground: string;
	toward: string;
	loud: [string, string, string];
}

/**
 * The colors a word's picture is given one of. A word keeps its picture for good, so these stay
 * as they are, in this order: another is another word's picture changed.
 */
export const NAME_PALETTES: INamePalette[] = [
	{ name: "Dusk", ground: "#1d1b4b", toward: "#5a2fd0", loud: ["#ff3d81", "#ff8a5c", "#ffc53d"] },
	{
		name: "Deep sea",
		ground: "#04162e",
		toward: "#0b4f8a",
		loud: ["#19b3c4", "#7fe0d0", "#d6fbef"],
	},
	{ name: "Ember", ground: "#1f0a0a", toward: "#8a1c1c", loud: ["#f25c1f", "#ff9a3d", "#ffd98a"] },
	{ name: "Forest", ground: "#0b1f17", toward: "#1f6b47", loud: ["#7fc96b", "#c2e07a", "#f6f3cf"] },
	{ name: "Candy", ground: "#2b1055", toward: "#7a2a8f", loud: ["#ff5fa2", "#ffa9cb", "#fff1b8"] },
	{ name: "Ice", ground: "#0a1128", toward: "#274690", loud: ["#6fa3ea", "#b5d3fa", "#f4f9ff"] },
	{ name: "Neon", ground: "#0a0a14", toward: "#1b3a5c", loud: ["#00e5ff", "#ff4fe0", "#f9f871"] },
	{ name: "Clay", ground: "#2d1e17", toward: "#8a4a33", loud: ["#e39a5c", "#f0c48f", "#fbeedb"] },
	{ name: "Ink", ground: "#101014", toward: "#3a3a46", loud: ["#9a9aa8", "#cfcfd6", "#ffffff"] },
	{ name: "Plum", ground: "#1a0b2e", toward: "#5b2a86", loud: ["#d66fdb", "#f0a6ee", "#ffe0f8"] },
	{ name: "Sunset", ground: "#2a0f3d", toward: "#8a2c68", loud: ["#ff7a59", "#ffae7d", "#ffe0b5"] },
	{ name: "Rust", ground: "#190612", toward: "#4a0a2a", loud: ["#ff3b30", "#f5c509", "#2ae77d"] },
	{
		name: "Night shift",
		ground: "#0d0d0c",
		toward: "#3a3a30",
		loud: ["#ffd60a", "#ffef8a", "#fffdf0"],
	},
	{ name: "Acid", ground: "#0b0c0e", toward: "#26331a", loud: ["#c6f432", "#8fe388", "#f1f3ee"] },
	{ name: "Arcade", ground: "#120a33", toward: "#3d1a8c", loud: ["#00f0c8", "#ff5ac8", "#ffe45c"] },
	{ name: "Aurora", ground: "#061a24", toward: "#0f4a52", loud: ["#34e0a1", "#8af0e0", "#d9c8ff"] },
	{ name: "Cherry", ground: "#2a0612", toward: "#7a0f2e", loud: ["#ff6b7d", "#ffb3a7", "#ffeadf"] },
	{
		name: "Blue note",
		ground: "#0b1a52",
		toward: "#2643c8",
		loud: ["#ff9f5a", "#ffd27d", "#fdf4e0"],
	},
	{
		name: "Rose garden",
		ground: "#14261c",
		toward: "#2f5a40",
		loud: ["#ff8fa3", "#ffc2a8", "#fdf0dc"],
	},
	{ name: "Cobalt", ground: "#1f3fd6", toward: "#1730a0", loud: ["#ffd166", "#ffe9b8", "#ffffff"] },
	{ name: "Tomato", ground: "#c4240f", toward: "#8f1508", loud: ["#ffc46b", "#ffe0ad", "#fff6e8"] },
	{ name: "Violet", ground: "#5b21b6", toward: "#43158c", loud: ["#ffb4e6", "#ffe08a", "#ffffff"] },
	{
		name: "Emerald",
		ground: "#0a6b4e",
		toward: "#07503b",
		loud: ["#ffd97a", "#d9f99d", "#fffbe8"],
	},
	{
		name: "Magenta",
		ground: "#a8126a",
		toward: "#7d0c50",
		loud: ["#ffd0a8", "#ffe9d6", "#ffb3dd"],
	},
	{ name: "Paper", ground: "#f4efe6", toward: "#d9cbb3", loud: ["#2e2a26", "#a3401f", "#1f4e5f"] },
	{
		name: "Primary",
		ground: "#f6efdf",
		toward: "#ecd9a8",
		loud: ["#1f4e9c", "#d4301d", "#16213a"],
	},
	{ name: "Mint", ground: "#dff7ea", toward: "#a9e5cc", loud: ["#0b4f4a", "#0e7a5f", "#14213d"] },
	{ name: "Blush", ground: "#ffe9e4", toward: "#ffc6bf", loud: ["#7a1236", "#c21e56", "#2b0a3d"] },
	{ name: "Sky", ground: "#e4f1ff", toward: "#b5d8fa", loud: ["#123a8c", "#1d63d1", "#0b1430"] },
	{ name: "Butter", ground: "#fff3c4", toward: "#ffdf7a", loud: ["#5a1a8c", "#c0281f", "#1f1440"] },
	{ name: "Lilac", ground: "#f1e6ff", toward: "#d9c2fa", loud: ["#4a1d96", "#a0208f", "#1c1038"] },
	{
		name: "Caution",
		ground: "#ffd60a",
		toward: "#ffb700",
		loud: ["#0d0d0c", "#6b1f00", "#3b1e6b"],
	},
	{
		name: "Tangerine",
		ground: "#ff8a3d",
		toward: "#ffab5c",
		loud: ["#2a0f3d", "#6b0f2e", "#0d1b4c"],
	},
	{ name: "Aqua", ground: "#3fe0d0", toward: "#8af0e4", loud: ["#06283d", "#5a1070", "#0b4a4f"] },
	{
		name: "Bubblegum",
		ground: "#ff9ec4",
		toward: "#ffc0d9",
		loud: ["#4a0d3d", "#8a0f3e", "#1d1b5c"],
	},
	{ name: "Lime", ground: "#c6f432", toward: "#dcf87a", loud: ["#0b1f17", "#1a3d7a", "#4a1259"] },
];

const worstOf = (some: string[], others: string[]) =>
	Math.min(...some.flatMap((one) => others.map((other) => contrastOf(one, other))));

/** A palette's tones: its ground shaded as far as its loud colors still stand out from. */
export const tonesOf = ({ ground, toward, loud }: INamePalette): INameTones => {
	const shadedBy = (reach: number): INameTones["quiet"] => [
		ground,
		mixColors(ground, toward, reach / 2),
		mixColors(ground, toward, reach),
	];
	let reach = 1;
	// A little more than the least, for the colors halfway between two loud ones.
	while (worstOf(shadedBy(reach), loud) < LEAST_CONTRAST * 1.12 && reach > 0.02) {
		reach *= 0.85;
	}
	return { quiet: shadedBy(reach), loud };
};
