import type { IDrawnPixels } from "../drawn";
import { clamp } from "../field";
import { keepLately } from "../keep";
import type { TLight } from "../light";
import {
	FACING_PARTS,
	type IPaint,
	type IPixelBox,
	looksIn,
	newPaint,
	packedPaint,
	SHADE_PARTS,
	unpackedPaint,
} from "../paint";
import { SHADES } from "../ramps";
import {
	colorIdsOf,
	PIXEL_LOOK_LENGTH,
	sheetAt,
	type TPaintBox,
	type TPaintLayer,
	type TPixels,
} from "../schema";

import type { ILayerKind } from "./kind";

const paints = keepLately<readonly TPaintBox[], { paint: IPaint; ids: readonly string[] }>(
	12_000_000,
);

/** Paint that's in hand already, for the boxes it was packed into: they needn't be unpacked. */
export const rememberPaint = (
	boxes: readonly TPaintBox[],
	paint: IPaint,
	ids: readonly string[],
) => {
	paints.set(boxes, { paint, ids }, paint.width * paint.height);
};

const isAlikeSoFar = (known: readonly string[], ids: readonly string[]) =>
	known === ids || (known.length <= ids.length && known.every((id, i) => id === ids[i]));

/** A layer's paint in a frame, unpacked. It's kept, so it's never changed in place. */
export const paintOf = (pixels: TPixels, layer: TPaintLayer, frameId = pixels.frames[0].id) => {
	const boxes = sheetAt(pixels, layer, frameId)?.paint ?? [];
	const ids = colorIdsOf(pixels);
	const known = paints.get(boxes);

	if (
		known &&
		known.paint.width === pixels.width &&
		known.paint.height === pixels.height &&
		isAlikeSoFar(known.ids, ids)
	) {
		return known.paint;
	}

	const paint = unpackedPaint(boxes, pixels.width, pixels.height, ids);
	rememberPaint(boxes, paint, ids);

	return paint;
};

/** Draws one paint over what's there, or only a box of it. */
const drawPaint = (
	into: IDrawnPixels,
	paint: IPaint,
	light: TLight,
	{ left, top, right, bottom }: IPixelBox,
) => {
	const { width } = paint;

	for (let y = top; y < bottom; y++) {
		for (let x = left; x < right; x++) {
			const i = y * width + x;
			const of = paint.of[i];

			if (of < 0) {
				continue;
			}

			const shade = paint.shade[i] / SHADE_PARTS;
			into.at[i] = paint.isFixed[i]
				? of * SHADES + clamp(Math.round(shade), 0, SHADES - 1)
				: light(x, y, of, shade, paint.nx[i] / FACING_PARTS, paint.ny[i] / FACING_PARTS);
		}
	}
};

export const CHANNELS = ["of", "shade", "nx", "ny", "isFixed"] as const;

/** A paint whose every pixel is one of another's; `from` says which, by column and by row, -1 for none. */
const paintFrom = (paint: IPaint, across: readonly number[], down: readonly number[]) => {
	const made = newPaint(across.length, down.length);

	for (let y = 0; y < down.length; y++) {
		for (let x = 0; x < across.length; x++) {
			if (across[x] >= 0 && down[y] >= 0) {
				const from = down[y] * paint.width + across[x];

				for (const channel of CHANNELS) {
					made[channel][y * made.width + x] = paint[channel][from];
				}
			}
		}
	}

	return made;
};

/** What of a kept paint would be dropped, in words; `whose` says what it's on. */
export const problemsInBoxes = (
	boxes: readonly TPaintBox[],
	{ width, height }: { width: number; height: number },
	ids: readonly string[],
	whose: string,
) => {
	const problems: string[] = [];

	for (const box of boxes) {
		const where = `the box at ${box.x}, ${box.y} of ${whose}`;
		const unknown = box.colors.find((id) => !ids.includes(id));

		if (unknown !== undefined) {
			problems.push(`${where} has the color "${unknown}", which is none here: it's gray.`);
		}

		if (box.looks.some((look) => look.length === 0 || look.length > PIXEL_LOOK_LENGTH)) {
			problems.push(`${where} has a look that isn't one to ${PIXEL_LOOK_LENGTH} numbers.`);
		}

		if (!looksIn(box).isWhole) {
			problems.push(
				`${where} is empty from where its "pixels" can't be read: too few of them, or a kind, a look or a distance there is none of.`,
			);
		}

		if (box.x < 0 || box.y < 0 || box.x + box.width > width || box.y + box.height > height) {
			problems.push(`${where} reaches past its edge, and is cut off there.`);
		}
	}

	return problems;
};

/** What of a painted layer would be dropped, in words. */
const problemsIn = (pixels: TPixels, layer: TPaintLayer) => {
	const ids = colorIdsOf({ ...pixels, layers: [] });
	const frames = new Set(pixels.frames.map(({ id }) => id));
	const whose = `its layer "${layer.id}"`;

	return layer.sheets.flatMap(({ frameId, paint }) => [
		...(frames.has(frameId) ? [] : [`${whose} has a sheet for "${frameId}", which is no frame.`]),
		...problemsInBoxes(paint, pixels, ids, whose),
	]);
};

/** A layer painted by hand: a drawing of its own in each frame that has one. */
export const PAINT_LAYER: ILayerKind<TPaintLayer> = {
	draw: (layer, { into, pixels, frameId, light, box, paint }) =>
		drawPaint(into, paint ?? paintOf(pixels, layer, frameId), light, box),
	paintInto: (layer, { paint, pixels, frameId }) => {
		const from = paintOf(pixels, layer, frameId);

		for (let i = 0; i < from.of.length; i++) {
			if (from.of[i] >= 0) {
				for (const channel of CHANNELS) {
					paint[channel][i] = from[channel][i];
				}
			}
		}
	},
	isEmpty: ({ sheets }) => !sheets.some(({ paint }) => paint.some(({ looks }) => looks.length > 0)),
	problemsIn,
	inFrame: { setting: "sheets", partOf: (pixels, layer, id) => sheetAt(pixels, layer, id)?.paint },
	// Each frame goes on showing what it showed: where the layer had none of its own there and what
	// came before it is another now, it's given one.
	withFrames: (pixels, layer, frames) => {
		const sheets: TPaintLayer["sheets"] = [];
		let shown: TPaintLayer["sheets"][number]["paint"] | null = null;

		for (const { id } of frames) {
			const own = layer.sheets.find(({ frameId }) => frameId === id);
			const isKnown = pixels.frames.some((one) => one.id === id);
			const was = own ?? (isKnown ? sheetAt(pixels, layer, id) : null);

			if (own || (was && was.paint !== shown)) {
				sheets.push({ ...was, frameId: id, paint: was?.paint ?? [] });
				shown = was?.paint ?? null;
			}
		}

		return { ...layer, sheets };
	},
	withPlacesFrom: (pixels, layer, { across, down, onlyFrameId }) => {
		const ids = colorIdsOf(pixels);
		const shown = onlyFrameId && sheetAt(pixels, layer, onlyFrameId);

		return {
			...layer,
			sheets: layer.sheets.map((sheet) => ({
				...sheet,
				paint:
					shown && sheet !== shown
						? []
						: packedPaint(paintFrom(paintOf(pixels, layer, sheet.frameId), across, down), ids),
			})),
		};
	},
};
