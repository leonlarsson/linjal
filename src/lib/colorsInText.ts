import {
	colorOfLab,
	fromLinear,
	hexOfRgb,
	hsvToRgb,
	isColor,
	labOf,
	labOfRgb,
	lightOfLab,
	parseColor,
	type TLab,
	toHex,
	toLinear,
} from "./color";
import { storedColorOf } from "./cssColor";
import { clamp, thousandths } from "./math";
import { labOfLch } from "./oklch";

/** The colors written in a text, in order. */
export interface IColorsInText {
	/** Each as "#rrggbb", with where it is from 0 to 1 when the text is a CSS gradient. */
	colors: { color: string; at?: number }[];
	/** What a CSS gradient mixes them in, when it says so: "oklch", "srgb-linear". */
	mixedIn?: string;
}

/** Colors that can't be anything else, whatever words are round them. */
const CERTAIN =
	/#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![\w-])|\b0x[0-9a-f]{6}\b|\b(?:rgba?|hsla?|hwb|oklab|oklch|color)\([^()]*\)/gi;
/** Several in one word, as they're in an address: "ff5a36-12224f-ffd400". */
const JOINED = /(?<![\w-])[0-9a-f]{6}(?:[-_][0-9a-f]{6})+(?![\w-])/gi;
const WORD = /#?[a-z0-9]+/gi;
const NOTHING_ELSE = /^[\s,;|/\\"'`[\](){}<>:.•·–—+&_-]*$/;

const numberOf = (text: string, whole: number) =>
	text === "none" ? 0 : text.endsWith("%") ? (Number.parseFloat(text) / 100) * whole : Number(text);

const TURNS: [string, number][] = [
	["grad", 0.9],
	["rad", 180 / Math.PI],
	["turn", 360],
	["deg", 1],
];

const degreesOf = (text: string) => {
	const unit = TURNS.find(([name]) => text.endsWith(name));

	return unit ? Number(text.slice(0, -unit[0].length)) * unit[1] : numberOf(text, 360);
};

/** A hue with so much white and so much black in it, as HWB and HSL both come to. */
const rgbOfHwb = (hue: number, white: number, black: number) => {
	const value = 1 - black;

	return toHex(hsvToRgb({ h: hue, s: value > 0 ? clamp(1 - white / value, 0, 1) : 0, v: value }));
};

/** Less than the eye can tell, by which a color's digits may put it past what can be shown. */
const UNSEEN = 0.02;

const colorNearest = (lab: TLab) => {
	const [r, g, b] = lightOfLab(lab).map(fromLinear);
	const cut = hexOfRgb([r, g, b]);
	const way = labOf(cut).map((value, i) => value - lab[i]);

	return Math.hypot(...way) < UNSEEN ? cut : colorOfLab(lab);
};

/** The colors of a wide screen (Display P3), in red, green and blue light, as the usual ones have it. */
const FROM_WIDE = [
	[1.22494, -0.22494, 0],
	[-0.042057, 1.042057, 0],
	[-0.019638, -0.078636, 1.098274],
];

const colorOfWide = (channels: number[]) => {
	const light = channels.map(toLinear);
	const [r, g, b] = FROM_WIDE.map((row) =>
		fromLinear(row.reduce((sum, share, i) => sum + share * light[i], 0)),
	);

	return colorNearest(labOfRgb({ r, g, b, a: 1 }));
};

const FUNCTIONS: Record<string, (parts: string[]) => string> = {
	rgb: (parts) => {
		const [r, g, b] = parts.map((part) => numberOf(part, 255));

		return hexOfRgb([r, g, b]);
	},
	hsl: ([hue, saturation, lightness]) => {
		const light = clamp(numberOf(lightness, 1), 0, lightness.endsWith("%") ? 1 : 100);
		const share = lightness.endsWith("%") ? light : light / 100;
		const strong = clamp(
			saturation.endsWith("%") ? numberOf(saturation, 1) : Number(saturation) / 100,
			0,
			1,
		);
		const spread = strong * Math.min(share, 1 - share);

		return rgbOfHwb(degreesOf(hue), share - spread, 1 - share - spread);
	},
	hwb: ([hue, white, black]) => {
		const [w, b] = [white, black].map((part) => Number.parseFloat(part) / 100);
		const sum = Math.max(w + b, 1);

		return rgbOfHwb(degreesOf(hue), w / sum, b / sum);
	},
	oklch: ([light, chroma, hue]) =>
		colorNearest(
			labOfLch({
				light: numberOf(light, 1),
				chroma: numberOf(chroma, 0.4),
				hue: degreesOf(hue),
			}),
		),
	oklab: ([light, a, b]) => colorNearest([numberOf(light, 1), numberOf(a, 0.4), numberOf(b, 0.4)]),
	color: ([space, ...parts]) => {
		const [r, g, b] = parts.map((part) => numberOf(part, 1) * 255);

		return space === "srgb"
			? hexOfRgb([r, g, b])
			: space === "display-p3"
				? colorOfWide([r, g, b])
				: "";
	},
};

/** One color as it's stored, or null for one that's no color, or that can't be seen at all. */
const readOne = (text: string): string | null => {
	const written = text.trim().toLowerCase();
	const [, name, inside] = /^([a-z]+)\((.*)\)$/s.exec(written) ?? [];

	if (name) {
		const parts = inside.split(/[\s,/]+/).filter(Boolean);
		const read = FUNCTIONS[name.replace(/^(rgb|hsl)a$/, "$1")];
		const alphaAt = name === "color" ? 4 : 3;

		if (!read || parts.length < alphaAt || (parts[alphaAt] && numberOf(parts[alphaAt], 1) === 0)) {
			return null;
		}

		const color = read(parts);

		return isColor(color) ? color : null;
	}

	const hex = written.replace(/^(?:0x|#)?(?=[0-9a-f]+$)/, "#");
	const stored = isColor(hex) ? hex : storedColorOf(written);
	const { a, ...rgb } = parseColor(stored);
	const isNoColor = !isColor(hex) && stored === "#000000" && written !== "black";

	return isNoColor || a === 0 ? null : toHex({ ...rgb, a: 1 });
};

const readAll = (texts: readonly string[]) =>
	texts.map(readOne).filter((color): color is string => color !== null);

/** Every so many numbers as one color, for "255, 90, 54" by itself. */
const fromNumbers = (words: string[]) => {
	const isRgb =
		words.length % 3 === 0 && words.every((word) => /^\d{1,3}$/.test(word) && Number(word) < 256);

	return isRgb
		? words.flatMap((_, i) =>
				i % 3 === 0
					? [hexOfRgb([Number(words[i]), Number(words[i + 1]), Number(words[i + 2])])]
					: [],
			)
		: null;
};

/** Colors in a text that's nothing but colors: bare digits and names count there too. */
const inList = (text: string) => {
	const certain = text.match(CERTAIN) ?? [];
	const words = text.replace(CERTAIN, " ").match(WORD) ?? [];

	if (certain.length === 0) {
		const made = fromNumbers(words);

		if (made) {
			return made;
		}
	}

	const all = [...text.matchAll(new RegExp(`${CERTAIN.source}|${WORD.source}`, "gi"))];
	const between = text.replace(new RegExp(`${CERTAIN.source}|${WORD.source}`, "gi"), " ");
	const colors = readAll(all.map(([one]) => one));

	return NOTHING_ELSE.test(between) && colors.length === all.length ? colors : null;
};

const STEP = new RegExp(
	`(${CERTAIN.source}|(?<![\\w-])[a-z]+(?![\\w(-]))((?:\\s+-?[\\d.]+(?:%|deg|turn))*)`,
	"gi",
);

const shareOf = (text: string) =>
	text.endsWith("%") ? Number.parseFloat(text) / 100 : degreesOf(text) / 360;

/** The places CSS leaves out, as it reads them: the first and last at the ends, the rest between. */
const placed = (steps: { color: string; at?: number }[]) => {
	const last = steps.length - 1;
	const places = steps.map(({ at }, i) => at ?? (i === 0 ? 0 : i === last ? 1 : null));
	let from = 0;

	return steps.map(({ color }, i) => {
		const own = places[i];

		if (own !== null) {
			from = i;
			const least = Math.max(0, ...places.slice(0, i).map((at) => at ?? 0));

			return { color, at: thousandths(clamp(own, least, 1)) };
		}

		const to = places.findIndex((at, k) => k > i && at !== null);
		const [start, end] = [places[from] ?? 0, places[to] ?? 1];

		return { color, at: thousandths(start + ((end - start) * (i - from)) / (to - from)) };
	});
};

/** What's in the brackets of the first gradient in a text. */
const insideGradient = (text: string) => {
	const start = /(?:linear|radial|conic)-gradient\(/i.exec(text);

	if (!start) {
		return null;
	}

	const from = start.index + start[0].length;
	let depth = 1;
	let at = from;

	while (at < text.length && depth > 0) {
		depth += text[at] === "(" ? 1 : text[at] === ")" ? -1 : 0;
		at++;
	}

	return text.slice(from, depth === 0 ? at - 1 : at);
};

const inGradient = (inside: string): IColorsInText => {
	const steps = [...inside.matchAll(STEP)].flatMap(([, written, places]) => {
		const color = readOne(written);
		const shares = places.trim().split(/\s+/).filter(Boolean).map(shareOf);

		return color ? (shares.length > 0 ? shares : [undefined]).map((at) => ({ color, at })) : [];
	});

	return { colors: placed(steps), mixedIn: /\bin\s+([\w-]+)/i.exec(inside)?.[1].toLowerCase() };
};

/**
 * The colors in a text, however they're written and whatever is between them.
 * Digits without a sign and names of colors only count where there's nothing else in it.
 */
export const colorsInText = (text: string): IColorsInText => {
	const inside = insideGradient(text);

	if (inside !== null) {
		return inGradient(inside);
	}

	const colors =
		inList(text) ??
		readAll(text.match(CERTAIN) ?? (text.match(JOINED) ?? []).flatMap((one) => one.split(/[-_]/)));

	return { colors: colors.map((color) => ({ color })) };
};
