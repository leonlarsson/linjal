import type { IDrawGroup } from "#/doc/display/drawList";
import type { TPath } from "#/doc/geometry/path";
import type { TMatrix } from "#/lib/math";

import type { ILayer } from "./layers";

/** A run of shapes that were the same in the last frame, as one picture of them. */
export interface IStillRun {
	key: string;
	layer: ILayer;
}

/**
 * What a canvas that plays keeps between frames (`drawDisplayList()`'s `stillRuns`): where
 * shapes that lie next to each other in the drawing order are the ones the last frame had, they're
 * drawn on a canvas of their own and put back as one picture for as long as they stay so. A city's
 * houses are two hundred outlines right across the picture, and only the cars under them move.
 */
export interface IStillRuns {
	view: TMatrix | null;
	/** By each shape's key, how many frames running it has been there. */
	seen: Map<string, number>;
	runs: IStillRun[];
}

export const newStillRuns = (): IStillRuns => ({ view: null, seen: new Map(), runs: [] });

/** Fewer shapes than this are as quickly drawn as put back. */
export const SHORTEST_RUN = 16;

/**
 * A shape stands still once it has for this many frames: one whose color changes slowly is the
 * same for a frame or two, and a picture made of it would only be thrown away.
 */
export const STILL_FRAMES = 5;

let pathCount = 0;

const pathNumbers = new WeakMap<TPath, number>();

const numberOfPath = (path: TPath) => {
	const known = pathNumbers.get(path);

	if (known !== undefined) {
		return known;
	}

	pathCount += 1;
	pathNumbers.set(path, pathCount);

	return pathCount;
};

/** What a group draws, by the outlines themselves; null for one that isn't drawn plainly. */
export const stillKeyOf = ({ items, glow, opacity, blend, layers, clips }: IDrawGroup) =>
	glow || layers || clips || opacity < 1 || blend !== "normal" || items.some(({ clip }) => clip)
		? null
		: JSON.stringify(
				items.map(({ path, matrix, fill, stroke }) => [numberOfPath(path), matrix, fill, stroke]),
			);
