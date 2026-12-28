import { clamp, lerp, mod } from "./math";
import type { TVec3 } from "./vector3";

/** A colour in sRGB: red, green and blue from 0 to 255, alpha from 0 to 1. */
export interface IRgba {
	r: number;
	g: number;
	b: number;
	a: number;
}

/** Hue in degrees (0 to 360), saturation and value from 0 to 1. */
export interface IHsv {
	h: number;
	s: number;
	v: number;
}

const BLACK: IRgba = { r: 0, g: 0, b: 0, a: 1 };

const HEX = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

export const isColor = (text: string) => HEX.test(text.trim());

/** What a letter of a hex number stands for, or NaN. */
const hexDigit = (code: number) => {
	if (code >= 48 && code <= 57) {
		return code - 48;
	}

	const letter = code | 32;

	return letter >= 97 && letter <= 102 ? letter - 87 : Number.NaN;
};

const byteAt = (text: string, at: number) =>
	hexDigit(text.charCodeAt(at)) * 16 + hexDigit(text.charCodeAt(at + 1));

/** Reads "#rgb", "#rgba", "#rrggbb" or "#rrggbbaa". Anything else is black. */
export const parseColor = (text: string): IRgba => {
	// As the app writes them, read letter by letter: a fine pattern reads tens of thousands.
	if ((text.length === 7 || text.length === 9) && text.charCodeAt(0) === 35) {
		const [r, g, b] = [byteAt(text, 1), byteAt(text, 3), byteAt(text, 5)];
		const a = text.length === 9 ? byteAt(text, 7) / 255 : 1;

		if (!Number.isNaN(r + g + b + a)) {
			return { r, g, b, a };
		}
	}

	const match = HEX.exec(text.trim());

	if (!match) {
		return BLACK;
	}

	let hex = match[1];

	if (hex.length <= 4) {
		hex = [...hex].map((c) => c + c).join("");
	}

	return {
		r: Number.parseInt(hex.slice(0, 2), 16),
		g: Number.parseInt(hex.slice(2, 4), 16),
		b: Number.parseInt(hex.slice(4, 6), 16),
		a: hex.length === 8 ? Number.parseInt(hex.slice(6, 8), 16) / 255 : 1,
	};
};

const hexByte = (value: number) =>
	Math.round(clamp(value, 0, 255))
		.toString(16)
		.padStart(2, "0");

/** "#rrggbb", or "#rrggbbaa" when it's see-through. */
export const toHex = ({ r, g, b, a }: IRgba) =>
	`#${hexByte(r)}${hexByte(g)}${hexByte(b)}${a < 0.999 ? hexByte(a * 255) : ""}`;

/** The colour without its alpha, and the alpha: SVG readers that don't know "#rrggbbaa" need both. */
export const splitAlpha = (color: string): { color: string; alpha: number } => {
	const rgba = parseColor(color);

	return { color: toHex({ ...rgba, a: 1 }), alpha: rgba.a };
};

export const withAlpha = (color: string, alpha: number) =>
	toHex({ ...parseColor(color), a: clamp(alpha, 0, 1) });

export const rgbToHsv = ({ r, g, b }: IRgba): IHsv => {
	const max = Math.max(r, g, b) / 255;
	const min = Math.min(r, g, b) / 255;
	const delta = max - min;
	let h = 0;

	if (delta > 0) {
		if (max === r / 255) {
			h = ((g - b) / 255 / delta) % 6;
		} else if (max === g / 255) {
			h = (b - r) / 255 / delta + 2;
		} else {
			h = (r - g) / 255 / delta + 4;
		}
	}

	return { h: mod(h * 60, 360), s: max === 0 ? 0 : delta / max, v: max };
};

export const hsvToRgb = ({ h, s, v }: IHsv, a = 1): IRgba => {
	const c = v * s;
	const x = c * (1 - Math.abs(((mod(h, 360) / 60) % 2) - 1));
	const m = v - c;
	const sector = Math.floor(mod(h, 360) / 60);
	const [r, g, b] = [
		[c, x, 0],
		[x, c, 0],
		[0, c, x],
		[0, x, c],
		[x, 0, c],
		[c, 0, x],
	][sector] ?? [0, 0, 0];

	return { r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255, a };
};

// OKLab (Björn Ottosson): a colour space where mixing and lightening look even to the eye.

const toLinear = (channel: number) => {
	const c = channel / 255;

	return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

const fromLinear = (c: number) =>
	(c <= 0.0031308 ? c * 12.92 : 1.055 * Math.max(c, 0) ** (1 / 2.4) - 0.055) * 255;

/** A colour in OKLab: how light it is (0 to 1), and how far it leans to red over green and to yellow over blue. */
export type TLab = [number, number, number];

const toOklab = ({ r, g, b }: IRgba): TLab => {
	const lr = toLinear(r);
	const lg = toLinear(g);
	const lb = toLinear(b);
	const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
	const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
	const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);

	return [
		0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
		1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
		0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
	];
};

const fromOklab = ([L, A, B]: TLab, a: number): IRgba => {
	const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
	const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
	const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;

	return {
		r: clamp(fromLinear(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s), 0, 255),
		g: clamp(fromLinear(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s), 0, 255),
		b: clamp(fromLinear(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s), 0, 255),
		a,
	};
};

