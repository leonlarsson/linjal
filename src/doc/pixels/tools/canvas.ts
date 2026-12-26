import { colorOfPlace, type IDrawnPixels, NOTHING, warmFrom } from "../drawn";
import { clamp, seededRandom } from "../field";
import { type ILettersInHand } from "../letters";
import { type IStampInHand } from "../ownBrush";
import { FACING_PARTS, type IPaint, type IPixelBox, SHADE_PARTS } from "../paint";
import { SHADES } from "../ramps";
import { type IMask, isInMask } from "../selection";
import { textureOf } from "../textureList";
import { texelAt } from "../textures";

import type { TToolSets } from "./ownSettings";

/** What a brush touches the picture with. */
export interface IBrushTip {
	size: number;
	shape: "round" | "square";
	/** How far out it's solid, from 0 to 1: past that it thins out in dots, never in new colors. */
	hardness: number;
}

/** What a tool draws with, and how. Every tool that fills or strokes takes a texture as well as a color. */
export interface IToolOptions {
	/** The color's id: a material's, or one of one's own. */
	of: string;
	shade: number;
	/** A texture's id, or null for the plain color. */
	texture: string | null;
	size: number;
	tipShape: IBrushTip["shape"];
	hardness: number;
	/** Whether a plain color takes the light, or stays the very one that was picked. */
	isLit: boolean;
	mirror: "none" | "sideways" | "both";
	/** What goes off one side comes in at the other, for a tile that repeats. */
	wraps: boolean;
	isFilled: boolean;
	letters: ILettersInHand;
	stamp: IStampInHand;
	/** The tool's own settings, as far as they're changed (`ownSettings.ts`). */
	sets: TToolSets;
	seed: number;
}

/** Off the picture, where nothing can be painted, and inside it with nothing there. */
export const OUTSIDE = -2;
const EMPTY = -1;

/** What a tool draws on: paint that keeps how it takes the light. */
export interface ICanvas {
	options: IToolOptions;
	width: number;
	height: number;
	random: () => number;
	/** The color or texture in hand, at a place. */
	ink: (x: number, y: number) => void;
	/** A pixel that takes the light, unless it's fixed. */
	put: (
		x: number,
		y: number,
		of: string,
		shade: number,
		nx?: number,
		ny?: number,
		isFixed?: boolean,
	) => void;
	/** So many shades up or down, once a stroke, of what's painted or only seen there. */
	shift: (x: number, y: number, by: number) => void;
	clear: (x: number, y: number) => void;
	/** What's there as it looked when the stroke began: a color's place times `SHADES` plus a shade; below zero is nothing. */
	at: (x: number, y: number) => number;
	/** The color `at` tells of. */
	colorAt: (value: number) => string;
	isThing: (x: number, y: number) => boolean;
	/** Whether this stroke comes here for the first time. */
	isFirst: (x: number, y: number) => boolean;
	/** The box round everything it has changed since that was last asked for; null for nothing. */
	takeChanged: () => IPixelBox | null;
	/** Counts a box as changed too: what was put back to how it was. */
	touch: (box: IPixelBox | null) => void;
	/** What a pixel holds now, to put back later. */
	hold: (x: number, y: number) => () => void;
}

