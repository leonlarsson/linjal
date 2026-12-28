import { colorOfLab, labOf, mixColors } from "#/lib/color";

import { inkOn } from "./tones";

/**
 * The wall a print hangs on (`PrintRoom.tsx`), for any pattern there can be: in the hue the print is
 * mostly in, either deep behind a light print or quiet behind a dark one, and never the color the
 * print has along its edge, so it stands out all the way round. It's worked out from the print as
 * drawn: a set's colors alone don't say how much there is of each, or where.
 */

type TLab = [number, number, number];

export const [ACROSS, DOWN] = [40, 50];
/** How near a color of the print's edge can be to the wall before that stretch of it is lost. */
const LOST = 0.2;

const DEEP = { light: 0.325, most: 0.098, least: 0.035, kept: 0.6 };
const QUIET = { light: 0.78, most: 0.07, least: 0.03, kept: 0.5 };
/** Under this there's no hue to speak of: such a wall is a charcoal or a stone. */
const GRAY = 0.025;
/** Behind a light print in yellow: yellow made deep is a muddy olive. */
const WARM_BLACK: TLab = [0.255, 0.006, 0.016];

const isYellow = ([, a, b]: TLab) => b > 0 && a < b * 0.5 && a > -b * 0.45;
const isRed = ([, a, b]: TLab) => a > 0 && Math.abs(b) < a * 1.1;

const chromaOf = ([, a, b]: TLab) => Math.hypot(a, b);
const apart = (one: TLab, other: TLab) =>
	Math.hypot(one[0] - other[0], one[1] - other[1], one[2] - other[2]);

const wallIn = ([, a, b]: TLab, { light, most, least, kept }: typeof DEEP): TLab => {
	const chroma = Math.hypot(a, b);

	if (chroma < GRAY) {
		return [light, 0.003, 0.008];
	}

	if (light < 0.5 && isYellow([light, a, b])) {
		return WARM_BLACK;
	}

	// Greens turn sour sooner than the rest.
	const top = a < -0.3 * chroma && b > 0 ? most * 0.7 : most;
	const by = Math.min(Math.max(chroma * kept, least), top) / chroma;

	return [light, a * by, b * by];
};

/** The print's colors, small enough to go through at once: those between two of them too, or not. */
const pixelsOf = (print: CanvasImageSource, isSmooth = true): TLab[] => {
	const canvas = Object.assign(document.createElement("canvas"), { width: ACROSS, height: DOWN });
	const context = canvas.getContext("2d", { willReadFrequently: true });

	if (!context) {
		return [];
	}

	context.imageSmoothingEnabled = isSmooth;
	context.imageSmoothingQuality = "high";
	context.drawImage(print, 0, 0, ACROSS, DOWN);
	const { data } = context.getImageData(0, 0, ACROSS, DOWN);

	return Array.from({ length: ACROSS * DOWN }, (_, at) => {
		const [r, g, b] = data.subarray(at * 4, at * 4 + 3);

		return labOf(`#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`);
	});
};

const isAtEdge = (_: TLab, at: number) => {
	const [x, y] = [at % ACROSS, Math.floor(at / ACROSS)];

	return x === 0 || y === 0 || x === ACROSS - 1 || y === DOWN - 1;
};

const meanOf = (values: number[]) =>
	values.reduce((sum, value) => sum + value, 0) / Math.max(values.length, 1);

/** How far apart two colors are that count as two, and how much of a print one is that counts. */
const TWO = 0.09;
const LEAST_SHARE = 0.015;

/** The colors a picture is in, those there's most of first, where nothing says what they are. */
export const colorsIn = (print: CanvasImageSource): string[] => {
	const pixels = pixelsOf(print, false);
	const found: { color: TLab; count: number }[] = [];

	for (const pixel of pixels) {
		const same = found.find(({ color }) => apart(color, pixel) < TWO);

		if (same) {
			same.count += 1;
		} else {
			found.push({ color: pixel, count: 1 });
		}
	}

	return found
		.sort((one, other) => other.count - one.count)
		.filter(({ count }, place) => place === 0 || count > pixels.length * LEAST_SHARE)
		.map(({ color }) => colorOfLab(color));
};

/** The same for a picture's colors, row by row. */
export const wallFor = (pixels: TLab[], colors: string[]): string | null => {
	if (pixels.length === 0) {
		return null;
	}

	const edge = pixels.filter(isAtEdge);
	const inks = [...new Set(colors.map((color) => color.slice(0, 7)))].map((color) => labOf(color));
	// How much of the print each of its colors is, a vivid one counting for more than its share.
	const weights = inks.map(() => 0);

	for (const pixel of pixels) {
		const far = inks.map((ink) => apart(ink, pixel));
		weights[far.indexOf(Math.min(...far))] += 1 / pixels.length;
	}

	const light = meanOf(edge.map(([one]) => one)) * 0.6 + meanOf(pixels.map(([one]) => one)) * 0.4;
	const candidates = inks.flatMap((ink, index) =>
		[DEEP, QUIET].map((tone) => {
			const wall = wallIn(ink, tone);
			const lost = meanOf(edge.map((pixel) => Math.max(1 - apart(wall, pixel) / LOST, 0)));
			const contrast = Math.abs(tone.light - light);
			// One of the set that's hardly in the print says nothing of it.
			const seen = weights[index] < 0.012 ? 0.1 : 0.35 + Math.sqrt(weights[index]);
			const hue = Math.min(chromaOf(ink), 0.18) * seen;
			// The rest of the set goes before a near-black for yellow, and before a pink for a little red.
			const isLast = tone === DEEP ? isYellow(ink) : isRed(ink) && weights[index] < 0.3;

			return { wall, score: contrast * 1.6 + hue * (isLast ? -0.5 : 1.5) - lost * 3 };
		}),
	);
	const [best] = candidates.sort((one, other) => other.score - one.score);

	return best ? colorOfLab(best.wall) : null;
};

export const wallBehind = (print: CanvasImageSource, colors: string[]) =>
	wallFor(pixelsOf(print), colors);

/** The words on it: white or black, with a breath of the print's lightest or darkest color. */
export const wordsOn = (wall: string, colors: string[]) => {
	const byLight = colors
		.map((color) => color.slice(0, 7))
		.sort((one, other) => labOf(one)[0] - labOf(other)[0]);
	const [darkest, lightest] = [byLight[0], byLight[byLight.length - 1]];

	return inkOn(wall, [mixColors(darkest, "#000000", 0.35), mixColors(lightest, "#ffffff", 0.6)], 7);
};
