import { parseColor } from "#/lib/color";

import { GRAIN_TILE, grainStrengths } from "./grain";
import { type PdfFile, refText, type TPdfRef } from "./pdfFile";

/** Pixels, RGBA row by row, their colors not faded by how see-through they are. */
export interface IPixels {
	width: number;
	height: number;
	data: Uint8ClampedArray;
}

const paeth = (left: number, up: number, corner: number) => {
	const near = left + up - corner;
	const toLeft = Math.abs(near - left);
	const toUp = Math.abs(near - up);
	const toCorner = Math.abs(near - corner);
	return toLeft <= toUp && toLeft <= toCorner ? left : toUp <= toCorner ? up : corner;
};

/** How each byte is guessed from those before it, in the order PNG numbers them (0 is no guess). */
const GUESSES = [
	() => 0,
	(left: number) => left,
	(_left: number, up: number) => up,
	(left: number, up: number) => (left + up) >> 1,
	paeth,
];

/**
 * Rows of pixels as PNG keeps them and a PDF can too: each byte as how far off it is from a guess
 * made from its neighbors, each row by whichever guess comes closest. A glow is then nearly all
 * noughts, which pack to next to nothing.
 */
export const guessedRows = (bytes: Uint8Array, width: number, channels: number) => {
	const rowLength = width * channels;
	const height = bytes.length / rowLength;
	const out = new Uint8Array((rowLength + 1) * height);
	const tried = GUESSES.map(() => new Uint8Array(rowLength));
	for (let y = 0; y < height; y++) {
		const start = y * rowLength;
		let best = 0;
		let least = Number.POSITIVE_INFINITY;
		GUESSES.forEach((guess, which) => {
			const row = tried[which];
			let sum = 0;
			for (let x = 0; x < rowLength; x++) {
				const left = x >= channels ? bytes[start + x - channels] : 0;
				const up = y > 0 ? bytes[start + x - rowLength] : 0;
				const corner = x >= channels && y > 0 ? bytes[start + x - rowLength - channels] : 0;
				const off = (bytes[start + x] - guess(left, up, corner)) & 0xff;
				row[x] = off;
				sum += off < 128 ? off : 256 - off;
			}
			if (sum < least) {
				least = sum;
				best = which;
			}
		});
		out[y * (rowLength + 1)] = best;
		out.set(tried[best], y * (rowLength + 1) + 1);
	}
	return out;
};

/** How see-through each pixel of a picture is, as a picture of its own for others to be masked by. */
const addMask = (
	file: PdfFile,
	bytes: Uint8Array,
	width: number,
	height: number,
	isNoise = false,
) =>
	file.addStream(
		`/Type/XObject/Subtype/Image/Width ${width}/Height ${height}/ColorSpace/DeviceGray/BitsPerComponent 8/Interpolate true${isNoise ? "" : `/DecodeParms<</Predictor 15/Colors 1/Columns ${width}>>`}`,
		// Noise is as far off any guess as it is from nothing.
		isNoise ? bytes : guessedRows(bytes, width, 1),
	);

/** A picture that's one color, as strong at each place as its mask says. */
const addTinted = (file: PdfFile, color: string, mask: TPdfRef) => {
	const { r, g, b } = parseColor(color);
	return file.addStream(
		`/Type/XObject/Subtype/Image/Width 1/Height 1/ColorSpace/DeviceRGB/BitsPerComponent 8/SMask ${refText(mask)}`,
		Uint8Array.from([r, g, b]),
	);
};

/**
 * A picture's colors at half its size, each square of four counting by how much of it shows. A
 * glow's colors change slowly while its strength doesn't, and where it's faint a pixel's own color
 * is mostly rounding, which looks like nothing and packs badly.
 */
