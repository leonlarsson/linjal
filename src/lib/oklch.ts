import { colorOfLab, labOf, mostChromaAt, type TLab } from "./color";
import { clamp, degToRad, lerp, mod, radToDeg } from "./math";

/** A color by how light it is (0 to 1), how strong, and its hue in degrees, all as the eye has them. */
export interface ILch {
	light: number;
	chroma: number;
	hue: number;
}

export const lchOfLab = ([light, a, b]: TLab): ILch => ({
	light,
	chroma: Math.hypot(a, b),
	hue: mod(radToDeg(Math.atan2(b, a)), 360),
});

export const labOfLch = ({ light, chroma, hue }: ILch): TLab => [
	light,
	Math.cos(degToRad(hue)) * chroma,
	Math.sin(degToRad(hue)) * chroma,
];

export const lchOf = (color: string) => lchOfLab(labOf(color));

/** No stronger than it can be shown. */
export const colorOfLch = (lch: ILch) => colorOfLab(labOfLch(lch));

const LIGHTS = 100;
const HUES = 120;
/** Each worked out once, as it's asked for: it takes long, and it's asked for thousands of times. */
const strengths = new Float32Array((LIGHTS + 1) * HUES);

const strengthIn = (row: number, column: number) => {
	const at = row * HUES + (column % HUES);
	strengths[at] ||= mostChromaAt(row / LIGHTS, degToRad(((column % HUES) * 360) / HUES)) + 1e-6;

	return strengths[at];
};

/** The strongest a hue can be at a lightness and still be shown, to a hundredth or so. */
export const strongestAt = (light: number, hue: number) => {
	const row = clamp(light, 0, 1) * LIGHTS;
	const column = (mod(hue, 360) / 360) * HUES;
	const [top, left] = [Math.min(Math.floor(row), LIGHTS - 1), Math.floor(column)];
	const [down, across] = [row - top, column - left];

	return lerp(
		lerp(strengthIn(top, left), strengthIn(top, left + 1), across),
		lerp(strengthIn(top + 1, left), strengthIn(top + 1, left + 1), across),
		down,
	);
};
