import { localBoundsOf } from "#/doc/displayList";
import { newId } from "#/doc/ids";
import { hasFixed, litPaint } from "#/doc/pixels/paint";
import {
	isPaintLayer,
	PixelLightSchema,
	type TPixelLight,
	type TPixels,
} from "#/doc/pixels/schema";
import { applyMatrix, invert, type TVec } from "#/lib/math";

import { reachScale } from "../pointer";
import { editor } from "../store";
import { notify } from "../toasts";

import { isPixelToolInHand, LIGHTS_ID, pixelOptions } from "./options";
import { changePixels, pictureInHand, type TPixelShape } from "./pictures";
import { placeOf } from "./stroke";

/**
 * A picture's lights on the canvas: the sun and the lamps, put down, moved and made to reach further by
 * their handles. A light's place is in pixels of the picture, and it may stand outside it, as the sun does.
 */

/** The most a picture can hold (as the format has it). */
export const MOST_LIGHTS = 64;

/** How near a handle, in px of the screen, a press takes it. */
const NEAR = 13;

/** Where a place in the picture is in the window. */
export const lightToScreen = (shape: TPixelShape, [x, y]: TVec): TVec => {
	const { view } = editor();
	const { minX, minY, maxX, maxY } = localBoundsOf(shape);
	const [px, py] = applyMatrix(placeOf(shape), [
		minX + ((x + 0.5) / shape.pixels.width) * (maxX - minX),
		minY + ((y + 0.5) / shape.pixels.height) * (maxY - minY),
	]);
	return [px * view.zoom + view.x, py * view.zoom + view.y];
};

/** Which place in the picture a place on the page is, to a pixel. */
const placeUnder = (shape: TPixelShape, at: TVec): TVec => {
	const { minX, minY, maxX, maxY } = localBoundsOf(shape);
	const [x, y] = applyMatrix(invert(placeOf(shape)), at);
	return [
		Math.round(((x - minX) / (maxX - minX)) * shape.pixels.width - 0.5),
		Math.round(((y - minY) / (maxY - minY)) * shape.pixels.height - 0.5),
	];
};

/** Where the handle that sets a lamp's reach is: to its right, as far as it lights. */
export const reachHandleOf = ({ x, y, reach }: TPixelLight): TVec => [x + reach, y];

export const pickLight = (id: string | null) => pixelOptions().set({ pickedLightId: id });

type TGrip = { id: string; part: "place" | "reach" };

/** What's under the pointer: a light, or the reach of the one that's picked. */
export const gripUnder = (shape: TPixelShape, screen: TVec): TGrip | null => {
	const { pickedLightId } = pixelOptions();
	const near = NEAR * reachScale();
	const isNear = (place: TVec) => {
		const [x, y] = lightToScreen(shape, place);
		return Math.hypot(x - screen[0], y - screen[1]) <= near;
	};
	// The last drawn first, which is the one on top.
	const light = [...shape.pixels.lights].reverse().find(({ x, y }) => isNear([x, y]));
	if (light) {
		return { id: light.id, part: "place" };
	}
	const picked = shape.pixels.lights.find(({ id }) => id === pickedLightId);
	return picked?.kind === "lamp" && isNear(reachHandleOf(picked))
		? { id: picked.id, part: "reach" }
		: null;
};

/** Changes one light; a run of the same `coalesce` is one step of undo. */
export const changeLight = (
	shape: TPixelShape,
	id: string,
	changes: Partial<TPixelLight>,
	coalesce?: string,
) =>
	changePixels(
		shape.id,
		({ lights }) => {
			const light = lights.find((one) => one.id === id);
			if (light) {
				Object.assign(light, changes);
			}
		},
		coalesce && `light:${id}:${coalesce}`,
	);

/** A light more, picked: a lamp like the last one where it's put, or in the middle. */
export const addLight = (shape: TPixelShape, at?: TVec, coalesce?: string) => {
	const { width, height, lights } = shape.pixels;
	if (lights.length >= MOST_LIGHTS) {
		notify("No more lights", `A picture has at most ${MOST_LIGHTS}.`);
		return null;
	}
	const last = lights.filter(({ kind }) => kind === "lamp").at(-1);
	const light = PixelLightSchema.parse({
		kind: "lamp",
		reach: Math.max(Math.round(Math.max(width, height) / 4), 4),
		...last,
		id: newId(),
		isHidden: false,
		x: at?.[0] ?? Math.round(width / 2),
		y: at?.[1] ?? Math.round(height / 2),
	});
	changePixels(
		shape.id,
		(pixels) => {
			pixels.lights.push(light);
		},
		coalesce && `light:${light.id}:${coalesce}`,
	);
	pickLight(light.id);
	return light;
};

