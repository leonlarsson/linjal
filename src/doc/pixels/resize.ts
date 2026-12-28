import { type TShape } from "../schema/shape";

import { NOTHING, pictureOf } from "./draw";
import { withLayers } from "./layers";
import { MOST_PIXELS_ACROSS, type TPixels } from "./schema";

/**
 * Giving a picture another size: more or less room round what's drawn, or the same drawing in more or
 * fewer pixels. Every frame, block and light comes along, and no pixel is ever a mix of two.
 */

/** The room a picture is given: its size, and where its old top left corner goes in it. */
export interface IPixelRoom {
	width: number;
	height: number;
	left: number;
	top: number;
}

const wholeSide = (side: number) => Math.min(Math.max(Math.round(side), 1), MOST_PIXELS_ACROSS);

/** Where in the old picture each column (or row) of the new one is taken from. */
const shiftedPlaces = (count: number, by: number, had: number) =>
	Array.from({ length: count }, (_, i) => (i - by >= 0 && i - by < had ? i - by : -1));

const scaledPlaces = (count: number, had: number) =>
	Array.from({ length: count }, (_, i) => Math.min(Math.floor(((i + 0.5) * had) / count), had - 1));

/** The same pixels with other room round them: what's outside it is cut off. */
export const withRoom = (pixels: TPixels, room: IPixelRoom, onlyFrameId?: string): TPixels => {
	const [width, height] = [wholeSide(room.width), wholeSide(room.height)];
	const { left, top } = room;
	const from = {
		across: shiftedPlaces(width, left, pixels.width),
		down: shiftedPlaces(height, top, pixels.height),
		onlyFrameId,
	};
	const made = withLayers(pixels, (kind, layer) => kind.withPlacesFrom?.(pixels, layer, from));

	return {
		...withLayers(made, (kind, layer) => kind.moved?.(layer, left, top)),
		width,
		height,
		lights: pixels.lights.map((light) => ({ ...light, x: light.x + left, y: light.y + top })),
	};
};

/** The same drawing in more or fewer pixels: each is the one it lies on, and blocks are drawn afresh. */
export const withScale = (
	pixels: TPixels,
	size: { width: number; height: number },
	onlyFrameId?: string,
): TPixels => {
	const [width, height] = [wholeSide(size.width), wholeSide(size.height)];
	const [byX, byY] = [width / pixels.width, height / pixels.height];
	const from = {
		across: scaledPlaces(width, pixels.width),
		down: scaledPlaces(height, pixels.height),
		onlyFrameId,
	};
	const made = withLayers(pixels, (kind, layer) => kind.withPlacesFrom?.(pixels, layer, from));

	return {
		...withLayers(made, (kind, layer) => kind.scaled?.(layer, byX, byY)),
		width,
		height,
		lights: pixels.lights.map((light) => ({
			...light,
			x: light.x * byX,
			y: light.y * byY,
			reach: Math.min(Math.max(light.reach * Math.min(byX, byY), 1), 1024),
		})),
	};
};

/** The least room that holds everything drawn, in every frame; null for an empty picture. */
export const roomOfDrawing = (pixels: TPixels): IPixelRoom | null => {
	const { width, height } = pixels;
	let [left, top, right, bottom] = [width, height, 0, 0];

	for (const { id } of pixels.frames) {
		const { at } = pictureOf(pixels, id);

		for (let i = 0; i < at.length; i++) {
			if (at[i] !== NOTHING) {
				const [x, y] = [i % width, Math.floor(i / width)];
				left = Math.min(left, x);
				right = Math.max(right, x + 1);
				top = Math.min(top, y);
				bottom = Math.max(bottom, y + 1);
			}
		}
	}

	return right > left
		? { width: right - left, height: bottom - top, left: 0 - left, top: 0 - top }
		: null;
};

const boxOf = ({ points }: Pick<TShape, "points">) => {
	const [xs, ys] = [points.map(({ x }) => x), points.map(({ y }) => y)];
	const [minX, minY] = [Math.min(...xs), Math.min(...ys)];

	return { minX, minY, width: Math.max(...xs) - minX, height: Math.max(...ys) - minY };
};

/** The shape across another box, its outline stretched to it. */
const across = <T extends TShape>(shape: T, to: ReturnType<typeof boxOf>): T => {
	const from = boxOf(shape);
	const [byX, byY] = [to.width / (from.width || 1), to.height / (from.height || 1)];

	return {
		...shape,
		points: shape.points.map((point) => ({
			...point,
			x: to.minX + (point.x - from.minX) * byX,
			y: to.minY + (point.y - from.minY) * byY,
		})),
	};
};

/** A picture's shape with other room round its pixels, each of them staying where it is on the page. */
export const shapeWithRoom = <T extends TShape & { pixels: TPixels }>(
	shape: T,
	room: IPixelRoom,
	onlyFrameId?: string,
): T => {
	const pixels = withRoom(shape.pixels, room, onlyFrameId);
	const box = boxOf(shape);
	const [sizeX, sizeY] = [box.width / shape.pixels.width, box.height / shape.pixels.height];

	return {
		...across(shape, {
			minX: box.minX - room.left * sizeX + 0,
			minY: box.minY - room.top * sizeY + 0,
			width: pixels.width * sizeX,
			height: pixels.height * sizeY,
		}),
		pixels,
	};
};

/**
 * A picture's shape with its drawing in more or fewer pixels, about as large on the page as it was:
 * where its pixels were whole px, they still are, so it stays sharp there.
 */
export const shapeWithScale = <T extends TShape & { pixels: TPixels }>(
	shape: T,
	size: { width: number; height: number },
	onlyFrameId?: string,
): T => {
	const pixels = withScale(shape.pixels, size, onlyFrameId);
	const box = boxOf(shape);
	const was = box.width / shape.pixels.width;
	const next = box.width / pixels.width;
	const isWhole = Math.abs(was - Math.round(was)) < 1e-6 && was >= 1;
	const pixelSize = isWhole ? Math.max(Math.round(next), 1) : next;

	return {
		...across(shape, {
			minX: box.minX,
			minY: box.minY,
			width: pixels.width * pixelSize,
			height: pixels.height * pixelSize,
		}),
		pixels,
	};
};

/** Whether a picture is laid over the whole artboard, which then takes the size it's given. */
export const fillsArtboard = (
	shape: TShape & { pixels: TPixels },
	page: { width: number; height: number },
) => {
	const { x, y, rotation, scaleX, scaleY } = shape.transform;
	const box = boxOf(shape);
	const [sizeX, sizeY] = [box.width / shape.pixels.width, box.height / shape.pixels.height];

	return (
		x === 0 &&
		y === 0 &&
		rotation === 0 &&
		scaleX === 1 &&
		scaleY === 1 &&
		Math.abs(box.minX) < 1e-6 &&
		Math.abs(box.minY) < 1e-6 &&
		// The last pixel may reach past its edge.
		box.width - page.width > -1e-6 &&
		box.width - page.width < sizeX &&
		box.height - page.height > -1e-6 &&
		box.height - page.height < sizeY
	);
};

export { boxOf as boxOfPicture };
