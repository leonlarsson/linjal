import { buildDisplayList } from "#/doc/display/buildDisplayList";
import type { IDrawItem } from "#/doc/display/drawList";
import type { TPath, TSegment } from "#/doc/geometry/path";
import type { TResolvedPaint } from "#/doc/look/paint/resolvedPaint";
import {
	patternScaleOf,
	patternSettingsOf,
	patternSizeFor,
} from "#/editor/gradients/patternOfGradient";
import { docOfPicture, pictureAcross } from "#/editor/patterns/patternLink";
import { lightnessOf } from "#/lib/color";
import { applyMatrix, clamp, type TVec } from "#/lib/math";
import type { ISize } from "#/lib/size";
import type { TVec3 } from "#/lib/vector3";

import { bitmapFrom, spareCanvas, type TContext } from "../canvas/context";
import { clipTo, trace } from "../canvas/tracePaths";

/** A shape that covers this much of the picture each way is what the others lie on, not one of them. */
const GROUND = 0.9;
/** A line at least this wide is a cell of its own, in the pattern's own px. */
const WIDE_LINE = 9;

/** The parts of a path that lie apart, each with the holes in it. */
const partsOf = (path: TPath): { path: TPath; places: TVec[] }[] => {
	const parts: { path: TPath; places: TVec[]; box: [number, number, number, number] }[] = [];

	for (const piece of path) {
		if (piece[0] === "D") {
			const [, outline, size, spots, height] = piece;

			for (let i = 0; i < spots.length; i += 2) {
				const [x, y] = [spots[i], spots[i + 1]];
				const one: TSegment = ["D", outline, size, Float64Array.of(x, y), height];
				parts.push({ path: [one], places: [[x, y]], box: [x, y, x, y] });
			}
		} else if (piece[0] === "M") {
			parts.push({ path: [piece], places: [[piece[1], piece[2]]], box: [0, 0, 0, 0] });
		} else {
			const last = parts.at(-1);
			last?.path.push(piece);

			if (piece[0] === "L" || piece[0] === "C") {
				last?.places.push(piece.slice(-2) as TVec);
			}
		}
	}

	const whole: typeof parts = [];

	for (const part of parts) {
		const [xs, ys] = [part.places.map(([x]) => x), part.places.map(([, y]) => y)];
		part.box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
		const [left, top, right, bottom] = part.box;
		const round = whole.at(-1);

		if (
			round &&
			part.path[0][0] !== "D" &&
			left > round.box[0] &&
			top > round.box[1] &&
			right < round.box[2] &&
			bottom < round.box[3]
		) {
			round.path.push(...part.path);
		} else {
			whole.push(part);
		}
	}

	return whole;
};

const lightOf = (paint: TResolvedPaint) => {
	if (paint.kind === "solid") {
		return lightnessOf(paint.color);
	}

	const stops = "stops" in paint ? paint.stops : [];

	return stops.reduce((sum, { color }) => sum + lightnessOf(color) / stops.length, 0) || 0.5;
};

const byteOf = (share: number) => Math.round(clamp(share, 0, 1) * 255);

/** A color as the one number a canvas's pixels are read as. */
const numberOf = (red: number, green: number, blue: number) =>
	((255 << 24) | (blue << 16) | (green << 8) | red) >>> 0;

const farFrom = (one: number, other: number) =>
	Math.abs((one & 255) - (other & 255)) +
	Math.abs(((one >> 8) & 255) - ((other >> 8) & 255)) +
	Math.abs(((one >> 16) & 255) - ((other >> 16) & 255));

/**
 * Gives every pixel on a softened edge to one of the cells beside it.
 * Halfway between two cells' middles is the middle of neither.
 */
const sharpen = (context: TContext, { width, height }: ISize, known: Set<number>) => {
	const image = context.getImageData(0, 0, width, height);
	const pixels = new Uint32Array(image.data.buffer);
	let before = 0;

	for (let at = 0; at < pixels.length; at++) {
		const pixel = pixels[at];

		if (pixel !== before && !known.has(pixel)) {
			let nearest = before;
			let least = Number.POSITIVE_INFINITY;

			for (const beside of [at - 1, at - width, at + 1, at + width]) {
				const other = pixels[beside];

				if (known.has(other) && farFrom(pixel, other) < least) {
					nearest = other;
					least = farFrom(pixel, other);
				}
			}

			pixels[at] = nearest;
		}

		before = pixels[at];
	}

	context.putImageData(image, 0, 0);
};

export interface IPatternMapWork {
	kind: "patternMap";
	/** The pattern as a gradient holds it. */
	pattern: string;
	/** How large its parts are, 0 to 1, as the effect is set. */
	size: number;
	/** The gradient's own size, and how large the map of it is, in pixels. */
	picture: ISize;
	map: ISize;
}

/** One place on the map as a color: where a cell's middle is, and how light the cell. */
interface ICell {
	path: TPath;
	/** Drawn as a line this wide, where the cell is one. */
	width: number;
	hasSeam: boolean;
	middle: TVec;
	light: number;
}

