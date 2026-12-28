import type { Ref } from "react";

import { add, distance, normalize, scale, sub, type TVec } from "#/lib/math";

import styles from "./SliceOver.module.css";

/** How far inside a cut's end its handle is, so it's whole at the window's edge, in px. */
const HANDLE_IN = 9;

/** A cut's line, and where it's taken hold of to turn it or size it, and to bend it. */
export interface ICutOver {
	path: TVec[];
	ends: [TVec, TVec] | null;
	middle: TVec | null;
}

/** What's drawn over the picture, in px of its room. */
export interface ISliceOver {
	/** The picked piece's outline. */
	piece: TVec[] | null;
	cut: ICutOver | null;
	/** Where a cut will go on to from the pointer. */
	ahead: TVec[] | null;
}

const NOTHING: ISliceOver = { piece: null, cut: null, ahead: null };

const layPath = (of: Element, path: TVec[] | null) => {
	of.setAttribute("points", (path ?? []).map((spot) => spot.join()).join(" "));
};

const layHandle = (of: Element, at: TVec | null | undefined) => {
	of.setAttribute("visibility", at ? "visible" : "hidden");

	if (at) {
		of.setAttribute("cx", String(at[0]));
		of.setAttribute("cy", String(at[1]));
	}
};

/** Draws it by hand and not by React: it follows the pointer, with nothing else on the page touched. */
export const drawOver = (over: SVGSVGElement, { piece, cut, ahead }: ISliceOver = NOTHING) => {
	const [pieceUnder, pieceLine, cutUnder, cutLine, from, to, middle, aheadUnder, aheadLine] =
		over.children;
	layPath(pieceUnder, piece);
	layPath(pieceLine, piece);
	const path = cut?.path ?? [];
	layPath(cutUnder, path);
	layPath(cutLine, path);
	const last = path.length - 1;
	const isClosed = path.length > 2 && distance(path[0], path[last]) < 1;
	const inFrom = (end: TVec, next: TVec) =>
		isClosed ? end : add(end, scale(normalize(sub(next, end)), HANDLE_IN));
	layHandle(from, cut?.ends && inFrom(cut.ends[0], path[1]));
	layHandle(to, cut?.ends && inFrom(cut.ends[1], path[last - 1]));
	layHandle(middle, cut?.middle);
	layPath(aheadUnder, ahead);
	layPath(aheadLine, ahead);
};

/** What `drawOver()` draws on, empty. */
export const SliceOver = ({ ref }: { ref: Ref<SVGSVGElement> }) => (
	<svg ref={ref} className={styles.over} aria-hidden>
		<polygon className={`${styles.piece} ${styles.under}`} />

		<polygon className={`${styles.piece} ${styles.line}`} />

		<polyline className={`${styles.cut} ${styles.under}`} />

		<polyline className={`${styles.cut} ${styles.line}`} />

		<circle className={styles.handle} r={5} />

		<circle className={styles.handle} r={5} />

		<circle className={styles.handle} r={4} />

		<polyline className={styles.aheadUnder} />

		<polyline className={styles.ahead} />
	</svg>
);
