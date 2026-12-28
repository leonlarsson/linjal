import { type LIGHT_SHAPES } from "#/doc/patterns/lightBars/lightBarSchema";
import type { TVec } from "#/lib/math";

export type TLightShape = (typeof LIGHT_SHAPES)[number];

const TAU = Math.PI * 2;

/** Points along part of an ellipse, from one turn to another. */
const arcOf = ([x, y]: TVec, [rx, ry]: TVec, from: number, to: number, count: number): TVec[] =>
	Array.from({ length: count + 1 }, (_, i) => {
		const turn = from + ((to - from) * i) / count;

		return [x + Math.cos(turn) * rx, y + Math.sin(turn) * ry];
	});

/**
 * The outlines of each shape, `wide` across and `long` from its foot at 0 up to `-long`. Those with
 * a hole have two.
 */
const OUTLINES: Record<TLightShape, (wide: number, long: number) => TVec[][]> = {
	bar: (wide, long) => {
		const reach = Math.min(wide, long) / 2;

		return [
			[
				...arcOf([0, -long + reach], [wide / 2, reach], Math.PI, TAU, 18),
				...arcOf([0, -reach], [wide / 2, reach], 0, Math.PI, 18),
			],
		];
	},
	petal: (wide, long) => {
		const side = (way: number) =>
			Array.from({ length: 20 }, (_, i): TVec => {
				const along = way > 0 ? i / 20 : 1 - i / 20;

				return [(way * wide * Math.sin(along ** 0.8 * Math.PI)) / 2, -long * along];
			});

		return [[...side(1), ...side(-1)]];
	},
	circle: (wide, long) => [arcOf([0, -long / 2], [wide / 2, long / 2], 0, TAU, 56).slice(1)],
	hoop: (wide, long) => {
		const rim = Math.min(wide, long) * 0.17;
		const at: TVec = [0, -long / 2];

		return [
			arcOf(at, [wide / 2, long / 2], 0, TAU, 56).slice(1),
			arcOf(at, [wide / 2 - rim, long / 2 - rim], 0, TAU, 56).slice(1),
		];
	},
	arch: (wide, long) => {
		const reach = Math.min(wide / 2, long);

		return [
			[
				[wide / 2, 0],
				[-wide / 2, 0],
				...arcOf([0, -long + reach], [wide / 2, reach], Math.PI, TAU, 24),
			],
		];
	},
	block: (wide, long) => {
		const reach = Math.min(wide, long) * 0.14;
		const corner = (x: number, y: number, from: number) =>
			arcOf([x, y], [reach, reach], from, from + TAU / 4, 6);
		const [across, far] = [wide / 2 - reach, -long + reach];

		return [
			[
				...corner(-across, far, Math.PI),
				...corner(across, far, Math.PI * 1.5),
				...corner(across, -reach, 0),
				...corner(-across, -reach, Math.PI / 2),
			],
		];
	},
	diamond: (wide, long) => [
		[
			[0, 0],
			[-wide / 2, -long / 2],
			[0, -long],
			[wide / 2, -long / 2],
		],
	],
	triangle: (wide, long) => [
		[
			[0, 0],
			[-wide / 2, -long],
			[wide / 2, -long],
		],
	],
	drop: (wide, long) => {
		const reach = Math.min(wide / 2, long / 2);

		return [
			[[0, 0], ...arcOf([0, -long + reach], [wide / 2, reach], Math.PI - 0.35, TAU + 0.35, 30)],
		];
	},
	wave: (wide, long) => {
		const side = (way: number) =>
			Array.from({ length: 29 }, (_, i): TVec => {
				const along = way > 0 ? i / 28 : 1 - i / 28;

				return [Math.sin(along * TAU) * wide * 0.45 + (way * wide) / 4, -long * along];
			});

		return [[...side(1), ...side(-1)]];
	},
};

export const outlinesOfLight = (shape: TLightShape, wide: number, long: number) =>
	OUTLINES[shape](wide, long);
