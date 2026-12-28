import { drawPixels, newDrawnPixels, pictureUrl } from "#/doc/pixels/draw";
import { NO_STAMP, type TOwnBrush } from "#/doc/pixels/ownBrush";
import { type IPaint, newPaint } from "#/doc/pixels/paint";
import { MATERIALS, SHADES } from "#/doc/pixels/ramps";
import { colorIdsOf, isPaintLayer, newPixels, type TPixels, tableOf } from "#/doc/pixels/schema";
import {
	drawOnce,
	type IPixelTool,
	type IToolOptions,
	newCanvas,
	OWN_BRUSH_ID,
	strokeWith,
	toolOf,
} from "#/doc/pixels/tools";

/** Pictures of the pixel tools, textures and palettes, each made by the thing itself. */

const OPTIONS: IToolOptions = {
	of: "light",
	shade: 5,
	texture: null,
	size: 1,
	tipShape: "round",
	hardness: 1,
	isLit: true,
	mirror: "none",
	wraps: false,
	isFilled: true,
	letters: { text: "Aa", face: "tall", size: 2 },
	stamp: NO_STAMP,
	sets: {},
	seed: 5,
};

/** What a palette is told by: two that dress a picture alike have the same samples. */
type TDress = Pick<TPixels, "paletteId" | "palettes">;

const [WIDTH, HEIGHT] = [40, 26];

/** A small picture painted by `paintOn`, as an image's address. */
const sample = (
	dress: TDress,
	width: number,
	height: number,
	paintOn: (pixels: TPixels, paint: IPaint) => void,
) => {
	const pixels: TPixels = {
		...newPixels(width, height),
		paletteId: dress.paletteId,
		palettes: dress.palettes,
	};
	const [layer] = pixels.layers;
	const paint = newPaint(width, height);
	paintOn(pixels, paint);
	const inHand = isPaintLayer(layer) ? { layerId: layer.id, paint } : undefined;

	return pictureUrl({ ...drawPixels(pixels, { inHand }), table: tableOf(pixels) });
};

const draw = (
	pixels: TPixels,
	paint: IPaint,
	toolId: string,
	options: Partial<IToolOptions>,
	from: readonly [number, number],
	to: readonly [number, number],
) => {
	const tool = toolOf(toolId);
	const [layer] = pixels.layers;

	if (tool) {
		const before = drawPixels(pixels, { inHand: { layerId: layer.id, paint } });
		const canvas = newCanvas(paint, before, colorIdsOf(pixels), { ...OPTIONS, ...options });
		drawOnce(tool, canvas, from, to);
	}
};

const toolSample = (tool: IPixelTool, dress: TDress) =>
	sample(dress, WIDTH, HEIGHT, (pixels, paint) => {
		const { id, sample: how = {} } = tool;

		if (how.on === "wall") {
			draw(pixels, paint, "rectangle", { texture: "brick" }, [4, how.wallTop ?? 3], [35, 24]);
		} else if (how.on === "ball") {
			// A round thing with a light and a dark side.
			draw(pixels, paint, "ellipse", { of: "cloth", shade: 3, isLit: false }, [6, 4], [33, 23]);
			draw(pixels, paint, "ellipse", { of: "cloth", shade: 5, isLit: false }, [13, 5], [31, 17]);
		}

		const options = {
			of: how.of ?? "light",
			size: how.size ?? Math.min(tool.size ?? 1, 13),
			hardness: tool.hardness ?? 1,
		};

		if (!tool.dab) {
			const from = how.from ?? (how.on ? [12, 14] : [3, 5]);
			draw(pixels, paint, id, options, from, how.to ?? [36, 20]);

			return;
		}

		const [layer] = pixels.layers;
		const before = drawPixels(pixels, { inHand: { layerId: layer.id, paint } });
		const canvas = newCanvas(paint, before, colorIdsOf(pixels), { ...OPTIONS, ...options });
		const stroke = strokeWith(tool, canvas);
		const level = how.level ?? (how.on ? 13 : null);

		for (let i = 0; i <= 20; i++) {
			stroke(Math.round(5 + i * 1.5), Math.round(level ?? 13 + Math.sin(i * 0.33) * 6));
		}
	});

const textureSample = (texture: string, dress: TDress) =>
	sample(dress, 32, 22, (pixels, paint) =>
		draw(pixels, paint, "rectangle", { texture }, [0, 0], [31, 21]),
	);

/** The shades a palette is shown by, from light to dark. */
const SHOWN_SHADES = [7, 5, 4, 2, 0];

const paletteSample = (dress: TDress) => {
	const pixels = { ...newPixels(1, 1), ...dress };
	const drawn = newDrawnPixels(MATERIALS.length, SHOWN_SHADES.length);
	SHOWN_SHADES.forEach((shade, y) => {
		MATERIALS.forEach((_, x) => {
			drawn.at[y * MATERIALS.length + x] = x * SHADES + shade;
		});
	});

	return pictureUrl({ ...drawn, table: tableOf(pixels) });
};

const made = new Map<string, string>();

/** Each made once a palette; one's own palettes, which can change, are made each time. */
const kept = (key: string, dress: TDress, make: () => string) => {
	if (dress.palettes.some(({ id }) => id === dress.paletteId)) {
		return make();
	}

	const name = `${dress.paletteId}:${key}`;
	let url = made.get(name);

	if (!url) {
		url = make();
		made.set(name, url);
	}

	return url;
};

export const pictureOfTool = (tool: IPixelTool, dress: TDress) =>
	kept(`tool:${tool.id}`, dress, () => toolSample(tool, dress));

export const pictureOfTexture = (texture: string, dress: TDress) =>
	kept(`texture:${texture}`, dress, () => textureSample(texture, dress));

export const pictureOfPalette = (dress: TDress) =>
	kept("palette", dress, () => paletteSample(dress));

const ofBrushes = new WeakMap<TOwnBrush, Map<string, string>>();

/** A brush of one's own as it is, in the middle of a tile. */
export const pictureOfBrush = (brush: TOwnBrush, dress: TDress) => {
	const urls = ofBrushes.get(brush) ?? new Map<string, string>();
	ofBrushes.set(brush, urls);
	let url = urls.get(dress.paletteId);

	if (!url) {
		const [width, height] = [
			Math.max(brush.width + 4, WIDTH / 2),
			Math.max(brush.height + 4, HEIGHT / 2),
		];
		const pixels = {
			...newPixels(width, height),
			paletteId: dress.paletteId,
			palettes: dress.palettes,
			colors: brush.colors,
		};
		const paint = newPaint(width, height);
		const canvas = newCanvas(paint, drawPixels(pixels), colorIdsOf(pixels), {
			...OPTIONS,
			stamp: { ...NO_STAMP, brush },
		});
		const tool = toolOf(OWN_BRUSH_ID);

		if (tool) {
			drawOnce(tool, canvas, [width >> 1, height >> 1], [width >> 1, height >> 1]);
		}

		const inHand = { layerId: pixels.layers[0].id, paint };
		url = pictureUrl({ ...drawPixels(pixels, { inHand }), table: tableOf(pixels) });
		urls.set(dress.paletteId, url);
	}

	return url;
};
