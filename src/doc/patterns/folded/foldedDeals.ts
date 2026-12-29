import type { TPattern } from "../patternSchema";
import { type TThrows, throwsOf } from "../shared/throws";

import {
	FILLINGS,
	FillingSchema,
	ScreenSchema,
	type TFilling,
	type TFillingKind,
	type TFoldedStyle,
	type TScreen,
} from "./foldedSchema";

type TWantedScreen = Partial<Omit<TScreen, "id">>;
type TDeals = (throws: TThrows, wide: number) => TWantedScreen[];

/** What a style is called, and how the seed lays one out in a picture that's `wide` times as wide as tall. */
export const FOLDED_SCENES: Record<TFoldedStyle, { label: string; deals: TDeals }> = {
	screen: {
		label: "Screen",
		deals: ({ between, whole }, wide) => [
			{
				width: Math.max(wide * between(0.7, 0.86), 0.8),
				height: between(0.5, 0.72),
				panelCount: whole(2, 5) * 2 + 1,
				depth: between(0.3, 0.75),
				overlap: between(0.55, 1),
				unevenness: between(0.3, 0.8),
			},
		],
	},
	accordion: {
		label: "Accordion",
		deals: ({ between, whole, pick }, wide) => [
			{
				width: Math.max(wide * between(0.82, 1.2), 0.9),
				height: between(0.55, 0.9),
				panelCount: whole(14, 40),
				depth: between(0.6, 1),
				overlap: pick([0, between(0.4, 1), between(0.6, 1)]),
				unevenness: between(0, 0.45),
				turn: between(-24, 24),
			},
		],
	},
	rows: {
		label: "Rows",
		deals: ({ between, whole }, wide) => {
			const rows = whole(3, 6);
			const [height, panelCount, depth, overlap] = [
				between(0.62, 0.95) / rows,
				Math.round(whole(5, 11) * Math.max(wide, 0.6)),
				between(0.3, 0.9),
				between(0, 0.7),
			];

			return Array.from({ length: rows }, (_, i) => ({
				x: 0.5,
				y: (i + 0.5) / rows,
				width: wide * 1.12,
				height,
				panelCount,
				depth,
				overlap,
				unevenness: between(0.1, 0.5),
			}));
		},
	},
	carousel: {
		label: "Carousel",
		deals: ({ between, whole }) => [
			{
				fold: "ring",
				y: between(0.48, 0.54),
				width: between(0.95, 1.35),
				height: between(0.28, 0.5),
				panelCount: whole(5, 18) * 2,
				depth: between(0.1, 0.8),
				unevenness: between(0, 0.3),
				turn: between(0, 60),
			},
		],
	},
	scroll: {
		label: "Scroll",
		deals: ({ between, whole }) => [
			{
				fold: "spiral",
				width: between(1, 1.5),
				height: between(0.26, 0.5),
				panelCount: whole(18, 60),
				depth: between(0, 0.35),
				overlap: between(0.1, 0.8),
				unevenness: between(0, 0.3),
				turn: between(0, 360),
			},
		],
	},
	book: {
		label: "Book",
		deals: ({ between, whole }) => [
			{
				fold: "fan",
				width: between(1, 1.5),
				height: between(0.4, 0.66),
				panelCount: whole(7, 22),
				depth: between(0.35, 1),
				unevenness: between(0, 0.6),
				turn: between(0, 360),
			},
		],
	},
	ribbon: {
		label: "Ribbon",
		deals: ({ between, whole }, wide) => [
			{
				fold: "wave",
				width: Math.max(wide * between(0.72, 1.2), 0.9),
				height: between(0.3, 0.62),
				panelCount: whole(50, 110),
				depth: between(0.55, 1),
				overlap: between(0, 0.8),
				turn: between(-20, 20),
			},
		],
	},
	stairs: {
		label: "Stairs",
		deals: ({ between, whole, pick }, wide) => [
			{
				width: Math.max(wide * between(0.75, 1), 0.8),
				height: between(0.26, 0.42),
				panelCount: whole(9, 22),
				depth: between(0.5, 1),
				overlap: between(0, 0.9),
				unevenness: between(0.1, 0.5),
				climb: pick([-1, 1]) * between(0.08, 0.16),
			},
		],
	},
	tower: {
		label: "Tower",
		deals: ({ between, whole }) => {
			const floors = whole(3, 6);
			const [sides, step, narrows] = [whole(2, 5) * 2, between(6, 24), between(0, 0.6)];
			const height = 0.72 / floors;

			return Array.from({ length: floors }, (_, i) => ({
				fold: "ring" as const,
				x: 0.5,
				y: 0.5 + (0.5 - (i + 0.5) / floors) * 0.78,
				width: 0.82 * (1 - (i / floors) * narrows),
				height: height * 0.94,
				panelCount: sides,
				depth: between(0, 0.3),
				unevenness: 0,
				turn: i * step,
			}));
		},
	},
	village: {
		label: "Village",
		deals: ({ between, whole }) => {
			const many = whole(12, 34);

			return Array.from({ length: many }, (_, i) => ({
				fold: "ring" as const,
				x: between(0.02, 0.98),
				// From the back to the front.
				y: 0.1 + ((i + between(0, 1)) / many) * 0.86,
				width: between(0.1, 0.3),
				height: between(0.06, 0.42),
				panelCount: whole(3, 8),
				depth: 0,
				unevenness: between(0, 0.3),
				turn: between(0, 90),
			}));
		},
	},
	crossing: {
		label: "Crossing",
		deals: ({ between, whole }, wide) => {
			const many = whole(2, 4);

			return Array.from({ length: many }, (_, i) => ({
				x: between(0.42, 0.58),
				y: between(0.42, 0.58),
				width: Math.max(wide, 0.8) * between(0.7, 1.1),
				height: between(0.3, 0.62),
				panelCount: whole(3, 9),
				depth: between(0.2, 0.7),
				overlap: between(0, 0.5),
				unevenness: between(0.2, 0.7),
				turn: (i / many) * 150 + between(-20, 20),
			}));
		},
	},
	maze: {
		label: "Maze",
		deals: ({ between, whole }) => {
			const many = whole(3, 6);
			const sides = whole(3, 9) * 2;
			const [depth, height, step] = [between(0, 0.6), between(0.14, 0.34), between(0, 40)];

			return Array.from({ length: many }, (_, i) => ({
				fold: "ring" as const,
				width: 1.5 * ((i + 1) / many),
				height: height * (1 + between(-0.3, 0.6)),
				panelCount: sides,
				depth,
				unevenness: between(0, 0.2),
				turn: i * step,
			}));
		},
	},
};

