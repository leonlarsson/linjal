import { LETTERS } from "../letters";
import { NO_STAMP } from "../paint/ownBrush";
import { newPaint, packedPaint } from "../paint/paint";
import { drawPixels } from "../picture/draw";
import { maskInside } from "../picture/selection";
import { type IArea, textOfArea } from "../scenery/area";
import {
	colorIdsOf,
	newBlockLayer,
	newPaintLayer,
	newPixels,
	PlacedBlockSchema,
	type TPixels,
} from "../schema";
import { drawOnce, type IToolOptions, newCanvas, type TSpot, toolOf } from "../tools";

export const [WIDTH, HEIGHT] = [320, 180];

/**
 * Whole pictures to open and take apart, each made of what anyone has.
 * Nothing in them is a picture of its own, so they get better as those do.
 */

export interface IPixelScene {
	id: string;
	name: string;
	tags: string;
	make: () => TPixels;
}

/** How many px of the page a pixel is. */
export const PIXEL_SIZE = 4;

export type TStep = [tool: string, from: TSpot, to: TSpot, options: Partial<IToolOptions>];

const PLAIN: IToolOptions = {
	of: "leaf",
	shade: 4,
	texture: null,
	size: 1,
	tipShape: "round",
	hardness: 1,
	isLit: true,
	mirror: "none",
	wraps: false,
	isFilled: true,
	letters: LETTERS,
	stamp: NO_STAMP,
	sets: {},
	seed: 7,
};

/** A block and where its foot is, and what else there is to say of it. */
type TPlace = [
	name: string,
	x: number,
	y: number,
	more?: {
		seed?: number;
		size?: number;
		isFlipped?: boolean;
		sets?: Record<string, unknown>;
		light?: { strength?: number; reach?: number };
	},
];

interface ISceneParts {
	daylight: number;
	/** How large it is, in its pixels; 320 × 180 unless given. */
	size?: TSpot;
	/** How strong the sun is, or the moon: 1 unless given. */
	sunStrength?: number;
	frameCount?: number;
	paletteId?: string;
	sun?: TSpot;
	/** From the back to the front: what's painted, then what stands before it. */
	layers: ({ name: string; paint: TStep[] } | { name: string; blocks: TPlace[] })[];
}

export const sceneOf = ({
	size: [width, height] = [WIDTH, HEIGHT],
	sunStrength = 1,
	daylight,
	frameCount = 1,
	paletteId,
	sun,
	layers,
}: ISceneParts): TPixels => {
	const empty = newPixels(width, height);
	const frameId = empty.frames[0].id;
	const colorIds = colorIdsOf(empty);

	return {
		...empty,
		frames: Array.from({ length: frameCount }, (_, i) => ({
			...empty.frames[0],
			...(i > 0 && { id: `${frameId}-${i + 1}` }),
		})),
		daylight,
		paletteId: paletteId ?? empty.paletteId,
		lights: [
			...empty.lights.map((light) => ({
				...light,
				strength: sunStrength,
				...(sun && { x: sun[0], y: sun[1] }),
			})),
		],
		layers: layers.map((layer) => {
			if ("blocks" in layer) {
				return {
					...newBlockLayer(layer.name),
					blocks: layer.blocks.map(([name, x, y, more], i) => {
						const [block, version] = name.split("/");

						return PlacedBlockSchema.parse({
							id: `${layer.name}-${i + 1}`,
							block,
							version,
							x,
							y,
							seed: i + 1,
							...more,
						});
					}),
				};
			}

			const paint = newPaint(width, height);

			for (const [id, from, to, options] of layer.paint) {
				const tool = toolOf(id);

				if (tool) {
					const canvas = newCanvas(paint, drawPixels(empty), colorIds, { ...PLAIN, ...options });
					drawOnce(tool, canvas, from, to);
				}
			}

			return {
				...newPaintLayer(layer.name, frameId),
				sheets: [{ frameId, paint: packedPaint(paint, colorIds) }],
			};
		}),
	};
};

export const band = (top: number, bottom: number, options: Partial<IToolOptions>): TStep => [
	"rectangle",
	[0, top],
	[WIDTH - 1, bottom],
	options,
];

