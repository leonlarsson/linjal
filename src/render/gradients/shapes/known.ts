import type { TUniforms } from "../uniforms";

/** What a shape asks for by whole numbers: `chance(4, 480)`, or in a loop of six `chanceOf(i, 481, 6)`. */
const ASKED = /chance\((\d+), (\d+)\)|chanceOf\((.+?), (\d+), (\d+)\)/g;

export type TChanceAt = (i: number, layer: number) => number;

const mixed = (whole: number) => {
	let x = whole;
	x ^= x >>> 16;
	x = Math.imul(x, 0x7feb352d);
	x ^= x >>> 15;
	x = Math.imul(x, 0x846ca68b);

	return x ^ (x >>> 16);
};

/** The same numbers as the shaders' own `chance()` gives. */
export const chanceBy =
	(seed: number): TChanceAt =>
	(i, layer) =>
		(mixed((i + mixed((layer + Math.imul(seed, 977)) | 0)) | 0) >>> 8) / 16777216;

/** What a shape is told by its seed alone, as `known` in its shader, and that shader. */
interface IKnownShape {
	source: string;
	known: (seed: number) => TUniforms[string];
}

/**
 * A shape that looks up the numbers that are the same all over the picture: none is worked out for each pixel.
 * One with a function of its own is told what that makes of them, four at a time.
 */
export const withKnown = (
	own: string,
	workedOut?: (chance: TChanceAt) => number[],
): IKnownShape => {
	if (workedOut) {
		return {
			source: `uniform vec4 known[${workedOut(chanceBy(0)).length / 4}];\n${own}`,
			known: (seed) => ({ by: 4, values: workedOut(chanceBy(seed)) }),
		};
	}

	const asked: (readonly [i: number, layer: number])[] = [];
	const placeOf = (i: number, layer: number) =>
		asked.findIndex((one) => one[0] === i && one[1] === layer);
	const calls = [...own.matchAll(ASKED)];

	// Those of a loop lie one after another, so they come first.
	for (const [, , , , layer, count] of calls) {
		if (count !== undefined && placeOf(0, Number(layer)) < 0) {
			asked.push(...Array.from({ length: Number(count) }, (_, i) => [i, Number(layer)] as const));
		}
	}

	for (const [, i, layer] of calls) {
		if (i !== undefined && placeOf(Number(i), Number(layer)) < 0) {
			asked.push([Number(i), Number(layer)]);
		}
	}

	const source = own.replace(ASKED, (_, i, layer, each, layerOfEach) =>
		i === undefined
			? `known[${placeOf(0, Number(layerOfEach))} + ${each}]`
			: `known[${placeOf(Number(i), Number(layer))}]`,
	);

	return {
		source: asked.length > 0 ? `uniform float known[${asked.length}];\n${source}` : own,
		known: (seed) => {
			const chance = chanceBy(seed);

			return { by: 1, values: asked.map(([i, layer]) => chance(i, layer)) };
		},
	};
};
