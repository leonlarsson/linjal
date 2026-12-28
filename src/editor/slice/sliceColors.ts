import { type TPatternSettings } from "#/doc/patterns/patternSchema";
import { type TSlice, type TSlicePiece } from "#/doc/slice/sliceSchema";
import { lightnessOf, mixColors } from "#/lib/color";

import { type ISliceWorld, settingsOfWorld } from "./sliceWorlds";

/** Four colors that go together: a dark one, a deep, a strong and a light one. */
export interface ISliceColors {
	id: string;
	name: string;
	colors: [dark: string, deep: string, strong: string, light: string];
	called: [string, string, string, string];
}

const colorSet = (
	id: string,
	name: string,
	colors: ISliceColors["colors"],
	called: ISliceColors["called"],
): ISliceColors => ({ id, name, colors, called });

export const SLICE_COLORS: ISliceColors[] = [
	colorSet(
		"dusk",
		"Dusk",
		["#2a0f3d", "#9b2f6f", "#f0745a", "#ffd8a8"],
		["plum", "berry", "coral", "peach"],
	),
	colorSet(
		"coral",
		"Coral",
		["#13293d", "#247ba0", "#ff6b57", "#ffe8d1"],
		["navy", "blue", "coral", "cream"],
	),
	colorSet(
		"neon",
		"Neon",
		["#1d1b4b", "#7a3cff", "#ff3d81", "#ffc53d"],
		["indigo", "violet", "pink", "yellow"],
	),
	colorSet(
		"ink",
		"Red ink",
		["#141414", "#5a5a5a", "#e0402a", "#f3ede0"],
		["black", "gray", "red", "ivory"],
	),
	colorSet(
		"sea",
		"Sea",
		["#04162e", "#0b4f8a", "#19b3c4", "#d6f7ea"],
		["midnight", "blue", "turquoise", "mint"],
	),
	colorSet(
		"gold",
		"Gold",
		["#0f2a2e", "#1f6f6b", "#e6a93b", "#f7ecd2"],
		["pine", "teal", "gold", "cream"],
	),
	colorSet(
		"ice",
		"Ice",
		["#0a1128", "#274690", "#8fb8ed", "#f1f7ff"],
		["midnight", "cobalt", "sky", "white"],
	),
	colorSet(
		"signal",
		"Signal",
		["#16264d", "#1f5fbf", "#e8432e", "#f6efe0"],
		["navy", "blue", "red", "ivory"],
	),
	colorSet(
		"plum",
		"Plum",
		["#1a0b2e", "#5b2a86", "#c964cf", "#ffd6f5"],
		["plum", "violet", "orchid", "blush"],
	),
	colorSet(
		"ember",
		"Ember",
		["#1f0a0a", "#8a1c1c", "#f25c1f", "#ffd36b"],
		["black", "oxblood", "orange", "gold"],
	),
	colorSet(
		"forest",
		"Forest",
		["#0b1f17", "#1f6b47", "#7fc96b", "#f2f0c4"],
		["pine", "green", "leaf", "cream"],
	),
	colorSet(
		"clay",
		"Clay",
		["#2d1e17", "#a4553b", "#e0a76f", "#f6e7cf"],
		["umber", "clay", "sand", "cream"],
	),
];

/** A piece's colors, each once, in the order its pattern takes them. */
export const colorsOfPiece = ({ pattern, color }: Pick<TSlicePiece, "pattern" | "color">) =>
	pattern ? [...new Set(pattern.colors)] : [color];

export const colorsOfSlice = ({ pieces }: Pick<TSlice, "pieces">) => [
	...new Set(pieces.flatMap(colorsOfPiece)),
];

/** The set a picture's colors are all of, or none. */
export const colorSetIn = (slice: Pick<TSlice, "pieces">) => {
	const colors = colorsOfSlice(slice);

	return SLICE_COLORS.find((set) =>
		colors.every((color) => (set.colors as string[]).includes(color)),
	);
};

