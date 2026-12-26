import { newDoc } from "../makers";
import type { TDoc } from "../schema";

import { drawPixels } from "./draw";
import { LETTERS } from "./letters";
import { NO_STAMP } from "./ownBrush";
import { newPaint, packedPaint } from "./paint";
import {
	colorIdsOf,
	newBlockLayer,
	newPaintLayer,
	newPixels,
	PixelLightSchema,
	PlacedBlockSchema,
	type TPixels,
} from "./schema";
import { pixelShape } from "./shape";
import { drawOnce, type IToolOptions, newCanvas, type TSpot, toolOf } from "./tools";

/**
 * Whole pictures to open and take apart, each made of what anyone has: the tools, the textures, the
 * blocks and lamps. Nothing in them is a picture of its own, so they get better as those do.
 */

export interface IPixelScene {
	id: string;
	name: string;
	/** Words to find it by, besides its name. */
	tags: string;
	make: () => TPixels;
}

const [WIDTH, HEIGHT] = [320, 180];
/** How many px of the page a pixel is. */
const PIXEL_SIZE = 4;

/** One use of a tool: which, from where to where, and what with. */
type TStep = [tool: string, from: TSpot, to: TSpot, options: Partial<IToolOptions>];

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
	seed: 7,
};

/** A block and where its foot is, and what else there is to say of it. */
type TPlace = [
	name: string,
	x: number,
	y: number,
	more?: { seed?: number; size?: number; isFlipped?: boolean; sets?: Record<string, unknown> },
];

type TLamp = [x: number, y: number, reach: number, strength?: number];

interface ISceneParts {
	daylight: number;
	/** How large it is, in its pixels; 320 × 180 unless given. */
	size?: TSpot;
	/** How strong the sun is, or the moon: 1 unless given. */
	sunStrength?: number;
	/** How many frames it has: with a few, what burns flickers. */
	frameCount?: number;
	paletteId?: string;
	sun?: TSpot;
	lamps?: TLamp[];
	/** From the back to the front: what's painted, then what stands before it. */
	layers: ({ name: string; paint: TStep[] } | { name: string; blocks: TPlace[] })[];
}

