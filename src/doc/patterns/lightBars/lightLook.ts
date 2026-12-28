import type { z } from "zod";

import {
	LIGHT_LAYOUTS,
	LIGHT_SHAPES,
	LightRowSchema,
} from "#/doc/patterns/lightBars/lightBarSchema";
import { clamp, seededRandom, type TVec } from "#/lib/math";

import type { TPatternOptions } from "../shared/parts";

import type { TLightShape } from "./lightShapes";

/** What Light bars are given: the rows the seed deals for each style, and a random look. */

export type TLightRow = z.output<typeof LightRowSchema>;
export type TLightLayout = (typeof LIGHT_LAYOUTS)[number];

/** Of the seed's own choice, the shapes that suit each layout. */
const DEALT: Record<TLightLayout, TLightShape[]> = {
	side: ["bar", "bar", "arch", "petal", "wave", "block"],
	fan: ["bar", "bar", "petal", "drop", "triangle"],
	bloom: ["petal", "bar", "circle", "drop", "hoop"],
	nested: ["circle", "arch", "diamond", "block", "bar"],
	wave: ["bar", "circle", "hoop", "petal"],
	spiral: ["petal", "circle", "drop", "bar", "diamond"],
};

/** How long and wide a copy is, how far the row goes and how far in it begins, as it looks right. */
const FITS: Record<TLightLayout, [length: number, width: number, spread: number, inset: number]> = {
	side: [0.78, 0.2, 1.05, 0],
	fan: [0.78, 0.17, 0.86, 0.12],
	bloom: [0.4, 0.2, 2, 0.05],
	nested: [0.94, 0.94, 0.9, 0],
	wave: [0.46, 0.17, 1.5, 0],
	spiral: [0.4, 0.24, 1, 0.3],
};

/** Shapes as wide as they're long, which take a room of their own where they'd be slim. */
const ROUND: TLightShape[] = ["circle", "hoop", "diamond", "block"];

/** A row as it's best by itself. */
export const newLightRow = (id: string, layout: TLightLayout, shape: TLightShape): TLightRow => {
	const [length, width, spread, inset] = FITS[layout];
	const isRound = ROUND.includes(shape) && layout !== "nested";

	return LightRowSchema.parse({
		id,
		layout,
		shape,
		length: isRound ? length * 0.8 : length,
		width: isRound ? length * 0.8 : layout === "nested" && shape === "bar" ? width * 0.5 : width,
		spread,
		inset,
		countScale: layout === "spiral" ? 2 : 1,
		y: layout === "fan" ? 0.98 : 0.5,
	});
};

/**
 * Where a place comes to when the whole pattern is turned round the picture's middle, both as shares
 * of the picture. Turned by as much the other way, it's back.
 */
export const turnedInPicture = (
	[x, y]: TVec,
	degrees: number,
	{ width, height }: { width: number; height: number },
): TVec => {
	const turn = (degrees / 180) * Math.PI;
	const [dx, dy] = [(x - 0.5) * width, (y - 0.5) * height];

	return [
		0.5 + (dx * Math.cos(turn) - dy * Math.sin(turn)) / width,
		0.5 + (dx * Math.sin(turn) + dy * Math.cos(turn)) / height,
	];
};