const middleOf = (places: TVec[]): TVec => {
	const [x, y] = [0, 1].map((side) => places.reduce((sum, place) => sum + place[side], 0));

	return [x / places.length, y / places.length];
};

/**
 * A pattern as a map for the finishing shader: its cells, and under them as large again its lines.
 * A cell says where its middle is in red and green, and how light it is in blue, which is 0 where there's none.
 * A line says how much of it there is in red, and how light it is in green.
 */
export const drawPatternMap = ({
	pattern,
	size: asked,
	picture,
	map,
}: Omit<IPatternMapWork, "kind">) => {
	const { width, height } = map;
	const canvas = spareCanvas();
	canvas.width = width;
	canvas.height = height * 2;
	const context = canvas.getContext("2d", { willReadFrequently: true });
	const size = patternSizeFor(picture, patternScaleOf(asked));
	const settings = patternSettingsOf(pattern, size);

	if (!context || !settings) {
		throw new Error("no such pattern");
	}

	const { groups } = buildDisplayList(
		docOfPicture(pictureAcross({ ...settings, finishes: [], margin: 0 }, size)),
		0,
	);
	const isGround = (places: TVec[]) => {
		const [xs, ys] = [places.map(([x]) => x), places.map(([, y]) => y)];

		return (
			Math.max(...xs) - Math.min(...xs) > size.width * GROUND &&
			Math.max(...ys) - Math.min(...ys) > size.height * GROUND
		);
	};
	const cellsIn = ({ path, matrix, fill, stroke }: IDrawItem): ICell[] => {
		const isWide = !!stroke && stroke.width >= WIDE_LINE && path[0]?.[0] !== "R";
		const paint = fill?.paint ?? (isWide ? stroke.paint : null);

		return !paint
			? []
			: partsOf(path).map(({ path: part, places }) => {
					const at = places.map((place) => applyMatrix(matrix, place));

					return {
						path: part,
						width: fill ? 0 : (stroke?.width ?? 0),
						hasSeam: !!fill?.hasSeam,
						middle: middleOf(at),
						// What the others lie on is no cell: the gradient goes on there as it is.
						light: fill && isGround(at) ? -1 : lightOf(paint),
					};
				});
	};
	const drawn = (top: number, draw: (item: IDrawItem, cells: ICell[]) => void) => {
		context.save();
		context.beginPath();
		context.rect(0, top, width, height);
		context.clip();
		context.fillStyle = "#000";
		context.fillRect(0, top, width, height);
		cellsOf.forEach(({ clips, items }) => {
			context.save();
			context.setTransform(width / size.width, 0, 0, height / size.height, 0, top);

			for (const clip of clips) {
				clipTo(context, clip);
			}

			for (const { item, cells } of items) {
				context.save();
				context.transform(...item.matrix);
				draw(item, cells);
				context.restore();
			}

			context.restore();
		});
		context.restore();
	};
	const cellsOf = groups.map(({ items, clips = [] }) => ({
		clips,
		items: items.map((item) => ({ item, cells: cellsIn(item) })),
	}));
	const lights = cellsOf.flatMap(({ items }) =>
		items.flatMap(({ cells }) => cells.flatMap(({ light }) => (light < 0 ? [] : light))),
	);
	const usual = lights.reduce((sum, light) => sum + light, 0) / Math.max(lights.length, 1);

	const known = new Set([numberOf(0, 0, 0)]);

	drawn(0, (_, cells) => {
		for (const cell of cells) {
			const [x, y] = [cell.middle[0] / size.width, cell.middle[1] / size.height];
			// By how much it's lighter than the rest, so a dark pattern leaves the gradient as light as it was.
			const light = clamp(0.75 + (cell.light - usual) * 0.75, 0.3, 1);
			const parts: TVec3 = cell.light < 0 ? [0, 0, 0] : [byteOf(x), byteOf(y), byteOf(light)];
			const color = `rgb(${parts.join(" ")})`;
			known.add(numberOf(...parts));
			context.fillStyle = color;
			context.strokeStyle = color;
			context.beginPath();
			trace(context, cell.path);

			if (cell.width === 0) {
				context.fill("evenodd");
			}

			if (cell.width > 0 || cell.hasSeam) {
				context.lineWidth = cell.width || (0.8 * size.width) / width;
				context.stroke();
			}
		}
	});
	sharpen(context, map, known);
	drawn(height, ({ path, fill, stroke }, cells) => {
		if (stroke && (fill || cells.length === 0)) {
			context.strokeStyle = `rgb(255 ${byteOf(lightOf(stroke.paint))} 0)`;
			context.lineWidth = stroke.width;
			context.lineCap = stroke.cap;
			context.lineJoin = stroke.join;
			context.setLineDash(stroke.dash ?? []);
			context.beginPath();
			trace(context, path);
			context.stroke();
		}
	});

	return canvas;
};

export const makePatternMap = (work: IPatternMapWork): Promise<ImageBitmap> =>
	bitmapFrom(drawPatternMap(work));
