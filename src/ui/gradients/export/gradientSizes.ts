import { type ISize, sizeWords } from "#/lib/size";
import { largestGradient } from "#/render/gradients/gradientFiles";

/** A size a file can be made in, by how many times the gradient's own it is. */
export interface IGradientSize {
	id: string;
	scale: number;
	label: string;
	isPossible: boolean;
}

const LARGEST = "largest";
const PICTURE_SCALES = [1, 2, 3, 4];
const LONG_SIDES = { video: [3840, 2560, 1920, 1280], gif: [1280, 960, 640, 480, 320] };

export type TMovingFormat = keyof typeof LONG_SIDES;

/** What a size comes to at a scale; a film's sides are even, as the encoders want them. */
export const sizeAt = ({ width, height }: ISize, scale: number, isEven = false) => {
	const step = isEven ? 2 : 1;
	const [wide, high] = [width, height].map((side) =>
		Math.max(Math.round((side * scale) / step) * step, step),
	);

	return { width: wide, height: high };
};

/** The sizes of a still one: its own and larger, up to the largest a browser makes. */
export const pictureSizes = (size: ISize): IGradientSize[] => {
	const largest = largestGradient(size);
	const { width, height } = sizeAt(size, largest);

	return [
		...PICTURE_SCALES.map((scale) => ({
			id: String(scale),
			scale,
			label: `${scale}× (${sizeWords(sizeAt(size, scale))} px)`,
			isPossible: scale <= largest,
		})),
		{
			id: LARGEST,
			scale: largest,
			label: `Largest (${sizeWords({ width, height })} px)`,
			isPossible: true,
		},
	];
};

/** The sizes of a moving one, by its longer side: drawn anew, so larger is sharper. */
export const movingSizes = (format: TMovingFormat, size: ISize): IGradientSize[] =>
	LONG_SIDES[format].map((side) => {
		const scale = side / Math.max(size.width, size.height);

		return {
			id: String(side),
			scale,
			label: `${sizeWords(sizeAt(size, scale, format === "video"))} px`,
			isPossible: true,
		};
	});