/** The rows of a pattern: its own, or those the seed deals for its style. */
export const lightRowsIn = ({
	lightBars,
	variant,
	seed,
	box,
}: Omit<TPatternOptions, "box"> & Partial<Pick<TPatternOptions, "box">>): TLightRow[] => {
	if (!lightBars.dealsRows) {
		return lightBars.rows;
	}

	const random = seededRandom(seed * 9173 + 11);
	const layout = LIGHT_LAYOUTS.find((one) => one === variant) ?? "side";
	const shapes = DEALT[layout];
	const picked = seed === 1 ? shapes[0] : shapes[Math.floor(random() * shapes.length)];
	const shape = lightBars.shape === "any" ? picked : lightBars.shape;
	const [wide, tall] = box ? [box.maxX - box.minX, box.maxY - box.minY] : [16, 9];
	const shorter = Math.min(wide, tall);
	const { rowCount } = lightBars;

	return Array.from({ length: rowCount }, (_, i): TLightRow => {
		const one = newLightRow(`r${i + 1}`, layout, shape);
		const [turned, shifted] = [random(), random()];
		const away = rowCount === 1 ? 0 : i / (rowCount - 1) - 0.5;
		const base = { ...one, colorShift: i === 0 ? 0 : shifted };

		if (rowCount === 1) {
			return base;
		}

		switch (layout) {
			// From the foot and from the head of the picture by turns, or from its sides.
			case "fan":
				return {
					...base,
					x:
						rowCount < 3
							? 0.5
							: 0.5 + (i % 2 ? 1 : -1) * Math.floor((i + 1) / 2) * 0.5 * (i ? 1 : 0),
					y: i % 2 ? 0.02 : 0.98,
					angle: i % 2 ? 180 : 0,
					length: one.length * (i % 2 ? 0.62 : 0.86),
				};
			// Beside each other along the picture's longer side, or each across the last.
			case "bloom":
			case "nested":
			case "spiral": {
				const step = Math.min(0.62, ((Math.max(wide, tall) / shorter) * 0.62) / (rowCount - 1));
				const [x, y] = wide >= tall ? [(step * shorter) / wide, 0] : [0, (step * shorter) / tall];
				const size = 1 - 0.16 * (rowCount - 1);

				return {
					...base,
					x: 0.5 + away * (rowCount - 1) * x,
					y: 0.5 + away * (rowCount - 1) * y,
					length: one.length * size,
					width: one.width * size,
					inset: one.inset * size,
					angle: Math.round(turned * 40),
				};
			}
			default:
				// They lie across each other, so each gives less, or the middle would be white.
				return {
					...base,
					angle: Math.round((i * 180) / rowCount),
					strength: Math.round(100 / rowCount ** 0.75) / 100,
				};
		}
	});
};

/** A random look: seldom more than two rows, and one warp at most, so it stays calm. */
export const lightBarsLook = <T extends Omit<TPatternOptions, "box">>(
	thrown: T,
	sets: { colors: string[] }[],
	random: () => number,
): T => {
	const [style, isOwn, dealt, many, slid, spanned, warp, much, leans] = Array.from(
		{ length: 9 },
		random,
	);
	const layouts: TLightLayout[] = [
		"side",
		"side",
		"fan",
		"fan",
		"bloom",
		"bloom",
		"nested",
		"wave",
		"spiral",
	];
	const warps: Partial<TPatternOptions["lightBars"]>[] = [
		{ twist: (much - 0.5) * 260 },
		{ waveDepth: 0.25 + much * 0.5, waveCount: 1 + Math.round(much * 3) },
		{ climb: (much - 0.5) * 0.9 },
		{ stagger: 0.08 + much * 0.2 },
		{ taper: 0.3 + much * 0.5 },
		{ cutShare: 0.25 + much * 0.3, cutCount: 3 + Math.round(much * 5), cutStep: 1 + many },
	];
	const variant = layouts[Math.floor(style * layouts.length)];
	// Long rows that lie across each other get muddled when there are three.
	const most = variant === "side" || variant === "wave" ? 2 : 3;

	return {
		...thrown,
		variant,
		angle: leans < 0.45 ? 0 : Math.round((leans - 0.725) * (variant === "fan" ? 90 : 160)),
		colors: isOwn < 0.92 ? sets[Math.floor(dealt * sets.length)].colors : thrown.colors,
		lightBars: {
			...thrown.lightBars,
			rowCount: many < 0.66 ? 1 : many < 0.93 ? 2 : most,
			slide: Math.round((slid < 0.75 ? 0.25 + slid * 0.8 : -(slid - 0.4)) * 100) / 100,
			colorSpan: Math.round((0.75 + spanned * 0.7) * 100) / 100,
			...(warp < 0.42 ? warps[Math.floor((warp / 0.42) * warps.length)] : {}),
		},
	};
};

export const LIGHT_SHAPE_NAMES: Record<TLightShape, string> = {
	bar: "Bar",
	petal: "Petal",
	circle: "Circle",
	hoop: "Hoop",
	arch: "Arch",
	block: "Block",
	diamond: "Diamond",
	triangle: "Triangle",
	drop: "Drop",
	wave: "Wave",
};

export const LIGHT_LAYOUT_NAMES: Record<TLightLayout, string> = {
	side: "Side by side",
	fan: "Fan",
	bloom: "Bloom",
	nested: "Nested",
	wave: "Wave",
	spiral: "Spiral",
};

export const LIGHT_SHAPE_OPTIONS = LIGHT_SHAPES.map((value) => ({
	value,
	label: LIGHT_SHAPE_NAMES[value],
}));

export const LIGHT_ROW_ADDS = LIGHT_LAYOUTS.map((value) => ({
	value,
	label: LIGHT_LAYOUT_NAMES[value],
}));

/** How many copies a row has. */
export const copiesOf = (row: TLightRow, count: number) =>
	clamp(Math.round(count * row.countScale), 1, 90);
