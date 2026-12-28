import {
	CORAL_STYLES,
	CoralPieceSchema,
	type TCoral,
	type TCoralPiece,
	type TCoralStyle,
} from "#/doc/patterns/coral/coralSchema";
import { hundredths } from "#/lib/math";

import { type TPattern } from "../patternSchema";

export type TStart = Exclude<TCoral["startsFrom"], "auto">;

export type TGrows = Exclude<TCoral["growsAt"], "auto">;

export interface ICoralLook {
	label: string;
	start: TStart | "frame";
	layout: "middle" | "strewn" | "rows" | "floor";
	/** How large it starts, as a share of the picture's shorter side. */
	size: number;
	reach?: number;
	grows?: TGrows;
	coloring?: Exclude<TCoral["coloring"], "auto">;
	symmetry?: number;
	layers?: number;
	bristles?: number;
	fatness?: number;
	inset?: number;
	isBeads?: boolean;
	/** How much wider its folds are than the setting says. */
	fold?: number;
}

export const CORALS: Record<TCoralStyle, ICoralLook> = {
	coral: {
		label: "Coral",
		inset: -0.13,
		start: "circle",
		layout: "middle",
		size: 0.2,
		reach: 0.85,
		coloring: "outward",
	},
	brain: {
		label: "Brain coral",
		start: "circle",
		layout: "middle",
		size: 0.5,
		reach: 2.6,
		inset: -0.12,
	},
	colony: {
		label: "Colony",
		start: "circle",
		layout: "strewn",
		size: 0.08,
		reach: 1.05,
		inset: -0.13,
		coloring: "each",
	},
	snowflake: {
		label: "Snowflake",
		inset: -0.13,
		start: "star",
		layout: "middle",
		size: 0.3,
		reach: 0.62,
		symmetry: 6,
		grows: "tips",
		coloring: "outward",
		fold: 1.7,
	},
	polyps: {
		label: "Polyps",
		inset: -0.13,
		start: "circle",
		layout: "middle",
		size: 0.2,
		bristles: 0.7,
		reach: 0.75,
		coloring: "outward",
		fold: 1.8,
	},
	ages: {
		label: "Ages",
		inset: -0.13,
		start: "circle",
		layout: "middle",
		size: 0.2,
		reach: 1,
		layers: 5,
		fold: 1.3,
	},
	ring: { label: "Ring", start: "ring", layout: "middle", size: 0.62, reach: 0.6 },
	heart: { label: "Heart", start: "heart", layout: "middle", size: 0.62, reach: 0.45 },
	reef: {
		label: "Reef",
		inset: -0.05,
		start: "bar",
		layout: "floor",
		size: 1,
		reach: 1.5,
		grows: "along",
		coloring: "each",
	},
	ripples: {
		label: "Ripples",
		start: "bar",
		layout: "rows",
		size: 1,
		reach: 1.05,
		inset: -0.13,
		coloring: "each",
	},
	frame: { label: "Frame", start: "frame", layout: "middle", size: 0.8, reach: 0.75, inset: 0 },
	beads: {
		label: "Beads",
		start: "circle",
		layout: "strewn",
		size: 0.09,
		reach: 0.95,
		inset: -0.13,
		coloring: "each",
		isBeads: true,
	},
	small: { label: "A small one", start: "circle", layout: "middle", size: 0.1, reach: 0.1 },
};

export const styleOfCoral = (variant: string) =>
	CORALS[CORAL_STYLES.find((one) => one === variant) ?? "coral"];

export const CORAL_NAMES = CORAL_STYLES.map((value) => ({
	value,
	label: CORALS[value].label,
	...(CORALS[value].layout === "middle" && {
		leavesOut: { count: "This style is one coral. Add more under Pieces." },
	}),
}));

export const CORAL_PIECE_NAMES: Record<TCoralPiece["kind"], string> = {
	circle: "Circle",
	ring: "Ring",
	square: "Square",
	triangle: "Triangle",
	star: "Star",
	heart: "Heart",
	bar: "Bar",
	stone: "Stone",
};

/** A new piece of a kind, in the middle of the picture. */
export const newCoralPiece = (id: string, kind: TCoralPiece["kind"]): TCoralPiece =>
	CoralPieceSchema.parse({ id, kind, ...(kind === "stone" && { size: 0.3 }) });

/** Why turning a Coral does nothing: bars from side to side, with no colors or folds that lean. */
export const whyNoCoralAngle = ({
	variant,
	coral: own,
}: Pick<TPattern, "variant" | "coral">): string | null => {
	const { layout } = styleOfCoral(variant);

	return layout === "rows" && own.coloring !== "across" && own.growsAt !== "along"
		? "Its bars always go from side to side."
		: null;
};

/** A random look of its own. */
export const coralLook = <T extends Omit<TPattern, "box">>(
	thrown: T,
	sets: { name: string; colors: string[] }[],
	random: () => number,
): T => {
	const [kind, dealt, isOwn, large, odd, much, turned, many, fills, fat, waves] = Array.from(
		{ length: 11 },
		random,
	);
	const variant = CORAL_STYLES[Math.floor(kind * CORAL_STYLES.length)];
	const { reach, layout } = CORALS[variant];
	const colors = isOwn < 0.9 ? sets[Math.floor(dealt * sets.length)].colors : thrown.colors;
	const oddities: Partial<TCoral>[] = [
		{ boxiness: hundredths(0.6 + much * 0.4) },
		{ twist: hundredths((much < 0.5 ? -1 : 1) * (0.6 + (much % 0.5) * 0.8)) },
		{ twist: hundredths((much < 0.5 ? -1 : 1) * (0.6 + (much % 0.5) * 0.8)) },
		{ relief: hundredths(0.4 + much * 0.5) },
		{ mirror: much < 0.4 ? "sides" : "four" },
		{ symmetry: 3 + Math.floor(much * 6) },
		{ layerCount: 4 + Math.floor(much * 5), layerGap: 0.1 },
		{ fatness: hundredths(0.6 + much * 0.35) },
		{ fatness: hundredths(-0.6 - much * 0.3) },
		{ current: hundredths(0.3 + much * 0.5) },
		{ growsAt: "patches" },
		{ growsAt: "tips", growthBias: 1 },
		{ grown: hundredths(0.35 + much * 0.35) },
		{ bristleLength: hundredths(0.5 + much), bristleSpacing: 1 },
	];

	return {
		...thrown,
		variant,
		size: Math.round(9 + large ** 1.6 * 24),
		count: layout === "floor" ? 4 + Math.floor(many * 6) : 3 + Math.floor(many * 7),
		angle: turned < 0.4 ? 0 : [45, 90, -45, 30, 180][Math.floor(turned * 997) % 5],
		hasLines: false,
		colors,
		coral: {
			...thrown.coral,
			reach: hundredths((reach ?? 1) > 2 ? 0.55 : 0.4 + fills * 0.35),
			fatness: hundredths(-0.2 + fat * 0.4),
			ripple: hundredths(0.25 + waves * 0.35),
			...(odd < 0.55 ? oddities[Math.floor((odd / 0.55) * oddities.length)] : {}),
		},
	};
};
