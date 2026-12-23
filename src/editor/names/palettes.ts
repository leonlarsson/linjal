/** Colors that go together: a ground, and those that stand out from it. */
export interface INamePalette {
	name: string;
	ground: string;
	loud: [string, string, string];
}

/**
 * The colors a word's picture is given one of. A word keeps its picture for good, so these stay
 * as they are, in this order: another is another word's picture changed.
 */
export const NAME_PALETTES: INamePalette[] = [
	{ name: "Dusk", ground: "#1d1b4b", loud: ["#ff3d81", "#ff8a5c", "#ffc53d"] },
	{
		name: "Deep sea",
		ground: "#04162e",
		loud: ["#19b3c4", "#7fe0d0", "#d6fbef"],
	},
	{ name: "Ember", ground: "#1f0a0a", loud: ["#f25c1f", "#ff9a3d", "#ffd98a"] },
	{ name: "Forest", ground: "#0b1f17", loud: ["#7fc96b", "#c2e07a", "#f6f3cf"] },
	{ name: "Candy", ground: "#2b1055", loud: ["#ff5fa2", "#ffa9cb", "#fff1b8"] },
	{ name: "Ice", ground: "#0a1128", loud: ["#6fa3ea", "#b5d3fa", "#f4f9ff"] },
	{ name: "Neon", ground: "#0a0a14", loud: ["#00e5ff", "#ff4fe0", "#f9f871"] },
	{ name: "Clay", ground: "#2d1e17", loud: ["#e39a5c", "#f0c48f", "#fbeedb"] },
	{ name: "Ink", ground: "#101014", loud: ["#9a9aa8", "#cfcfd6", "#ffffff"] },
	{ name: "Plum", ground: "#1a0b2e", loud: ["#d66fdb", "#f0a6ee", "#ffe0f8"] },
	{ name: "Sunset", ground: "#2a0f3d", loud: ["#ff7a59", "#ffae7d", "#ffe0b5"] },
	{ name: "Rust", ground: "#190612", loud: ["#ff3b30", "#f5c509", "#2ae77d"] },
	{
		name: "Night shift",
		ground: "#0d0d0c",
		loud: ["#ffd60a", "#ffef8a", "#fffdf0"],
	},
	{ name: "Acid", ground: "#0b0c0e", loud: ["#c6f432", "#8fe388", "#f1f3ee"] },
	{ name: "Arcade", ground: "#120a33", loud: ["#00f0c8", "#ff5ac8", "#ffe45c"] },
	{ name: "Aurora", ground: "#061a24", loud: ["#34e0a1", "#8af0e0", "#d9c8ff"] },
	{ name: "Cherry", ground: "#2a0612", loud: ["#ff6b7d", "#ffb3a7", "#ffeadf"] },
	{
		name: "Blue note",
		ground: "#0b1a52",
		loud: ["#ff9f5a", "#ffd27d", "#fdf4e0"],
	},
	{
		name: "Rose garden",
		ground: "#14261c",
		loud: ["#ff8fa3", "#ffc2a8", "#fdf0dc"],
	},
	{ name: "Cobalt", ground: "#1f3fd6", loud: ["#ffd166", "#ffe9b8", "#ffffff"] },
	{ name: "Tomato", ground: "#c4240f", loud: ["#ffc46b", "#ffe0ad", "#fff6e8"] },
	{ name: "Violet", ground: "#5b21b6", loud: ["#ffb4e6", "#ffe08a", "#ffffff"] },
	{
		name: "Emerald",
		ground: "#0a6b4e",
		loud: ["#ffd97a", "#d9f99d", "#fffbe8"],
	},
	{
		name: "Magenta",
		ground: "#a8126a",
		loud: ["#ffd0a8", "#ffe9d6", "#ffb3dd"],
	},
	{ name: "Paper", ground: "#f4efe6", loud: ["#2e2a26", "#a3401f", "#1f4e5f"] },
	{
		name: "Primary",
		ground: "#f6efdf",
		loud: ["#1f4e9c", "#d4301d", "#16213a"],
	},
	{ name: "Mint", ground: "#dff7ea", loud: ["#0b4f4a", "#0e7a5f", "#14213d"] },
	{ name: "Blush", ground: "#ffe9e4", loud: ["#7a1236", "#c21e56", "#2b0a3d"] },
	{ name: "Sky", ground: "#e4f1ff", loud: ["#123a8c", "#1d63d1", "#0b1430"] },
	{ name: "Butter", ground: "#fff3c4", loud: ["#5a1a8c", "#c0281f", "#1f1440"] },
	{ name: "Lilac", ground: "#f1e6ff", loud: ["#4a1d96", "#a0208f", "#1c1038"] },
	{
		name: "Caution",
		ground: "#ffd60a",
		loud: ["#0d0d0c", "#6b1f00", "#3b1e6b"],
	},
	{
		name: "Tangerine",
		ground: "#ff8a3d",
		loud: ["#2a0f3d", "#6b0f2e", "#0d1b4c"],
	},
	{ name: "Aqua", ground: "#3fe0d0", loud: ["#06283d", "#5a1070", "#0b4a4f"] },
	{
		name: "Bubblegum",
		ground: "#ff9ec4",
		loud: ["#4a0d3d", "#8a0f3e", "#1d1b5c"],
	},
	{ name: "Lime", ground: "#c6f432", loud: ["#0b1f17", "#1a3d7a", "#4a1259"] },
];