/** Colors in words: "Navy and cream". */
export const nameOfColors = (colors: string[]) => {
	const said = colors.map((color) => {
		const set = SLICE_COLORS.find((one) => one.colors.includes(color));

		return set?.called[set.colors.indexOf(color)] ?? color;
	});
	const words = said.length < 2 ? said[0] : `${said.slice(0, -1).join(", ")} and ${said.at(-1)}`;

	return `${words[0].toUpperCase()}${words.slice(1)}`;
};

/** How dark a picture's darkest color is at the least, and how light its lightest, of 0 to 1. */
const DARKEST = 0.35;

const LIGHTEST = 0.85;

export const paletteOf = (slice: Pick<TSlice, "pieces">): string[] => {
	const set = colorSetIn(slice);

	if (set) {
		return set.colors;
	}

	const own = colorsOfSlice(slice).sort((one, other) => lightnessOf(one) - lightnessOf(other));
	const [first, last] = [own[0], own[own.length - 1]];

	return [
		lightnessOf(first) > DARKEST ? mixColors(first, "#0e1020", 0.75) : first,
		own[Math.floor((own.length - 1) * 0.34)],
		own[Math.ceil((own.length - 1) * 0.67)],
		lightnessOf(last) < LIGHTEST ? mixColors(last, "#ffffff", 0.75) : last,
	];
};

export const recolored = (
	pattern: TPatternSettings,
	from: string[],
	to: string[],
): TPatternSettings => {
	const inPlace = (color: string) => to[from.indexOf(color)] ?? color;

	return {
		...pattern,
		colors: pattern.colors.map(inPlace),
		lineColor: pattern.lineColor && inPlace(pattern.lineColor),
	};
};

export type TSliceGround = "dark" | "light";

export const across = (ground: TSliceGround): TSliceGround =>
	ground === "dark" ? "light" : "dark";

/** Whether a piece lies on a dark ground or a light one. */
export const groundOf = ({
	pattern,
	color,
}: Pick<TSlicePiece, "pattern" | "color">): TSliceGround =>
	lightnessOf(pattern?.colors[0] ?? color) > 0.62 ? "light" : "dark";

/** A world in four colors, on the ground that's asked for where it can be. */
export const dressed = (
	world: ISliceWorld,
	palette: string[],
	ground: TSliceGround,
): TPatternSettings => ({
	...settingsOfWorld(world),
	colors: (world[ground] ?? world.dark ?? world.light ?? []).map((place) => palette[place]),
	colorShares: [],
	lineColor: null,
});

export const isLike = (one: TPatternSettings, other: TPatternSettings) =>
	one.kind === other.kind && one.variant === other.variant && one.seed === other.seed;

/** What's seen between the pieces: the darkest color there is. */
export const withGround = (slice: TSlice): TSlice => ({
	...slice,
	ground: { color: paletteOf(slice)[0] },
});

/** A picture in another set, each color of it in the same one's place. */
export const inColorSet = (slice: TSlice, { colors }: ISliceColors): TSlice => {
	const from = paletteOf(slice);

	return withGround({
		...slice,
		pieces: slice.pieces.map((piece) => ({
			...piece,
			color: colors[from.indexOf(piece.color)] ?? piece.color,
			pattern: piece.pattern && recolored(piece.pattern, from, colors),
		})),
	});
};

export const ORDERS = [
	[0, 1, 2, 3],
	[3, 2, 1, 0],
	[3, 1, 2, 0],
	[0, 3],
	[3, 0],
	[0, 2, 3],
	[3, 2, 0],
	[2, 3],
	[3, 2],
	[1, 3],
	[3, 1],
	[0, 2],
	[2, 0],
	[1, 2],
];

/** A piece in other colors of the set. */
export const inColors = (piece: TSlicePiece, colors: string[]): TSlicePiece =>
	piece.pattern
		? {
				...piece,
				color: colors[0],
				pattern: { ...piece.pattern, colors, colorShares: [], lineColor: null },
			}
		: { ...piece, color: colors[0] };
