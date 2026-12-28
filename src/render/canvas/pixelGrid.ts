import { localBoundsOf } from "#/doc/display/reach";
import { pixelOptions } from "#/editor/pixels/options";
import { newPicture, pictureInHand } from "#/editor/pixels/pictures";
import { usePixelPointer } from "#/editor/pixels/pointer";
import { placeOf } from "#/editor/pixels/stroke";
import type { IEditorState } from "#/editor/store/store";
import { withAlpha } from "#/lib/color";
import { chromeFont } from "#/lib/look";

import { canvasTokens } from "./tokens";

type TContext = CanvasRenderingContext2D;

/** Every so many pixels a line is stronger, and numbered. */
const STRONG_EVERY = 8;

/** The least a pixel, and the space between two strong lines, take on the screen to be drawn. */
const LEAST_PIXEL = 7;
const LEAST_BLOCK = 40;

/** How thick the bands of numbers along the top and the left are, and the room a number wants. */
const BAND = 16;
const NUMBER_ROOM = 34;

/** The lines between a side's pixels that are in the window, every so many of them. */
const linesAlong = (from: number, size: number, count: number, room: number, every: number) => {
	const first = Math.max(Math.ceil(-from / size / every), 0) * every;
	const last = Math.min(Math.floor((room - from) / size), count);
	const lines: number[] = [];

	for (let i = first; i <= last; i += every) {
		lines.push(i);
	}

	return lines;
};

/**
 * The pixels of the picture that's drawn on, once they're large enough to be told apart: a line
 * between each, a stronger one every eight, and numbers along the top and the left with the
 * pointer's own marked. A picture that's turned or slanted has none.
 */
export const drawPixelGrid = (ctx: TContext, state: IEditorState) => {
	if (!state.isInPixels || state.tool !== "pixels" || !pixelOptions().showsGrid) {
		return;
	}

	const shape = pictureInHand(state) ?? newPicture(state.doc);
	const [a, b, c, d, e, f] = placeOf(shape);

	if (Math.abs(b) > 1e-6 || Math.abs(c) > 1e-6 || a <= 0 || d <= 0) {
		return;
	}

	const { view, viewportSize } = state;
	const { minX, minY, maxX, maxY } = localBoundsOf(shape);
	const { width, height } = shape.pixels;
	const across = ((maxX - minX) / width) * a * view.zoom;
	const down = ((maxY - minY) / height) * d * view.zoom;
	const size = Math.min(across, down);

	if (size * STRONG_EVERY < LEAST_BLOCK) {
		return;
	}

	const left = (minX * a + e) * view.zoom + view.x;
	const top = (minY * d + f) * view.zoom + view.y;
	const right = left + width * across;
	const bottom = top + height * down;
	const tokens = canvasTokens();
	const draw = (every: number, color: string) => {
		ctx.beginPath();

		for (const i of linesAlong(left, across, width, viewportSize.width, every)) {
			const x = Math.round(left + i * across) + 0.5;
			ctx.moveTo(x, Math.max(top, 0));
			ctx.lineTo(x, Math.min(bottom, viewportSize.height));
		}

		for (const i of linesAlong(top, down, height, viewportSize.height, every)) {
			const y = Math.round(top + i * down) + 0.5;
			ctx.moveTo(Math.max(left, 0), y);
			ctx.lineTo(Math.min(right, viewportSize.width), y);
		}

		ctx.strokeStyle = color;
		ctx.stroke();
	};
	ctx.save();
	ctx.lineWidth = 1;

	// A gray between the two, so it shows on dark and light pixels alike.
	if (size >= LEAST_PIXEL) {
		draw(1, withAlpha(tokens.muted, 0.28));
	}

	draw(STRONG_EVERY, withAlpha(tokens.muted, 0.6));

	let every = STRONG_EVERY;

	while (every * size < NUMBER_ROOM) {
		every *= 2;
	}

	// Along the picture's edges, or the window's once those are out of it.
	const bandX = Math.max(left - BAND, 0);
	const bandY = Math.max(top - BAND, 0);
	const { spot } = usePixelPointer.getState();
	ctx.font = chromeFont(10);
	ctx.textBaseline = "middle";
	ctx.textAlign = "center";

	if (right > 0 && left < viewportSize.width && bandY < viewportSize.height) {
		ctx.fillStyle = tokens.surface;
		ctx.fillRect(
			Math.max(left, 0),
			bandY,
			Math.min(right, viewportSize.width) - Math.max(left, 0),
			BAND,
		);
		ctx.fillStyle = tokens.muted;

		for (const i of linesAlong(left, across, width - 1, viewportSize.width, every)) {
			ctx.fillText(String(i), left + (i + 0.5) * across, bandY + BAND / 2 + 0.5);
		}
	}

	if (bottom > 0 && top < viewportSize.height && bandX < viewportSize.width) {
		ctx.fillStyle = tokens.surface;
		ctx.fillRect(
			bandX,
			Math.max(top, 0),
			BAND,
			Math.min(bottom, viewportSize.height) - Math.max(top, 0),
		);
		ctx.fillStyle = tokens.muted;

		for (const i of linesAlong(top, down, height - 1, viewportSize.height, every)) {
			drawUpright(ctx, String(i), bandX + BAND / 2, top + (i + 0.5) * down);
		}
	}

	if (spot) {
		const [x, y] = [left + (spot[0] + 0.5) * across, top + (spot[1] + 0.5) * down];
		const room = Math.max(across, 24);
		ctx.fillStyle = tokens.accent;
		ctx.fillRect(x - room / 2, bandY, room, BAND);
		const tall = Math.max(down, 24);
		ctx.fillRect(bandX, y - tall / 2, BAND, tall);
		ctx.fillStyle = tokens.text;
		ctx.fillText(String(spot[0]), x, bandY + BAND / 2 + 0.5);
		drawUpright(ctx, String(spot[1]), bandX + BAND / 2, y);
	}

	ctx.restore();
};

/** A number reading upwards, as a ruler's down the left does. */
const drawUpright = (ctx: TContext, text: string, x: number, y: number) => {
	ctx.save();
	ctx.translate(x, y);
	ctx.rotate(-Math.PI / 2);
	ctx.fillText(text, 0, 0.5);
	ctx.restore();
};