type TDealtBy = Pick<TPattern, "seed" | "variant" | "folded" | "box">;

export const dealtScreens = ({ seed, variant, box }: Omit<TDealtBy, "folded">): TScreen[] =>
	(FOLDED_SCENES[variant as TFoldedStyle] ?? FOLDED_SCENES.screen)
		.deals(throwsOf(seed * 5171 + 29), (box.maxX - box.minX) / (box.maxY - box.minY))
		.map((one, i) => ScreenSchema.parse({ id: `s${i + 1}`, ...one }));

const DRAWN = FILLINGS.filter((kind): kind is Exclude<TFillingKind, "none"> => kind !== "none");

/** Two to four fillings, one of them seldom empty, each in a color of its own. */
export const dealtFillings = ({ seed, colors }: Pick<TPattern, "seed" | "colors">): TFilling[] => {
	const { between, whole, pick, chance } = throwsOf(seed * 733 + 5);
	const many = whole(2, 4);
	const first = pick(["uprights", "uprights", "levels", "levels", "diagonals"] as const);

	return Array.from({ length: many }, (_, i) => {
		const kind = i === 0 ? first : chance(0.35) ? first : chance(0.3) ? "none" : pick(DRAWN);

		return FillingSchema.parse({
			id: `f${i + 1}`,
			kind,
			// Too many empty ones, and there's hardly a picture.
			share: kind === "none" ? between(0.1, 0.45) : between(0.4, 1),
			colorNumber: 2 + ((i + (colors.length > 2 ? 1 : 0)) % Math.max(colors.length - 1, 1)),
			closeness: pick([1, 1, between(0.5, 1), between(1, 2.2)]),
			thickness: pick([1, 1, between(0.6, 1.8)]),
		});
	});
};

export const screensIn = (settings: TDealtBy) =>
	settings.folded.dealsScreens ? dealtScreens(settings) : settings.folded.screens;

export const fillingsIn = (settings: Pick<TPattern, "seed" | "colors" | "folded">) =>
	settings.folded.dealsFillings ? dealtFillings(settings) : settings.folded.fillings;
