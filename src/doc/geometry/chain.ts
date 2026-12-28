import type { TCurve } from "#/doc/geometry/bezier";
/** A run of curves, each starting where the last ended; closed when it comes back round. */
export interface IChain {
	curves: TCurve[];
	isClosed: boolean;
	/**
	 * How much of its width it has where each curve starts and, last, where the last one ends.
	 * One more than there are curves.
	 * Left out where its points say nothing of it (`widthShare`).
	 */
	shares?: number[];
}