/** A canvas over a layer's paint, which it writes into. `before` is what the tool sees. */
export const newCanvas = (
	paint: IPaint,
	before: IDrawnPixels,
	colorIds: readonly string[],
	given: IToolOptions,
	/** Only what's in it changes. */
	mask: IMask | null = null,
): ICanvas => {
	// Its own: a pen changes the size as it goes.
	const options = { ...given };
	const { width, height } = paint;
	const seen = new Uint8Array(width * height);
	// Where the ink in hand is already: a wide brush comes to most of its pixels at every dab. A place
	// has one ink the whole stroke, unless it's mirrored there.
	const inked = new Uint8Array(width * height);
	const remembersInk = options.mirror === "none" && !options.wraps;
	const texture = options.texture ? textureOf(options.texture) : undefined;
	const places = new Map(colorIds.map((id, i) => [id, i]));
	let changed: IPixelBox | null = null;
	const touch = (i: number) => {
		const x = i % width;
		const y = (i - x) / width;
		if (!changed) {
			changed = { left: x, top: y, right: x + 1, bottom: y + 1 };
			return;
		}
		changed.left = Math.min(changed.left, x);
		changed.top = Math.min(changed.top, y);
		changed.right = Math.max(changed.right, x + 1);
		changed.bottom = Math.max(changed.bottom, y + 1);
	};
	/** A place, and its likenesses across the middle. */
	const each = (x: number, y: number, visit: (i: number, flipX: number, flipY: number) => void) => {
		const X = Math.round(x);
		const Y = Math.round(y);
		const one = (a: number, b: number, fx: number, fy: number) => {
			const u = options.wraps ? ((a % width) + width) % width : a;
			const v = options.wraps ? ((b % height) + height) % height : b;
			if (u >= 0 && v >= 0 && u < width && v < height && (!mask || isInMask(mask, u, v))) {
				touch(v * width + u);
				visit(v * width + u, fx, fy);
			}
		};
		one(X, Y, 1, 1);
		if (options.mirror !== "none") {
			one(width - 1 - X, Y, -1, 1);
		}
		if (options.mirror === "both") {
			one(X, height - 1 - Y, 1, -1);
			one(width - 1 - X, height - 1 - Y, -1, -1);
		}
	};
	const put: ICanvas["put"] = (x, y, of, shade, nx = 0, ny = 0, isFixed = false) => {
		const place = places.get(of) ?? 0;
		each(x, y, (i, fx, fy) => {
			inked[i] = 0;
			paint.of[i] = place;
			paint.shade[i] = clamp(Math.round(shade * SHADE_PARTS), -128, 127);
			paint.nx[i] = clamp(Math.round(nx * fx * FACING_PARTS), -127, 127);
			paint.ny[i] = clamp(Math.round(ny * fy * FACING_PARTS), -127, 127);
			paint.isFixed[i] = isFixed ? 1 : 0;
		});
	};
	return {
		options,
		width,
		height,
		random: seededRandom(options.seed),
		put,
		ink: (x, y) => {
			const X = Math.round(x);
			const Y = Math.round(y);
			const i = Y * width + X;
			const isInside = X >= 0 && Y >= 0 && X < width && Y < height;
			if (remembersInk && (!isInside || inked[i])) {
				return;
			}
			if (texture) {
				const texel = texelAt(texture, X + 512, Y + 512);
				put(X, Y, texel.of, 4 + texel.shade, texel.nx * 0.7, texel.ny * 0.7 - 0.1, texel.glows);
			} else {
				put(X, Y, options.of, options.shade, 0, 0, !options.isLit);
			}
			if (isInside) {
				inked[i] = 1;
			}
		},
		shift: (x, y, by) =>
			each(x, y, (i) => {
				if (seen[i]) {
					return;
				}
				const value = before.at[i] ?? NOTHING;
				if ((paint.of[i] ?? -1) < 0 && value !== NOTHING) {
					// Seen but not painted, as a block is: it's painted here first, just as it looks.
					const { color, shade } = colorOfPlace(value, colorIds.length);
					paint.of[i] = color;
					paint.shade[i] = shade * SHADE_PARTS;
					paint.nx[i] = 0;
					paint.ny[i] = 0;
					paint.isFixed[i] = 1;
				}
				if ((paint.of[i] ?? -1) >= 0) {
					seen[i] = 1;
					const [least, most] = paint.isFixed[i] ? [0, (SHADES - 1) * SHADE_PARTS] : [-128, 127];
					paint.shade[i] = clamp((paint.shade[i] ?? 0) + by * SHADE_PARTS, least, most);
				}
			}),
		clear: (x, y) =>
			each(x, y, (i) => {
				inked[i] = 0;
				paint.of[i] = -1;
			}),
		at: (x, y) => {
			if (x < 0 || y < 0 || x >= width || y >= height) {
				return OUTSIDE;
			}
			const value = before.at[y * width + x] ?? NOTHING;
			// A color in lamplight is that color to a tool.
			return value === NOTHING ? EMPTY : value % warmFrom(colorIds.length);
		},
		colorAt: (value) => colorIds[colorOfPlace(value, colorIds.length).color] ?? "",
		isThing: (x, y) =>
			x >= 0 &&
			y >= 0 &&
			x < width &&
			y < height &&
			(before.at[y * width + x] ?? NOTHING) !== NOTHING,
		isFirst: (x, y) => {
			const i = y * width + x;
			if (x < 0 || y < 0 || x >= width || y >= height || seen[i]) {
				return false;
			}
			seen[i] = 1;
			return true;
		},
		takeChanged: () => {
			const box = changed;
			changed = null;
			return box;
		},
		touch: (box) => {
			if (box) {
				touch(box.top * width + box.left);
				touch((box.bottom - 1) * width + box.right - 1);
			}
		},
		hold: (x, y) => {
			if (x < 0 || y < 0 || x >= width || y >= height) {
				return () => {};
			}
			const i = y * width + x;
			const { of, shade, nx, ny, isFixed } = paint;
			const was = [of[i], shade[i], nx[i], ny[i], isFixed[i]];
			return () => {
				touch(i);
				inked[i] = 0;
				[of[i], shade[i], nx[i], ny[i], isFixed[i]] = was;
			};
		},
	};
};