/**
 * Colors read already, with where they are in OKLab: a pattern blends its few colors over and
 * over, and getting there and back is most of what a blend costs. Emptied when it's full.
 */
const read = new Map<string, { rgba: Readonly<IRgba>; lab: Readonly<TLab> }>();
const MOST_READ = 512;

const readColor = (color: string) => {
	let known = read.get(color);

	if (!known) {
		const rgba = parseColor(color);
		known = { rgba, lab: toOklab(rgba) };

		if (read.size >= MOST_READ) {
			read.clear();
		}

		read.set(color, known);
	}

	return known;
};

/** One in numbers already, its alpha left out. */
export const labOfRgb = toOklab;

/** A colour in OKLab, its alpha left out. */
export const labOf = (color: string): TLab => [...readColor(color).lab];

/** Whether a screen can show it: past that, its channels are cut off and its hue drifts. */
const isShown = ([L, A, B]: TLab) => {
	const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
	const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
	const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;

	return [
		4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
		-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
		-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
	].every((channel) => channel >= -0.00002 && channel <= 1.0002);
};

/** The strongest a hue (in radians, OKLab's) can be at a lightness and still be shown. */
export const mostChromaAt = (L: number, hue: number) => {
	const [cos, sin] = [Math.cos(hue), Math.sin(hue)];
	let [low, high] = [0, 0.4];

	for (let step = 0; step < 14; step++) {
		const middle = (low + high) / 2;

		if (isShown([L, cos * middle, sin * middle])) {
			low = middle;
		} else {
			high = middle;
		}
	}

	return low;
};

/** A colour from OKLab, no stronger than its lightness and hue can be shown. */
export const colorOfLab = ([L, A, B]: TLab, alpha = 1) => {
	const light = clamp(L, 0, 1);
	const chroma = Math.hypot(A, B);
	const most = chroma > 0 ? mostChromaAt(light, Math.atan2(B, A)) : 0;
	const by = chroma > most ? most / chroma : 1;

	return toHex(fromOklab([light, A * by, B * by], alpha));
};

/** Between two colours, evenly to the eye. `t` 0 is `from`, 1 is `to`. */
export const mixColors = (from: string, to: string, t: number) => {
	const { rgba: a, lab: la } = readColor(from);
	const { rgba: b, lab: lb } = readColor(to);

	return toHex(
		fromOklab(
			[lerp(la[0], lb[0], t), lerp(la[1], lb[1], t), lerp(la[2], lb[2], t)],
			lerp(a.a, b.a, t),
		),
	);
};

/** Lighter (amount above 0) or darker (below), keeping the hue. Amounts are in lightness, -1 to 1. */
export const shade = (color: string, amount: number) => {
	const { rgba, lab } = readColor(color);
	const [L, A, B] = lab;
	// Darker shades lose a little colour and lighter ones keep it, as a lit facet does.
	const chroma = amount < 0 ? 1 + amount * 0.35 : 1 - amount * 0.25;

	return toHex(fromOklab([clamp(L + amount, 0, 1), A * chroma, B * chroma], rgba.a));
};

/** The same colour, its hue turned by `degrees`. */
export const rotateHue = (color: string, degrees: number) => {
	if (degrees === 0) {
		return color;
	}

	const { rgba, lab } = readColor(color);
	const [L, A, B] = lab;
	const angle = (degrees * Math.PI) / 180;
	const cos = Math.cos(angle);
	const sin = Math.sin(angle);

	return toHex(fromOklab([L, A * cos - B * sin, A * sin + B * cos], rgba.a));
};

/** How light a colour looks, from 0 to 1. */
export const lightnessOf = (color: string) => toOklab(parseColor(color))[0];

/** Black or white, whichever reads on top of `color`. */
export const contrastOn = (color: string) => (lightnessOf(color) > 0.62 ? "#000000" : "#ffffff");

/** How much light a colour gives, from 0 to 1. To the last digit as it is: patterns that are kept pick their inks by it. */
const luminanceOf = (color: string) => {
	const { r, g, b } = parseColor(color);
	const linear = (value: number) =>
		value / 255 <= 0.04 ? value / 3294 : ((value / 255 + 0.055) / 1.055) ** 2.4;

	return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
};

/** How well one colour can be read on another, from 1 to 21 (WCAG 2.2). */
export const contrastOf = (one: string, other: string) => {
	const [a, b] = [luminanceOf(one) + 0.05, luminanceOf(other) + 0.05];

	return Math.max(a, b) / Math.min(a, b);
};

/** The red, green and blue of a color, each from 0 to 255. */
export const rgbOf = (color: string): TVec3 => {
	const { r, g, b } = parseColor(color);

	return [r, g, b];
};

/** The red, green and blue of a color, each from 0 to 1. */
export const rgbSharesOf = (color: string): TVec3 => {
	const { r, g, b } = parseColor(color);

	return [r / 255, g / 255, b / 255];
};

export const hexOfRgb = ([r, g, b]: Readonly<TVec3>) => toHex({ r, g, b, a: 1 });