export const removeLight = (shape: TPixelShape, id: string) => {
	changePixels(shape.id, (pixels) => {
		pixels.lights = pixels.lights.filter((light) => light.id !== id);
	});
	if (pixelOptions().pickedLightId === id) {
		pickLight(null);
	}
};

/** The light the keys work on: the picked one, while the lights are in hand. */
const lightInHand = () => {
	const state = editor();
	const options = pixelOptions();
	const shape = isPixelToolInHand(state, options, LIGHTS_ID) ? pictureInHand(state) : null;
	const light = shape?.pixels.lights.find(({ id }) => id === options.pickedLightId);
	return shape && light ? { shape, light } : null;
};

export const removePickedLight = () => {
	const inHand = lightInHand();
	if (inHand) {
		removeLight(inHand.shape, inHand.light.id);
	}
	return inHand !== null;
};

export const nudgeLight = (dx: number, dy: number) => {
	const inHand = lightInHand();
	if (inHand) {
		const { x, y, id } = inHand.light;
		changeLight(inHand.shape, id, { x: x + dx, y: y + dy }, "nudge");
	}
	return inHand !== null;
};

let dragCount = 0;
let dragged: { grip: TGrip; from: TPixelLight; isNew: boolean; run: string } | null = null;

/** Takes a light or its reach; where there's none, puts a lamp there and takes that. */
export const beginLight = (at: TVec, screen: TVec) => {
	const shape = pictureInHand(editor());
	if (!shape) {
		notify("Nothing to light yet", "Draw something first, then put lights in the picture.");
		return;
	}
	if (shape.isLocked || shape.isHidden) {
		notify(
			shape.isLocked ? "The picture is locked" : "The picture is hidden",
			"Change that in the layers list to light it.",
		);
		return;
	}
	dragCount += 1;
	const run = `drag ${dragCount}`;
	const grip = gripUnder(shape, screen);
	if (grip) {
		const from = shape.pixels.lights.find(({ id }) => id === grip.id);
		pickLight(grip.id);
		dragged = from ? { grip, from, isNew: false, run } : null;
		return;
	}
	const light = addLight(shape, placeUnder(shape, at), run);
	dragged = light && { grip: { id: light.id, part: "place" }, from: light, isNew: true, run };
};

export const goOnLight = (at: TVec) => {
	const shape = pictureInHand(editor());
	if (!shape || !dragged) {
		return;
	}
	const { grip, run } = dragged;
	const [x, y] = placeUnder(shape, at);
	const light = shape.pixels.lights.find(({ id }) => id === grip.id);
	if (!light) {
		return;
	}
	if (grip.part === "place") {
		if (light.x !== x || light.y !== y) {
			changeLight(shape, grip.id, { x, y }, run);
		}
		return;
	}
	const reach = Math.min(Math.max(Math.round(Math.hypot(x - light.x, y - light.y)), 1), 1024);
	if (light.reach !== reach) {
		changeLight(shape, grip.id, { reach }, run);
	}
};

export const endLight = () => {
	dragged = null;
};

/** Escape: a drag goes back to where it began, else the picked light is let go of. */
export const dropLight = () => {
	const shape = pictureInHand(editor());
	if (dragged && shape) {
		const { from, isNew, run } = dragged;
		if (isNew) {
			removeLight(shape, from.id);
		} else {
			changeLight(shape, from.id, { x: from.x, y: from.y, reach: from.reach }, run);
		}
		dragged = null;
		return true;
	}
	const had = pixelOptions().pickedLightId !== null;
	pickLight(null);
	return had;
};

/** Whether some of the picture is painted in colors the light leaves alone. */
export const hasFixedPaint = ({ layers }: TPixels) =>
	layers.some((layer) => isPaintLayer(layer) && layer.sheets.some(({ paint }) => hasFixed(paint)));

/** Has the light change everything that's painted, in every frame, and what's painted from now on. */
export const lightAllPaint = (shape: TPixelShape) => {
	changePixels(shape.id, ({ layers }) => {
		for (const layer of layers) {
			if (isPaintLayer(layer)) {
				for (const sheet of layer.sheets) {
					sheet.paint = litPaint(sheet.paint);
				}
			}
		}
	});
	pixelOptions().set({ isLit: true });
};
