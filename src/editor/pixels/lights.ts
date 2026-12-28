import { localBoundsOf } from "#/doc/display/reach";
import { newId } from "#/doc/ids";
import { blocksInFrame } from "#/doc/pixels/blockFrames";
import { lightOf } from "#/doc/pixels/blockLight";
import type { TBlockKit } from "#/doc/pixels/blockLoader";
import { blockAt } from "#/doc/pixels/layers/blocks";
import { hasFixed, type IPixelBox, litPaint } from "#/doc/pixels/paint";
import {
	isBlockLayer,
	isPaintLayer,
	PixelLightSchema,
	type TPixelLight,
	type TPixels,
	type TPlacedBlock,
} from "#/doc/pixels/schema";
import { applyMatrix, invert, type TVec } from "#/lib/math";

import { notify } from "../asking/toasts";
import { reachScale } from "../canvas/pointer";
import { requestRedraw } from "../canvas/toolOverlay";
import { editor } from "../store/store";

import { changeOneBlock } from "./blocks";
import { around, commitPixels, hideLive, showLive } from "./live";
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

/** A lamp like the last one, where it's put; null when there's no room for more. */
const newLamp = ({ pixels: { width, height, lights } }: TPixelShape, [x, y]: TVec) => {
	if (lights.length >= MOST_LIGHTS) {
		notify("No more lights", `A picture has at most ${MOST_LIGHTS}.`);

		return null;
	}

	return PixelLightSchema.parse({
		kind: "lamp",
		reach: Math.max(Math.round(Math.max(width, height) / 4), 4),
		...lights.filter(({ kind }) => kind === "lamp").at(-1),
		id: newId(),
		isHidden: false,
		x,
		y,
	});
};

/** A light more in the middle, picked. */
export const addLight = (shape: TPixelShape) => {
	const { width, height } = shape.pixels;
	const light = newLamp(shape, [Math.round(width / 2), Math.round(height / 2)]);

	if (light) {
		changePixels(shape.id, ({ lights }) => {
			lights.push(light);
		});
		pickLight(light.id);
	}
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

interface ILightDrag {
	shape: TPixelShape;
	part: TGrip["part"];
	/** As the document has it; null for one that's being put there. */
	from: TPixelLight | null;
	light: TPixelLight;
}

let dragged: ILightDrag | null = null;

const withLight = (pixels: TPixels, light: TPixelLight): TPixels => ({
	...pixels,
	lights: pixels.lights.some(({ id }) => id === light.id)
		? pixels.lights.map((one) => (one.id === light.id ? light : one))
		: [...pixels.lights, light],
});

/** How much of a picture a light changes: what a lamp reaches, and all of it for the sun. */
const boxOfLight = ({ kind, x, y, reach }: TPixelLight, { width, height }: TPixels): IPixelBox =>
	kind === "lamp"
		? {
				left: Math.floor(x - reach),
				top: Math.floor(y - reach),
				right: Math.ceil(x + reach) + 1,
				bottom: Math.ceil(y + reach) + 1,
			}
		: { left: 0, top: 0, right: width, bottom: height };

const showLight = ({ shape, from, light }: ILightDrag) => {
	const { pixels } = shape;
	showLive(
		{ shape, isNew: false },
		withLight(pixels, light),
		around(from && boxOfLight(from, pixels), boxOfLight(light, pixels)),
	);
};

/** A picture's lights as they show: the one that's dragged where it is now. */
export const lightsShown = ({ pixels }: TPixelShape) =>
	dragged ? withLight(pixels, dragged.light).lights : pixels.lights;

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

	const grip = gripUnder(shape, screen);
	const from = shape.pixels.lights.find(({ id }) => id === grip?.id) ?? null;
	const light = from ?? newLamp(shape, placeUnder(shape, at));

	if (!light) {
		return;
	}

	dragged = { shape, part: grip?.part ?? "place", from, light };
	pickLight(light.id);

	if (!from) {
		showLight(dragged);
	}
};

export const goOnLight = (at: TVec) => {
	if (!dragged) {
		return;
	}

	const { shape, part, light } = dragged;
	const [x, y] = placeUnder(shape, at);
	const reach = Math.min(Math.max(Math.round(Math.hypot(x - light.x, y - light.y)), 1), 1024);
	const next = part === "place" ? { ...light, x, y } : { ...light, reach };

	if (next.x !== light.x || next.y !== light.y || next.reach !== light.reach) {
		dragged.light = next;
		showLight(dragged);
	}
};

/** Lets go of it where it is, as one step of undo. */
export const endLight = () => {
	const now = dragged;
	dragged = null;

	if (now && now.light !== now.from) {
		const { shape, light } = now;
		commitPixels({ shape, isNew: false }, withLight(shape.pixels, light), { isAsShown: true });
	}
};

/** Ends a drag without a trace; false when there's none. */
export const dropLight = () => {
	if (!dragged) {
		return false;
	}

	pickLight(dragged.from?.id ?? null);
	dragged = null;
	hideLive();

	return true;
};

/** Lets go of the picked light; false when there's none. */
export const unpickLight = () => {
	const had = pixelOptions().pickedLightId !== null;
	pickLight(null);

	return had;
};

/** A block that lights what's round it, in the frame that shows. */
export interface IShiningBlock {
	layerId: string;
	placed: TPlacedBlock;
	isOn: boolean;
	/** From where in the picture, and how far. */
	lamps: { x: number; y: number; reach: number }[];
}

/** Every block that lights something or could, those furthest in front first. */
export const shiningBlocks = (
	{ layers, frames }: TPixels,
	frameId: string,
	kit: TBlockKit | null,
): IShiningBlock[] =>
	[...layers].reverse().flatMap((layer) =>
		layer.isHidden || !isBlockLayer(layer)
			? []
			: [...blocksInFrame(layer.blocks, frames, frameId)].reverse().flatMap((placed) => {
					const recipe = kit?.blockOf(placed.block);
					const found = recipe && blockAt(placed);

					if (!kit || !recipe || !found) {
						return [];
					}

					const { image, left, top } = found;
					const lamps = image.lamps.map((lamp) => ({
						x: left + lamp.x,
						y: top + lamp.y,
						reach: lamp.reach * lightOf(placed).reach,
					}));

					return lamps.length > 0 || kit.lightSwitchOf(recipe, placed.version)
						? [{ layerId: layer.id, placed, isOn: kit.isLightOn(recipe, placed), lamps }]
						: [];
				}),
	);

/** Turns a block's light on or off, as its own settings would. */
export const turnBlockLight = (
	shape: TPixelShape,
	blockId: string,
	kit: TBlockKit,
	isOn: boolean,
) =>
	changeOneBlock(shape, blockId, (placed) => {
		const recipe = kit.blockOf(placed.block);

		return recipe ? kit.lightTurned(recipe, placed, isOn) : {};
	});

/** Shows lights of the list on the canvas, or no more. */
export const pointAtLights = (pointedLights: IShiningBlock["lamps"]) => {
	pixelOptions().set({ pointedLights });
	requestRedraw();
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