export const winding = (
	tool: string,
	places: readonly TSpot[],
	options: Partial<IToolOptions>,
): TStep[] => places.slice(1).map((to, i) => [tool, places[i] as TSpot, to, options]);

/** A shape by its corners, as someone would draw it. */
const drawnBy = (corners: readonly TSpot[]): IArea => {
	const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
	const [left, top] = [Math.min(...xs), Math.min(...ys)];
	const [width, height] = [Math.max(...xs) - left + 1, Math.max(...ys) - top + 1];
	const inside = corners.map(([x, y]): TSpot => [x - left, y - top]);
	const at = maskInside(width, height, inside)?.at ?? new Uint8Array(width * height);

	return { left, top, width, height, at };
};

export const landOf = (
	block: string,
	corners: readonly TSpot[],
	seed: number,
	sets: Record<string, unknown>,
): TPlace => {
	const area = drawnBy(corners);
	const { left, top, width, height } = area;
	const foot = left + Math.round(width / 2);

	return [block, foot, top + height, { seed, sets: { area: textOfArea(area), ...sets } }];
};

export const ridge = (seed: number, trees: number, haze: number, crest: readonly TSpot[]) => {
	const [first, last] = [crest[0] ?? [0, 0], crest.at(-1) ?? [0, 0]];

	return landOf("wooded-hill", [[first[0], 424], ...crest, [last[0], 424]], seed, { trees, haze });
};

export const bareRock = (seed: number, corners: readonly TSpot[]) =>
	landOf("crag", corners, seed, { trees: 1 });

/** A road through these places, so wide where it starts and where it ends, and flatter than it's wide. */
export const roadThrough = (
	places: readonly TSpot[],
	[narrow, wide]: TSpot,
	seed: number,
): TPlace => {
	const edge = Math.ceil(wide);
	const [xs, ys] = [places.map(([x]) => x), places.map(([, y]) => y)];
	const [left, top] = [Math.min(...xs) - edge, Math.min(...ys) - edge];
	const [width, height] = [Math.max(...xs) + edge - left, Math.max(...ys) + edge - top];
	const at = new Uint8Array(width * height);
	const steps = (places.length - 1) * 60;

	for (let i = 0; i <= steps; i++) {
		// A curve through them all, so it bends and never turns on a point.
		const k = Math.min(Math.floor(i / 60), places.length - 2);
		const t = i / 60 - k;
		const [a, b, c, d] = [k - 1, k, k + 1, k + 2].map(
			(n) => places[Math.min(Math.max(n, 0), places.length - 1)] ?? [0, 0],
		) as [TSpot, TSpot, TSpot, TSpot];
		const [x, y] = ([0, 1] as const).map(
			(n) =>
				b[n] +
				0.5 *
					t *
					(c[n] -
						a[n] +
						t * (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n] + t * (3 * (b[n] - c[n]) + d[n] - a[n]))),
		) as [number, number];
		const half = (narrow + ((wide - narrow) * i) / steps) / 2;

		for (let v = Math.ceil(-half * 0.62); v <= half * 0.62; v++) {
			const reach = half * Math.sqrt(1 - (v / (half * 0.62)) ** 2);
			const from = Math.round(y - top + v) * width + Math.round(x - left - reach);
			at.fill(1, from, from + Math.round(reach * 2) + 1);
		}
	}

	const area = { left, top, width, height, at };

	return [
		"dirt-road",
		left + Math.round(width / 2),
		top + height,
		{ seed, sets: { area: textOfArea(area) } },
	];
};

export const grove = (
	[from, to, y]: readonly [from: number, to: number, y: number],
	trees: number,
	seed: number,
	sets: Record<string, unknown> = {},
) => {
	const deep = Math.max(Math.round(trees * 0.3), 3);
	const corners: TSpot[] = [
		[from, y],
		[from + 3, y - deep],
		[to - 3, y - deep],
		[to, y],
	];

	return landOf("wooded-hill", corners, seed, { trees, haze: 0, ...sets });
};

export const BROAD = { broad: 1 };
