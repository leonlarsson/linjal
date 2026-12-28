import { clamp } from "./field";

/** How many shades a ramp has, from dark to light. */
export const SHADES = 8;

/** What a color is for. A block names these and never a color, so any palette dresses it. */
export const MATERIALS = [
	"sky",
	"water",
	"leaf",
	"pine",
	"earth",
	"sand",
	"stone",
	"brick",
	"wood",
	"metal",
	"cloth",
	"skin",
	"bloom",
	"light",
] as const;
export type TMaterial = (typeof MATERIALS)[number];

export type TColor = readonly [number, number, number];
/** The colors of every material, each from dark to light, in the order of `MATERIALS`. */
export type TRamps = readonly (readonly TColor[])[];

/** A color of the OKLCH space as sRGB, its vividness lowered until the screen has it. */
const colorOf = (lightness: number, vividness: number, hue: number): TColor => {
	const across = Math.cos((hue * Math.PI) / 180);
	const down = Math.sin((hue * Math.PI) / 180);

	for (let c = vividness; ; c -= 0.005) {
		const a = across * c;
		const b = down * c;
		const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
		const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
		const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
		const linear = [
			4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
			-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
			-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
		];

		if (c <= 0 || linear.every((v) => v > -0.002 && v < 1.002)) {
			const [red = 0, green = 0, blue = 0] = linear.map((v) => {
				const x = clamp(v, 0, 1);

				return Math.round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055));
			});

			return [red, green, blue];
		}
	}
};

/** How light, how vivid and which hue an sRGB color is, in OKLCH. */
const lchOf = (color: TColor): [lightness: number, vividness: number, hue: number] => {
	const [r = 0, g = 0, b = 0] = color.map((v) => {
		const x = v / 255;

		return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
	});
	const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
	const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
	const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
	const across = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
	const down = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;

	return [
		0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
		Math.hypot(across, down),
		(Math.atan2(down, across) * 180) / Math.PI,
	];
};

/**
 * A ramp in a few numbers: the hue it starts and ends at, how dark and how light, how vivid, and how late
 * the hue turns (1 evenly, unless given): at 2 and more the shadows stay blue and only the lights are gold.
 */
export type TRampRecipe = readonly [
	darkHue: number,
	lightHue: number,
	darkest: number,
	lightest: number,
	vividness: number,
	turnsLate?: number,
];

/** The colors of a ramp: the hue shifts on the way, and the middle is the most vivid. */
export const rampOf = ([from, to, darkest, lightest, vividness, late = 1]: TRampRecipe): TColor[] =>
	Array.from({ length: SHADES }, (_, i) => {
		const t = i / (SHADES - 1);

		return colorOf(
			darkest + (lightest - darkest) * t ** 0.95,
			vividness * (0.55 + 0.45 * Math.sin(Math.PI * (0.12 + 0.76 * t))),
			from + (to - from) * t ** late,
		);
	});

export interface IPixelPalette {
	id: string;
	name: string;
	/** A ramp for each material, or a handful of colors from dark to light that all of them share. */
	ramps: Record<TMaterial, TRampRecipe> | readonly string[];
}

const same = (
	m: Partial<Record<TMaterial, TRampRecipe>>,
	base: Record<TMaterial, TRampRecipe>,
) => ({ ...base, ...m });

