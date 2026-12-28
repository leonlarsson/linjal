import { parseColor } from "#/lib/color";
import { clamp } from "#/lib/math";

import { GRAIN_TILE, grainStrengths } from "../look/grain";
import { type ISpeckLook, speckRows } from "../look/specks";
import { type IPixelPicture, rgbaOf } from "../pixels/draw";

import { type PdfFile, refText, type TPdfRef } from "./pdfFile";

/** Pixels, RGBA row by row, their colors not faded by how see-through they are. */
export interface IPixels {
	width: number;
	height: number;
	data: Uint8ClampedArray;
}

/** Lets the page do other things, and stops the export when it's been told to. */
type TBreathe = () => Promise<void>;

/** How many ways there are to guess a byte. */
const GUESS_COUNT = 5;

/**
 * Rows of pixels as PNG keeps them and a PDF can too: each byte as how far off it is from a guess
 * made from its neighbors, each row by whichever guess comes closest. A glow is then nearly all
 * noughts, which pack to next to nothing. The guesses are in the order PNG numbers them: none, the
 * byte to the left, the one above, the middle of both, and whichever of those two or the corner
 * is nearest to where they lead. All five are worked out together, since a large glow has millions.
 */
export const guessedRows = async (
	bytes: Uint8Array,
	width: number,
	channels: number,
	breathe: TBreathe,
) => {
	const rowLength = width * channels;
	const height = bytes.length / rowLength;
	const out = new Uint8Array((rowLength + 1) * height);
	const tried = Array.from({ length: GUESS_COUNT }, () => new Uint8Array(rowLength));
	const [plain, toLeft, toUp, toMiddle, toNearest] = tried;
	// A byte that's off by 255 is off by one the other way.
	const sizes = Uint8Array.from({ length: 256 }, (_, off) => (off < 128 ? off : 256 - off));

	for (let y = 0; y < height; y++) {
		const start = y * rowLength;
		const above = start - rowLength;
		let [sum0, sum1, sum2, sum3, sum4] = [0, 0, 0, 0, 0];

		for (let x = 0; x < rowLength; x++) {
			const value = bytes[start + x];
			const left = x >= channels ? bytes[start + x - channels] : 0;
			const up = y > 0 ? bytes[above + x] : 0;
			const corner = x >= channels && y > 0 ? bytes[above + x - channels] : 0;
			const offLeft = Math.abs(up - corner);
			const offUp = Math.abs(left - corner);
			const offCorner = Math.abs(left + up - corner * 2);
			const nearest =
				offLeft <= offUp && offLeft <= offCorner ? left : offUp <= offCorner ? up : corner;
			plain[x] = value;
			toLeft[x] = value - left;
			toUp[x] = value - up;
			toMiddle[x] = value - ((left + up) >> 1);
			toNearest[x] = value - nearest;
			sum0 += sizes[plain[x]];
			sum1 += sizes[toLeft[x]];
			sum2 += sizes[toUp[x]];
			sum3 += sizes[toMiddle[x]];
			sum4 += sizes[toNearest[x]];
		}

		const sums = [sum0, sum1, sum2, sum3, sum4];
		const best = sums.indexOf(Math.min(...sums));
		out[y * (rowLength + 1)] = best;
		out.set(tried[best], y * (rowLength + 1) + 1);
		await breathe();
	}

	return out;
};

