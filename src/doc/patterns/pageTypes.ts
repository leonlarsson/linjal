import { type TPatternKind } from "./kinds/kindTypes";
import { type TPattern } from "./patternSchema";

/** An example on a page, by its file's name in `examples/patterns/`. */
export interface IPageExample {
	id: string;
	/**
	 * How far into its loop it's shown and starts to play, from 0 to 1, where it looks its best.
	 * One whose loop starts with little on it starts later.
	 * It starts at 0 without one.
	 */
	opensAt?: number;
	/**
	 * What's kept in view where the page's large picture is cut to its box.
	 * The middle without one.
	 */
	focus?: [x: number, y: number];
}

/** A pattern thrown for a page. */
export interface IPageThrow {
	seed: number;
	asOf: number;
	settings?: Partial<Omit<TPattern, "box" | "kind" | "seed">>;
}

/**
 * An example for the picture a link is previewed with, beside the page's name.
 * One that's told from others when it's as small as in a chat.
 */
export interface IPagePreview {
	id: string;
	/** How far into its loop it is, from 0 to 1. */
	at?: number;
	/** What's in the middle of the preview, as shares of the example's width and height. */
	focus: [x: number, y: number];
	/**
	 * How large it is there, to its own 1920 × 1080: at least 0.59, to reach from top to bottom.
	 * Pixel art keeps its pixels square and sharp where each comes to a whole number of the preview's.
	 * Just as tall as the preview without one.
	 */
	scale?: number;
	/**
	 * Whether it goes on under the words' side rather than being cut where that begins.
	 * For one thing on a plain ground that's wider than its own side.
	 */
	runsUnderWords?: boolean;
	ink?: string;
}

/**
 * What the page about a kind (`/patterns/<slug>`) is called, says and shows.
 * What it could have several of is a list, and the page shows all that's in it.
 */
export interface IPatternKindPage {
	/** Its address, after `/patterns/`. Public: once it's out there it never changes. */
	slug: string;
	/** The kind as one says it before "pattern": a Triangle pattern, a Weave pattern. */
	word: string;
	paragraphs: string[];
	examples: IPageExample[];
	/** What a link to it is previewed with, where that's better than the page's large picture. */
	preview?: IPagePreview;
	tile?: IPageExample;
	throws: IPageThrow[];
	related: TPatternKind[];
}

export const thrownAsOf = (asOf: number, seeds: number[]): IPageThrow[] =>
	seeds.map((seed) => ({ seed, asOf }));

export const tuned = (seed: number, settings: IPageThrow["settings"]): IPageThrow => ({
	seed,
	asOf: 9,
	settings,
});