const MORNING: Record<TMaterial, TRampRecipe> = {
	sky: [255, 200, 0.42, 0.97, 0.09],
	water: [262, 195, 0.33, 0.95, 0.1],
	leaf: [200, 118, 0.27, 0.93, 0.15],
	pine: [215, 150, 0.23, 0.84, 0.1],
	earth: [20, 78, 0.25, 0.84, 0.075],
	sand: [45, 95, 0.42, 0.97, 0.075],
	stone: [265, 90, 0.27, 0.95, 0.028],
	brick: [12, 55, 0.29, 0.85, 0.14],
	wood: [35, 85, 0.27, 0.92, 0.08],
	metal: [262, 215, 0.24, 0.97, 0.04],
	cloth: [290, 235, 0.29, 0.88, 0.15],
	skin: [15, 72, 0.32, 0.93, 0.085],
	bloom: [350, 380, 0.34, 0.93, 0.19],
	light: [55, 100, 0.55, 0.985, 0.15],
};
const DUSK: Record<TMaterial, TRampRecipe> = {
	sky: [285, 415, 0.2, 0.9, 0.13],
	water: [275, 400, 0.17, 0.86, 0.12],
	leaf: [265, 480, 0.19, 0.86, 0.12],
	pine: [262, 420, 0.16, 0.76, 0.09],
	earth: [300, 415, 0.18, 0.79, 0.085],
	sand: [325, 430, 0.29, 0.92, 0.085],
	stone: [285, 400, 0.2, 0.88, 0.055],
	brick: [325, 405, 0.22, 0.8, 0.15],
	wood: [310, 430, 0.2, 0.86, 0.085],
	metal: [278, 385, 0.19, 0.93, 0.055],
	cloth: [285, 355, 0.22, 0.82, 0.16],
	skin: [330, 422, 0.26, 0.9, 0.095],
	bloom: [320, 385, 0.27, 0.87, 0.19],
	light: [30, 98, 0.42, 0.97, 0.17],
};
const AUTUMN = same(
	{
		sky: [240, 80, 0.3, 0.95, 0.055],
		water: [245, 175, 0.26, 0.9, 0.06],
		leaf: [10, 82, 0.24, 0.87, 0.16],
		pine: [170, 115, 0.22, 0.78, 0.08],
		stone: [250, 80, 0.24, 0.92, 0.03],
		wood: [20, 75, 0.23, 0.9, 0.07],
		cloth: [205, 190, 0.26, 0.86, 0.09],
		bloom: [355, 415, 0.32, 0.88, 0.17],
		light: [45, 98, 0.45, 0.97, 0.16],
	},
	MORNING,
);
const NIGHT: Record<TMaterial, TRampRecipe> = {
	sky: [272, 215, 0.13, 0.8, 0.1],
	water: [270, 205, 0.1, 0.78, 0.1],
	leaf: [250, 175, 0.12, 0.76, 0.085],
	pine: [260, 195, 0.1, 0.66, 0.065],
	earth: [285, 255, 0.13, 0.68, 0.045],
	sand: [275, 235, 0.22, 0.83, 0.05],
	stone: [272, 225, 0.14, 0.82, 0.05],
	brick: [300, 340, 0.16, 0.72, 0.1],
	wood: [280, 240, 0.14, 0.78, 0.045],
	metal: [270, 220, 0.12, 0.88, 0.05],
	cloth: [285, 270, 0.17, 0.74, 0.14],
	skin: [290, 330, 0.2, 0.83, 0.06],
	bloom: [310, 345, 0.2, 0.8, 0.17],
	light: [45, 95, 0.36, 0.95, 0.16],
};
const WINTER_NIGHT = same(
	{
		sky: [272, 250, 0.13, 0.8, 0.09],
		stone: [268, 258, 0.13, 0.78, 0.062],
		metal: [266, 256, 0.15, 0.83, 0.068],
		cloth: [272, 266, 0.13, 0.62, 0.13],
		earth: [55, 78, 0.13, 0.6, 0.032],
		wood: [50, 72, 0.12, 0.66, 0.045],
		sand: [70, 85, 0.17, 0.76, 0.045],
		brick: [18, 40, 0.15, 0.62, 0.11],
		pine: [262, 235, 0.1, 0.6, 0.05],
		bloom: [22, 36, 0.24, 0.74, 0.2],
		light: [38, 92, 0.3, 0.94, 0.15],
	},
	NIGHT,
);
const WINTER = same(
	{
		sky: [265, 220, 0.42, 0.985, 0.045],
		water: [262, 215, 0.3, 0.95, 0.07],
		leaf: [240, 200, 0.4, 0.985, 0.04],
		pine: [225, 185, 0.22, 0.86, 0.055],
		earth: [270, 230, 0.32, 0.97, 0.03],
		stone: [268, 225, 0.27, 0.96, 0.03],
		sand: [250, 220, 0.45, 0.99, 0.02],
		wood: [25, 70, 0.24, 0.86, 0.055],
	},
	MORNING,
);
const GOLDEN_HOUR = same(
	{
		sky: [258, 432, 0.47, 0.96, 0.105, 1.6],
		water: [262, 425, 0.3, 0.93, 0.08, 2],
		leaf: [190, 104, 0.24, 0.93, 0.15],
		pine: [232, 108, 0.17, 0.86, 0.1],
		earth: [330, 442, 0.26, 0.93, 0.07],
		sand: [280, 446, 0.34, 0.985, 0.066, 0.95],
		stone: [272, 420, 0.27, 0.93, 0.05, 1.7],
		brick: [335, 415, 0.25, 0.87, 0.14],
		metal: [264, 443, 0.4, 0.99, 0.08, 2.6],
		cloth: [280, 228, 0.22, 0.88, 0.12],
		light: [45, 98, 0.45, 0.985, 0.165],
		bloom: [350, 395, 0.38, 0.92, 0.17],
	},
	MORNING,
);
const DESERT = same(
	{
		sky: [30, 85, 0.5, 0.97, 0.09],
		water: [215, 175, 0.33, 0.93, 0.09],
		leaf: [165, 112, 0.29, 0.88, 0.1],
		pine: [170, 125, 0.25, 0.8, 0.075],
		earth: [18, 68, 0.28, 0.86, 0.12],
		sand: [35, 88, 0.42, 0.96, 0.11],
		stone: [20, 78, 0.27, 0.93, 0.07],
		brick: [15, 62, 0.28, 0.86, 0.13],
		cloth: [200, 185, 0.29, 0.86, 0.1],
	},
	MORNING,
);
const NEON = same(
	{
		sky: [285, 350, 0.12, 0.83, 0.17],
		water: [280, 200, 0.12, 0.9, 0.15],
		leaf: [200, 165, 0.17, 0.9, 0.16],
		pine: [220, 185, 0.14, 0.78, 0.12],
		earth: [290, 300, 0.13, 0.7, 0.07],
		sand: [310, 340, 0.24, 0.86, 0.09],
		stone: [285, 270, 0.14, 0.84, 0.06],
		brick: [325, 355, 0.17, 0.77, 0.19],
		wood: [300, 340, 0.16, 0.78, 0.09],
		metal: [280, 215, 0.13, 0.94, 0.07],
		cloth: [195, 190, 0.22, 0.92, 0.14],
		bloom: [335, 350, 0.27, 0.87, 0.23],
		light: [60, 105, 0.45, 0.98, 0.18],
	},
	NIGHT,
);
const FADED = same(
	{
		sky: [230, 110, 0.4, 0.93, 0.035],
		water: [225, 180, 0.32, 0.86, 0.04],
		leaf: [170, 112, 0.29, 0.85, 0.065],
		pine: [185, 140, 0.25, 0.73, 0.045],
		brick: [20, 58, 0.3, 0.82, 0.085],
		cloth: [260, 235, 0.32, 0.83, 0.065],
		bloom: [5, 40, 0.38, 0.88, 0.1],
		light: [55, 95, 0.52, 0.95, 0.1],
	},
	MORNING,
);