/** How see-through each pixel of a picture is, as a picture of its own for others to be masked by. */
const addMask = async (
	file: PdfFile,
	bytes: Uint8Array,
	width: number,
	height: number,
	breathe: TBreathe,
	isNoise = false,
) =>
	file.addStream(
		`/Type/XObject/Subtype/Image/Width ${width}/Height ${height}/ColorSpace/DeviceGray/BitsPerComponent 8/Interpolate true${isNoise ? "" : `/DecodeParms<</Predictor 15/Colors 1/Columns ${width}>>`}`,
		// Noise is as far off any guess as it is from nothing.
		isNoise ? bytes : await guessedRows(bytes, width, 1, breathe),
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
const halvedColors = async ({ width, height, data }: IPixels, breathe: TBreathe) => {
	const [across, down] = [Math.ceil(width / 2), Math.ceil(height / 2)];
	const bytes = new Uint8Array(across * down * 3);

	for (let y = 0; y < down; y++) {
		for (let x = 0; x < across; x++) {
			let [red, green, blue, alphas] = [0, 0, 0, 0];

			for (let row = y * 2; row < Math.min(y * 2 + 2, height); row++) {
				for (let column = x * 2; column < Math.min(x * 2 + 2, width); column++) {
					const from = (row * width + column) * 4;
					const alpha = data[from + 3];
					red += data[from] * alpha;
					green += data[from + 1] * alpha;
					blue += data[from + 2] * alpha;
					alphas += alpha;
				}
			}

			const at = (y * across + x) * 3;

			if (alphas > 0) {
				bytes[at] = Math.round(red / alphas);
				bytes[at + 1] = Math.round(green / alphas);
				bytes[at + 2] = Math.round(blue / alphas);
			} else if (x > 0) {
				// What can't be seen takes the color beside it, so it packs to nothing.
				bytes.copyWithin(at, at - 3, at);
			}
		}

		await breathe();
	}

	return { width: across, height: down, bytes };
};

/** A picture in the file: of one color when it's `tint`ed, else of its own. */
export const addPicture = async (
	file: PdfFile,
	{ width, height, data }: IPixels,
	tint: string | null,
	breathe: TBreathe,
): Promise<TPdfRef> => {
	const alphas = new Uint8Array(width * height);

	for (let i = 0; i < alphas.length; i++) {
		alphas[i] = data[i * 4 + 3];
	}

	const mask = await addMask(file, alphas, width, height, breathe);

	if (tint) {
		return addTinted(file, tint, mask);
	}

	const colors = await halvedColors({ width, height, data }, breathe);

	return file.addStream(
		`/Type/XObject/Subtype/Image/Width ${colors.width}/Height ${colors.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Interpolate true/DecodeParms<</Predictor 15/Colors 3/Columns ${colors.width}>>/SMask ${refText(mask)}`,
		await guessedRows(colors.bytes, colors.width, 3, breathe),
	);
};

/** How many dots across a pixel picture is written with: more, and its pixels stay square in readers that smooth. */
const PIXEL_PICTURE_DOTS = 3000;

/** A pixel picture, each of its pixels several dots of one color. */
export const addPixels = async (file: PdfFile, picture: IPixelPicture, breathe: TBreathe) => {
	const { width, height } = picture;
	const data = rgbaOf(picture);
	const times = clamp(Math.floor(PIXEL_PICTURE_DOTS / Math.max(width, height)), 1, 12);
	const [across, down] = [width * times, height * times];
	const rows = (channels: readonly number[]) => {
		// Each row starts with how it's guessed: 0 as it is, 2 as how far off it is from the one above.
		const length = across * channels.length + 1;
		const bytes = new Uint8Array(length * down);

		for (let y = 0; y < height; y++) {
			const start = y * times * length;

			for (let x = 0; x < across; x++) {
				const from = (y * width + Math.floor(x / times)) * 4;
				channels.forEach((channel, i) => {
					bytes[start + 1 + x * channels.length + i] = data[from + channel];
				});
			}

			for (let again = 1; again < times; again++) {
				bytes[start + again * length] = 2;
			}
		}

		return bytes;
	};
	const shape = `/Type/XObject/Subtype/Image/Width ${across}/Height ${down}/BitsPerComponent 8/Interpolate false`;
	const mask = await file.addStream(
		`${shape}/ColorSpace/DeviceGray/DecodeParms<</Predictor 15/Colors 1/Columns ${across}>>`,
		rows([3]),
	);
	await breathe();

	return file.addStream(
		`${shape}/ColorSpace/DeviceRGB/DecodeParms<</Predictor 15/Colors 3/Columns ${across}>>/SMask ${refText(mask)}`,
		rows([0, 1, 2]),
	);
};

/** A tile of a finish's specks: one color, as strong in each place as they are there. */
export const addSpecks = async (file: PdfFile, look: ISpeckLook, detail: 1 | 2) => {
	const { rows, side, bits } = speckRows(look, detail);
	const mask = await file.addStream(
		`/Type/XObject/Subtype/Image/Width ${side}/Height ${side}/ColorSpace/DeviceGray/BitsPerComponent ${bits}/Interpolate true/DecodeParms<</Predictor 15/Colors 1/BitsPerComponent ${bits}/Columns ${side}>>`,
		rows,
	);

	return addTinted(file, look.color, mask);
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
	private readonly breathe: TBreathe;

	constructor(file: PdfFile, breathe: TBreathe) {
		this.file = file;
		this.breathe = breathe;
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
				addMask(
					this.file,
					smoothedStrengths(grain.seed, times),
					side,
					side,
					this.breathe,
					times === 1,
				),
			);

			return addTinted(this.file, color, mask);
		});
	}
}
