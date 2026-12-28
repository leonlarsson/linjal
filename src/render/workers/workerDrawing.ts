import type { IDisplayList } from "#/doc/display/drawList";
import type { TPath } from "#/doc/geometry/path";
import { applyMatrix, multiply, type TMatrix, type TVec } from "#/lib/math";

import { renderToCanvas } from "../canvas/drawCanvas";

/**
 * Whether a worker draws a picture exactly as the page does. A browser may blur another way in a
 * worker, or have it draw without the graphics card. So the page sends each worker a card of its
 * own drawing, and the worker draws the same and compares. And in Chrome a worker's canvas
 * (`OffscreenCanvas`) cuts along a mask in whole pixels, where the page's smooths the edge: a
 * picture that's cut anywhere but between pixels is left to the page.
 */

/** Large enough for a browser to draw it as it does a whole picture. */
const CARD_SIZE = 512;
/** What it's drawn in, so everything on it lies between pixels. */
const CARD_UNITS = 240;

/** A bit of all that's drawn with: a glow, a gradient, a curved line and fading. */
const cardList = (): IDisplayList => {
	const path: TPath = [
		["M", 30.3, 40.7],
		["C", 90, 5, 160, 90, 220.6, 60.2],
		["L", 190.4, 215.1],
		["C", 130, 180, 80, 240, 40.9, 200.8],
		["Z"],
	];
	const stops = [
		{ offset: 0, color: "#ff8a3cff" },
		{ offset: 1, color: "#3c50ff90" },
	];

	return {
		width: CARD_UNITS,
		height: CARD_UNITS,
		backdrop: [],
		groups: [
			{
				shapeId: "card",
				opacity: 0.9,
				blend: "normal",
				glow: { color: "#40ffc0", radius: 14, strength: 1 },
				items: [
					{
						path,
						matrix: [0.98, 0.17, -0.17, 0.98, 12.5, -8.25],
						fill: {
							paint: { kind: "linear", x1: 30, y1: 40, x2: 190, y2: 215, stops },
							hasSeam: false,
						},
						stroke: {
							paint: { kind: "solid", color: "#102030" },
							width: 3.3,
							cap: "round",
							join: "round",
							dash: [17, 9],
							dashOffset: 4,
						},
					},
				],
			},
		],
	};
};

/** The card's pixels as whoever calls this draws it; null where nothing can be drawn. */
export const drawTestCard = () => {
	const canvas = renderToCanvas(cardList(), CARD_SIZE / CARD_UNITS);

	return canvas.getContext("2d")?.getImageData(0, 0, canvas.width, canvas.height).data ?? null;
};

/** Near enough a whole pixel to cover no part of the next that could be seen. */
const HAIR = 1e-4;

const isOnPixels = (value: number) => Math.abs(value - Math.round(value)) < HAIR;

/** Whether every side of a path runs level or upright along the pixels, so none is cut in two by it. */
export const runsAlongPixels = (path: TPath, matrix: TMatrix) => {
	let start: TVec | null = null;
	let last: TVec | null = null;
	const isAlong = (from: TVec | null, to: TVec | null) =>
		!from || !to || Math.abs(from[0] - to[0]) < HAIR || Math.abs(from[1] - to[1]) < HAIR;

	for (const segment of path) {
		if (segment[0] === "Z") {
			if (!isAlong(last, start)) {
				return false;
			}

			last = start;
		} else if (segment[0] === "M" || segment[0] === "L") {
			const at = applyMatrix(matrix, [segment[1], segment[2]]);

			if (!at.every(isOnPixels)) {
				return false;
			}

			// A loop that's left open is closed by whoever cuts along it.
			if (!isAlong(last, segment[0] === "M" ? start : at)) {
				return false;
			}

			start = segment[0] === "M" ? at : start;
			last = at;
		} else {
			return false;
		}
	}

	return isAlong(last, start);
};

/** Whether everything a list is masked by, the artboard too, runs along the pixels at a scale. */
const cutsAlongPixels = ({ width, height, backdrop, groups }: IDisplayList, scale: number) => {
	const view: TMatrix = [scale, 0, 0, scale, 0, 0];
	const known = new Map<TPath, boolean>();
	const isAlong = (path: TPath) => {
		const is = known.get(path) ?? runsAlongPixels(path, view);
		known.set(path, is);

		return is;
	};

	return (
		isOnPixels(width * scale) &&
		isOnPixels(height * scale) &&
		groups.every(
			({ clips = [], layers = [] }) =>
				clips.every(isAlong) && layers.every((layer) => (layer.clips ?? []).every(isAlong)),
		) &&
		[backdrop, ...groups.map(({ items }) => items)].every((items) =>
			items.every(({ clip, matrix }) => !clip || runsAlongPixels(clip, multiply(view, matrix))),
		)
	);
};

/** Given the page's card, says of each list whether what's drawn of it here is what the page draws. */
export const newDrawingCheck = (ofPage: Uint8ClampedArray | null) => {
	const own = drawTestCard();
	const isAlike =
		ofPage !== null &&
		own?.length === ofPage.length &&
		own.every((value, i) => value === ofPage[i]);

	return (list: IDisplayList, scale: number) => isAlike && cutsAlongPixels(list, scale);
};
