import { type TEffect } from "#/doc/schema/animation";
import { type TBlend, type TGlow, type TStroke } from "#/doc/schema/look";
import { type TPaint } from "#/doc/schema/paint";
import { type TSymmetry } from "#/doc/schema/shape";
import type { TVec } from "#/lib/math";

/** The settings of drawing with symmetry, shared by every tool that draws. */
export interface ISymmetryOptions {
	/** What's drawn repeats round the center, as it's drawn. */
	enabled: boolean;
	kind: Exclude<TSymmetry["kind"], "none">;
	/** How many times it shows, for the kinds that turn round the center; 1 is once, as drawn. */
	copyCount: number;
	/** Every other copy is mirrored: a kaleidoscope. */
	isMirrored: boolean;
	/**
	 * Where the center was put on the page; null for the artboard's middle. Read it with
	 * `symmetryCenterOf()`, since the shape below comes first.
	 */
	center: TVec | null;
	/**
	 * The shape new lines go round with: the last one drawn, or the one that was selected as this
	 * was switched on. Its center is the center while it's there, so the two stay together when
	 * the artboard is resized or the whole drawing moved.
	 */
	centerShapeId: string | null;
	/** How far the lines lie from upright, in degrees: only when taken after a shape that's turned. */
	turn: number;
	/** The next press on the canvas says where the center goes. */
	isMovingCenter: boolean;
	/** The colors new lines take in turn; none leaves them the brush's own. */
	lineColors: string[];
	/** New lines turn round the center, each the other way from the one before. */
	spins: boolean;
	/**
	 * The effects new lines get, for a drawing whose lines have some already; a spin among them
	 * is how `spins` turns them, instead of at its own pace. Another document starts with none.
	 */
	lineEffects: TEffect[];
	/** How new lines blend with what's under them, for such a drawing too: Normal in any other. */
	lineBlend: TBlend;
}

/**
 * What the next line is to be like, for whoever starts the mode from elsewhere
 * (`drawWithSymmetry()`, `openWithSymmetry()`). Whatever is left out is as the last line in the
 * document that repeats has it, and as the mode and the brush have it when there's none.
 */
export interface INextLine {
	kind?: ISymmetryOptions["kind"];
	/** How many times it shows: 1 is once, as drawn. */
	copyCount?: number;
	/** Every other copy is mirrored. Left out, an even number is. */
	isMirrored?: boolean;
	/** What it repeats round, in the document's px. */
	center?: TVec;
	color?: string;
	/** The colors the lines after it take in turn. */
	lineColors?: string[];
	width?: number;
	widthProfile?: TStroke["widthProfile"];
	glow?: Partial<TGlow>;
	/** What faintly or fully fills the space it wraps; null for nothing. */
	fill?: TPaint | null;
	blend?: TBlend;
	effects?: TEffect[];
}

export const DEFAULT_SYMMETRY: ISymmetryOptions = {
	enabled: false,
	kind: "radial",
	copyCount: 12,
	isMirrored: true,
	center: null,
	centerShapeId: null,
	turn: 0,
	isMovingCenter: false,
	lineColors: [],
	spins: false,
	lineEffects: [],
	lineBlend: "normal",
};