const halvedColors = ({ width, height, data }: IPixels) => {
	const [across, down] = [Math.ceil(width / 2), Math.ceil(height / 2)];
	const bytes = new Uint8Array(across * down * 3);
	for (let y = 0; y < down; y++) {
		for (let x = 0; x < across; x++) {
			const sums = [0, 0, 0, 0];
			for (const row of y * 2 + 1 < height ? [y * 2, y * 2 + 1] : [y * 2]) {
				for (const column of x * 2 + 1 < width ? [x * 2, x * 2 + 1] : [x * 2]) {
					const from = (row * width + column) * 4;
					const alpha = data[from + 3];
					sums[0] += data[from] * alpha;
					sums[1] += data[from + 1] * alpha;
					sums[2] += data[from + 2] * alpha;
					sums[3] += alpha;
				}
			}
			const at = (y * across + x) * 3;
			for (let channel = 0; channel < 3; channel++) {
				// What can't be seen takes the color beside it, so it packs to nothing.
				bytes[at + channel] =
					sums[3] > 0 ? Math.round(sums[channel] / sums[3]) : x > 0 ? bytes[at + channel - 3] : 0;
			}
		}
	}
	return { width: across, height: down, bytes };
};

/** A picture in the file: of one color when it's `tint`ed, else of its own. */
export const addPicture = async (
	file: PdfFile,
	{ width, height, data }: IPixels,
	tint: string | null,
): Promise<TPdfRef> => {
	const alphas = new Uint8Array(width * height);
	for (let i = 0; i < alphas.length; i++) {
		alphas[i] = data[i * 4 + 3];
	}
	const mask = await addMask(file, alphas, width, height);
	if (tint) {
		return addTinted(file, tint, mask);
	}
	const colors = halvedColors({ width, height, data });
	return file.addStream(
		`/Type/XObject/Subtype/Image/Width ${colors.width}/Height ${colors.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Interpolate true/DecodeParms<</Predictor 15/Colors 3/Columns ${colors.width}>>/SMask ${refText(mask)}`,
		guessedRows(colors.bytes, colors.width, 3),
	);
};

/** How much finer than its specks a grain tile is written at most. */
const FINEST_GRAIN = 4;

/**
 * A grain tile's strengths `times` as fine, each place blended from the specks round it as the
 * canvas smooths them: many printers' programs would draw the specks as hard squares.
 */
const smoothedStrengths = (seed: number, times: number) => {
	const strengths = grainStrengths(seed);
	const side = GRAIN_TILE * times;
	const bytes = new Uint8Array(side * side);
	const at = (x: number, y: number) =>
		strengths[((y + GRAIN_TILE) % GRAIN_TILE) * GRAIN_TILE + ((x + GRAIN_TILE) % GRAIN_TILE)];
	for (let y = 0; y < side; y++) {
		const down = (y + 0.5) / times - 0.5;
		const row = Math.floor(down);
		const low = down - row;
		for (let x = 0; x < side; x++) {
			const across = (x + 0.5) / times - 0.5;
			const column = Math.floor(across);
			const right = across - column;
			const upper = at(column, row) * (1 - right) + at(column + 1, row) * right;
			const lower = at(column, row + 1) * (1 - right) + at(column + 1, row + 1) * right;
			bytes[y * side + x] = Math.round((upper * (1 - low) + lower * low) * 255);
		}
	}
	return bytes;
};

/** The grain tiles of a file: one mask per throw of the specks, however many colors are drawn with it. */
export class GrainPictures {
	private readonly made = new Map<string, Promise<TPdfRef>>();
	private readonly file: PdfFile;

	constructor(file: PdfFile) {
		this.file = file;
	}

	private once(key: string, make: () => Promise<TPdfRef>) {
		const known = this.made.get(key) ?? make();
		this.made.set(key, known);
		return known;
	}

	/**
	 * A tile of specks of a grain's color, at their strongest, fine enough for where each px of
	 * the document is `density` dots across.
	 */
	of(grain: { color: string; seed: number; size: number }, density: number): Promise<TPdfRef> {
		const color = grain.color.slice(0, 7);
		const times = Math.min(Math.max(Math.round((grain.size * density) / 1.5), 1), FINEST_GRAIN);
		return this.once(`${color}|${grain.seed}|${times}`, async () => {
			const side = GRAIN_TILE * times;
			const mask = await this.once(`${grain.seed}|${times}`, () =>
				addMask(this.file, smoothedStrengths(grain.seed, times), side, side, times === 1),
			);
			return addTinted(this.file, color, mask);
		});
	}
}
