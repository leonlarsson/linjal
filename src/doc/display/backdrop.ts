import type { TResolvedPaint } from "#/doc/look/paint/resolvedPaint";
import { IDENTITY } from "#/lib/math";

import { poseBackground } from "../animation/pose";
import { rectPath, transformPath } from "../geometry/path";
import type { TBackground, TDoc } from "../schema";

import { patternPath } from "./backgroundPattern";
import type { IDrawItem } from "./drawList";

/** `reach` is how far past the artboard, each way, it's asked to go on. */
const backdropOf = (
	background: TBackground,
	{ width, height }: { width: number; height: number },
	reach: number,
): IDrawItem[] => {
	if (background.isTransparent) {
		return [];
	}

	// Taken from 0, since -0 is another number to whatever compares two lists.
	const corner = 0 - reach;
	const frame = rectPath(corner, corner, width + reach * 2, height + reach * 2);
	const items: IDrawItem[] = [
		{
			path: frame,
			matrix: IDENTITY,
			fill: { paint: { kind: "solid", color: background.color }, hasSeam: false },
		},
	];
	// Past the artboard it starts a whole number of its own steps earlier, so within it nothing moves.
	const step = Math.max(background.patternSize, 2);
	const isSquare = background.pattern === "grid" || background.pattern === "dots";
	const [stepX, stepY] = [step, isSquare ? step : step * Math.sqrt(3)];
	const [left, up] = [Math.ceil(reach / stepX) * stepX, Math.ceil(reach / stepY) * stepY];
	const whole = patternPath(background, width + left + reach, height + up + reach);
	const path = reach > 0 ? transformPath(whole, [1, 0, 0, 1, -left, -up]) : whole;

	if (path.length > 0) {
		const paint: TResolvedPaint = { kind: "solid", color: background.patternColor };
		items.push(
			background.pattern === "dots"
				? { path, matrix: IDENTITY, clip: frame, fill: { paint, hasSeam: false } }
				: {
						path,
						matrix: IDENTITY,
						clip: frame,
						stroke: {
							paint,
							width: background.patternLineWidth,
							cap: "butt",
							join: "miter",
							dash: null,
							dashOffset: 0,
						},
					},
		);
	}

	return items;
};

let lastBackdrop: {
	doc: TDoc;
	background: TBackground;
	reach: number;
	items: IDrawItem[];
} | null = null;

/** The backdrop, which only changes with the background, as its keyframes have it now, or the artboard's size. */
export const backdropAt = (doc: TDoc, time: number, reach: number): IDrawItem[] => {
	const background = poseBackground(doc, time);

	if (
		!lastBackdrop ||
		lastBackdrop.background !== background ||
		lastBackdrop.doc.width !== doc.width ||
		lastBackdrop.doc.height !== doc.height ||
		lastBackdrop.reach !== reach
	) {
		lastBackdrop = { doc, background, reach, items: backdropOf(background, doc, reach) };
	}

	return lastBackdrop.items;
};