const sceneOf = ({
	size: [width, height] = [WIDTH, HEIGHT],
	sunStrength = 1,
	daylight,
	frameCount = 1,
	paletteId,
	sun,
	lamps = [],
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
			...lamps.map(([x, y, reach, strength = 1], i) =>
				PixelLightSchema.parse({ id: `lamp-${i + 1}`, kind: "lamp", x, y, reach, strength }),
			),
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

/** The whole way across, from one row to another. */
const band = (top: number, bottom: number, options: Partial<IToolOptions>): TStep => [
	"rectangle",
	[0, top],
	[WIDTH - 1, bottom],
	options,
];

const village = () =>
	sceneOf({
		daylight: 0.9,
		layers: [
			{ name: "Sky", paint: [band(0, 179, { of: "sky", shade: 6 })] },
			{
				name: "Far away",
				blocks: [
					["mountain-range", 60, 122],
					["mountain-range", 232, 122],
					["mountain", 146, 122],
					["cloud", 52, 34],
					["tall-cloud", 262, 56],
					["small-cloud", 176, 26],
					["far-birds", 118, 48],
				],
			},
			{
				name: "Ground",
				paint: [band(119, 179, { texture: "meadow" }), band(152, 165, { texture: "cobbles" })],
			},
			{
				name: "Village",
				blocks: [
					["pine/tall", 12, 128],
					["pine", 30, 126],
					["pine", 306, 128],
					["pine/tall", 290, 126],
					["windmill", 262, 136],
					["church", 172, 134],
					["oak", 134, 138],
					["cottage", 54, 144],
					["timbered-house", 104, 148],
					["shop/bakery", 216, 148],
					["village-well", 158, 150],
					["oak/spring", 290, 150],
					["gas-lamp", 80, 152],
					["gas-lamp", 186, 152],
				],
			},
			{
				name: "In front",
				blocks: [
					["townsperson", 142, 160],
					["dog", 124, 162],
					["hand-cart", 226, 162],
					["fence-picket", 16, 170],
					["fence-picket", 47, 170],
					["sunflower", 70, 172],
					["tulips", 90, 174],
					["duck", 150, 174],
					["duck", 168, 177, { isFlipped: true }],
					["rose-bush", 258, 174],
					["wildflowers", 206, 176],
					["bush", 304, 176],
				],
			},
		],
	});

/** A line of strokes from place to place, as a road winds. */
const winding = (tool: string, places: readonly TSpot[], options: Partial<IToolOptions>): TStep[] =>
	places.slice(1).map((to, i) => [tool, places[i] as TSpot, to, options]);

const castle = () =>
	sceneOf({
		size: [800, 450],
		daylight: 0.9,
		sun: [1080, 100],
		sunStrength: 0.7,
		paletteId: "golden-hour",
		layers: [
			{
				name: "Sky",
				paint: [["gradient", [400, 0], [400, 300], { of: "sky" }]],
			},
			{
				name: "Far away",
				blocks: [
					["cloud-bank", 128, 142, { sets: { width: 240, height: 84 } }],
					["cloud-bank", 706, 122, { seed: 5, sets: { width: 250, height: 84 } }],
					["cloud-bank", 292, 66, { seed: 9, sets: { width: 130, height: 28 } }],
					[
						"alps",
						400,
						308,
						{ seed: 3, sets: { width: 880, height: 170, peaks: 7, haze: 0.9, snowline: 0.4 } },
					],
					[
						"alps",
						74,
						336,
						{ seed: 8, sets: { width: 500, height: 224, peaks: 2, haze: 0.3, snowline: 0.45 } },
					],
					[
						"alps",
						734,
						336,
						{ seed: 12, sets: { width: 480, height: 232, peaks: 2, haze: 0.3, snowline: 0.45 } },
					],
				],
			},
			{
				name: "Hills",
				blocks: [
					[
						"wooded-hill",
						400,
						368,
						{
							sets: {
								width: 860,
								height: 98,
								trees: 8,
								needles: "sky",
								haze: 0.9,
								broad: 0,
								hump: 0.2,
							},
						},
					],
					["mist", 330, 352, { seed: 2, sets: { width: 700, height: 26, shade: 6, thick: 0.6 } }],
					[
						"wooded-hill",
						400,
						392,
						{ seed: 4, sets: { width: 860, height: 86, trees: 13, haze: 0.45, hump: 0.3 } },
					],
				],
			},
			{
				name: "Castle",
				blocks: [
					[
						"wooded-hill",
						404,
						420,
						{ seed: 21, sets: { width: 960, height: 178, trees: 17, haze: 0.2, hump: 0.92 } },
					],
					["fairy-castle", 404, 298, { size: 1.2 }],
					[
						"crag",
						410,
						396,
						{ seed: 4, sets: { width: 440, height: 116, top: 0.79, slant: 24, trees: 0.9 } },
					],
				],
			},
			{
				name: "Woods and meadow",
				blocks: [
					["stand-of-firs", 300, 398, { seed: 31, sets: { width: 130, tall: 60, count: 16 } }],
					["stand-of-firs", 560, 400, { seed: 32, sets: { width: 150, tall: 54, count: 16 } }],
					[
						"wooded-hill",
						412,
						424,
						{ seed: 6, sets: { width: 700, height: 94, trees: 22, hump: 0.6 } },
					],
					[
						"wooded-hill",
						60,
						432,
						{ seed: 7, sets: { width: 500, height: 118, trees: 34, top: 0.2, hump: 0.7 } },
					],
					[
						"wooded-hill",
						760,
						432,
						{ seed: 8, sets: { width: 480, height: 118, trees: 34, top: 0.8, hump: 0.7 } },
					],
					[
						"alpine-meadow",
						400,
						450,
						{ sets: { width: 860, height: 66, pathFrom: 0.58, pathTo: 0.36 } },
					],
					["stand-of-firs", 26, 458, { seed: 17, sets: { width: 110, tall: 170, count: 6 } }],
					["stand-of-firs", 786, 462, { seed: 18, sets: { width: 110, tall: 190, count: 6 } }],
				],
			},
		],
	});

const winterNight = () =>
	sceneOf({
		size: [720, 405],
		daylight: 0.3,
		sun: [1100, -900],
		sunStrength: 0.8,
		paletteId: "winter-night",
		layers: [
			{
				name: "Ground",
				paint: [
					["rectangle", [0, 0], [719, 404], { of: "metal", shade: 5 }],
					...(
						[
							[70, 60, 120],
							[250, 24, 90],
							[560, 150, 110],
							[470, 340, 120],
							[60, 250, 90],
							[330, 330, 80],
						] as const
					).map(
						([x, y, size]): TStep => [
							"soft",
							[x, y],
							[x + 60, y + 24],
							{ of: "metal", shade: 4, size, hardness: 0 },
						],
					),
					...winding(
						"soft",
						[
							[-20, 352],
							[70, 336],
							[150, 312],
							[250, 334],
							[350, 366],
							[460, 344],
							[560, 290],
							[630, 210],
							[664, 130],
							[740, 60],
						],
						{ of: "earth", shade: 4, size: 44, hardness: 0.5 },
					),
					...winding(
						"spray",
						[
							[0, 340],
							[150, 306],
							[350, 360],
							[560, 284],
							[660, 130],
							[720, 70],
						],
						{ of: "earth", shade: 2, size: 36, hardness: 0.2 },
					),
				],
			},
			{
				name: "Village",
				blocks: [
					["tall-fir", 44, 82, { sets: { snow: true } }],
					["tall-fir", 92, 66, { sets: { snow: true } }],
					["tall-fir", 12, 122, { sets: { snow: true } }],
					["timber-house", 176, 112, { sets: { snow: true, roofing: "straw", roof: "sand" } }],
					["timber-house", 560, 120, { sets: { snow: true, side: "left", hasDormer: true } }],
					["tall-fir", 488, 84, { sets: { snow: true } }],
					["tall-fir", 708, 176, { sets: { snow: true } }],
					[
						"timber-house",
						72,
						226,
						{ sets: { snow: true, side: "left", roofing: "tiles", roof: "brick" } },
					],
					["great-church", 350, 266, { sets: { snow: true } }],
					["old-tree/bare", 676, 262, { sets: { snow: true } }],
					["smithy", 664, 330, { sets: { snow: true, side: "left" } }],
					["tall-fir", 18, 312, { sets: { snow: true } }],
					["old-tree/bare", 132, 392, { sets: { snow: true } }],
					["outcrop", 250, 398, { sets: { snow: true, size: 30 } }],
					["tall-fir", 54, 402, { sets: { snow: true } }],
					["timber-house/inn", 548, 390, { sets: { snow: true } }],
					["tall-fir", 706, 404, { sets: { snow: true } }],
				],
			},
		],
	});

const camp = () =>
	sceneOf({
		daylight: 0.12,
		frameCount: 4,
		lamps: [
			[168, 140, 62, 1.1],
			[92, 128, 26, 0.8],
		],
		layers: [
			{
				name: "Sky",
				paint: [
					// To far below the picture, so only its darkest shades are in it.
					["gradient", [0, 0], [0, 330], { of: "sky" }],
				],
			},
			{
				name: "Far away",
				blocks: [
					["stars", 60, 58],
					["stars", 140, 50],
					["stars", 216, 62],
					["stars", 292, 48],
					["full-moon", 252, 46],
					["mountain-range", 44, 118],
					["mountain-range", 132, 118],
					["mountain-range", 220, 118],
					["mountain-range", 304, 118],
				],
			},
			{ name: "Ground", paint: [band(115, 179, { texture: "grass" })] },
			{
				name: "Trees",
				blocks: [
					["pine/tall", 14, 126],
					["pine/spruce", 36, 122],
					["pine", 56, 124],
					["pine/tall", 122, 122],
					["pine", 142, 120],
					["pine/spruce", 212, 122],
					["pine/tall", 232, 124],
					["pine", 282, 122],
					["pine/tall", 304, 128],
				],
			},
			{
				name: "Camp",
				blocks: [
					["tent", 92, 140],
					["tent/dome", 254, 142],
					["hollow-log", 124, 158],
					["bear", 292, 158, { isFlipped: true }],
					["child", 134, 154],
					["townsperson", 198, 156, { isFlipped: true }],
					["campfire", 168, 156],
					["backpack", 74, 152],
					["lantern", 60, 154],
					["dog", 146, 168],
					["pine/spruce", 8, 178],
					["fern", 36, 178],
					["fern", 268, 178],
					["pine", 312, 179],
				],
			},
		],
	});

const room = () =>
	sceneOf({
		daylight: 0.3,
		frameCount: 4,
		sun: [40, 30],
		lamps: [
			[242, 62, 60, 1],
			[84, 118, 46, 1],
		],
		layers: [
			{
				name: "Walls and floor",
				paint: [
					band(0, 120, { of: "sand", shade: 4 }),
					band(121, 126, { of: "wood", shade: 3 }),
					band(127, 179, { texture: "parquet" }),
				],
			},
			{
				name: "On the wall",
				blocks: [
					["window/sash", 162, 72, { size: 2 }],
					["painting", 84, 62],
					["portrait", 206, 66],
					["wall-clock", 128, 60],
				],
			},
			{
				name: "Furniture",
				blocks: [
					["bookcase", 28, 132],
					["fireplace", 84, 132],
					["grandfather-clock", 122, 132],
					["sofa", 180, 140, { size: 1.5 }],
					["floor-lamp", 242, 142, { size: 1.5 }],
					["piano", 288, 136, { size: 1.25 }],
					["houseplant", 144, 134],
					["rug", 176, 170, { size: 2 }],
					["table/coffee", 180, 164],
					["armchair", 118, 162, { size: 1.25 }],
					["cat", 76, 158],
				],
			},
		],
	});

const dungeon = () =>
	sceneOf({
		daylight: 0.1,
		frameCount: 4,
		lamps: [
			[56, 74, 50, 1],
			[160, 74, 50, 1],
			[108, 126, 40, 1],
			[264, 104, 58, 1],
		],
		layers: [
			{
				name: "Walls and floor",
				paint: [band(0, 139, { texture: "castle" }), band(140, 179, { texture: "flagstones" })],
			},
			{
				name: "On the wall",
				blocks: [
					["wall-torch", 56, 92],
					["wall-torch", 160, 92],
					["hanging-chains", 108, 36],
					["castle-banner", 108, 92],
					["hanging-cage", 212, 42],
					["dungeon-bars", 26, 138],
					["cobweb", 306, 29],
				],
			},
			{
				name: "Things",
				blocks: [
					["column", 82, 146, { size: 2 }],
					["column", 134, 146, { size: 2 }],
					["magic-portal", 264, 144, { size: 1.5 }],
					["gold-pile", 190, 152],
					["chest-open", 160, 158],
					["bone-pile", 40, 160],
					["skeleton", 218, 160, { isFlipped: true }],
					["brazier", 108, 156],
					["knight", 136, 166],
					["slime", 284, 170],
					["barrel", 14, 172],
					["crate", 34, 176],
					["floor-spikes", 226, 178],
				],
			},
		],
	});

export const PIXEL_SCENES: readonly IPixelScene[] = [
	{
		id: "castle",
		name: "Fairy-tale castle",
		tags: "alps mountains forest meadow sunset golden hour landscape",
		make: castle,
	},
	{
		id: "winter-night",
		name: "Winter night",
		tags: "village church snow medieval isometric above gothic",
		make: winterNight,
	},
	{ id: "village", name: "Village", tags: "houses day windmill church", make: village },
	{ id: "camp", name: "Camp at night", tags: "tent fire dark stars forest", make: camp },
	{ id: "room", name: "Evening room", tags: "home inside sofa fireplace lamp", make: room },
	{ id: "dungeon", name: "Dungeon", tags: "game castle knight torch portal", make: dungeon },
];

/** A scene as a document of its own. */
export const docOfScene = ({ name, make }: IPixelScene): TDoc => {
	const pixels = make();
	// A large one has smaller pixels, so it's as large on the page.
	const pixelSize = pixels.width > WIDTH ? PIXEL_SIZE / 2 : PIXEL_SIZE;
	const [maxX, maxY] = [pixels.width * pixelSize, pixels.height * pixelSize];
	const doc = newDoc({ name, width: maxX, height: maxY });
	const seconds = pixels.frames.reduce((sum, frame) => sum + frame.seconds, 0);
	return {
		...doc,
		animation: { ...doc.animation, ...(pixels.frames.length > 1 && { duration: seconds }) },
		shapes: [pixelShape(pixels, { minX: 0, minY: 0, maxX, maxY }, name)],
	};
};