/** The palettes that come with the app. */
export const PIXEL_PALETTES: readonly IPixelPalette[] = [
	{ id: "morning", name: "Morning", ramps: MORNING },
	{ id: "golden-hour", name: "Golden hour", ramps: GOLDEN_HOUR },
	{ id: "dusk", name: "Dusk", ramps: DUSK },
	{ id: "autumn", name: "Autumn", ramps: AUTUMN },
	{ id: "night", name: "Night", ramps: NIGHT },
	{ id: "winter", name: "Winter", ramps: WINTER },
	{ id: "winter-night", name: "Winter night", ramps: WINTER_NIGHT },
	{ id: "desert", name: "Desert", ramps: DESERT },
	{ id: "neon", name: "Neon", ramps: NEON },
	{ id: "faded", name: "Faded", ramps: FADED },
	{ id: "four-greens", name: "Four greens", ramps: ["#13261f", "#2f5c42", "#83a851", "#d6e59b"] },
	{ id: "four-grays", name: "Four grays", ramps: ["#1a1a1f", "#55555f", "#a5a5ad", "#f0f0ee"] },
	{ id: "three-inks", name: "Three inks", ramps: ["#1b1a26", "#d8433b", "#f3e9d2"] },
	{ id: "blueprint", name: "Blueprint", ramps: ["#0f2747", "#1f4a80", "#5d93c9", "#cfe4f5"] },
];

const colorOfHex = (hex: string): TColor => [
	Number.parseInt(hex.slice(1, 3), 16),
	Number.parseInt(hex.slice(3, 5), 16),
	Number.parseInt(hex.slice(5, 7), 16),
];

/** A handful of colors, from dark to light, shared out over a ramp's shades. */
export const rampOfHexes = (hexes: readonly string[]): TColor[] => {
	const colors = hexes.map(colorOfHex);

	return Array.from(
		{ length: SHADES },
		(_, i) => colors[Math.floor((i * colors.length) / SHADES)] ?? ([0, 0, 0] as TColor),
	);
};

/** The shade a color of one's own is given as, in the ramp made round it. */
export const OWN_SHADE = 4;

/**
 * A ramp round one color: darker and cooler below it, lighter and warmer above, with that very color,
 * to the digit, as shade `OWN_SHADE`.
 */
export const rampRound = (hex: string): string[] => {
	const [lightness, vividness, hue] = lchOf(colorOfHex(hex));

	return Array.from({ length: SHADES }, (_, i) => {
		if (i === OWN_SHADE) {
			return hex.toLowerCase();
		}

		const t =
			i < OWN_SHADE ? (OWN_SHADE - i) / OWN_SHADE : (i - OWN_SHADE) / (SHADES - 1 - OWN_SHADE);
		// Towards blue in the dark and yellow in the light, the shorter way round.
		const to = i < OWN_SHADE ? 270 : 95;
		const turn = ((((to - hue) % 360) + 540) % 360) - 180;
		const color = colorOf(
			i < OWN_SHADE
				? lightness * (1 - t * 0.68)
				: lightness + (Math.max(0.97, lightness) - lightness) * t,
			vividness * (1 - t * 0.45),
			hue + clamp(turn, -40, 40) * t,
		);

		return `#${color.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
	});
};

/** Every material's colors in a palette. */
export const rampsOf = ({ ramps }: IPixelPalette): TRamps => {
	if (Array.isArray(ramps)) {
		const ramp = rampOfHexes(ramps);

		return MATERIALS.map(() => ramp);
	}

	return MATERIALS.map((material) => rampOf((ramps as Record<TMaterial, TRampRecipe>)[material]));
};
