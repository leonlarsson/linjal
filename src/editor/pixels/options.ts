import { create } from "zustand";

import { LETTERS } from "#/doc/pixels/letters";
import { NO_STAMP } from "#/doc/pixels/ownBrush";
import { SHADES } from "#/doc/pixels/ramps";
import type { TOwnColor, TPlacedBlock } from "#/doc/pixels/schema";
import {
	type IBrushTip,
	type IPixelTool,
	type IToolOptions,
	type TPenTip,
	type TToolSets,
	type TToolSetting,
	toolOf,
} from "#/doc/pixels/tools";

export { OWN_BRUSH_ID } from "#/doc/pixels/tools";

import { APP_NAME } from "#/lib/app";
import { keepOnHotReload } from "#/lib/hot";

import { editor } from "../store";

/**
 * What the pixel tools draw with: the tool, color and settings in hand. None of it is the document's.
 */

/** The eyedropper's id among the pixel tools: it takes a color and changes nothing. */
export const PICK_ID = "pick";

/** And putting a block down. */
export const PLACE_ID = "place";

/** And selecting pixels. */
export const SELECT_ID = "select";

/** The tool that puts lights in a picture and moves them, beside the pixel tools. */
export const LIGHTS_ID = "lights";

/** The tool that paints pieces of a landscape. */
export const LAND_ID = "land";

/**
 * What can be painted with it: blocks that take a drawn outline (`blocks/landscape.ts`). One that fills
 * down is solid under the line that's drawn, so a skyline is enough.
 */
export const LANDS = [
	{ id: "crag", name: "Cliff" },
	{ id: "alps", name: "Mountains", fillsDown: true },
	{ id: "wooded-hill", name: "Wooded hill" },
	{ id: "alpine-meadow", name: "Meadow" },
	{ id: "dirt-road", name: "Road" },
	{ id: "cloud-bank", name: "Clouds" },
] as const;
export type TLandId = (typeof LANDS)[number]["id"];

/** Its brush, so its size is set, dragged and shown as any brush's is. */
const LAND_BRUSH: IPixelTool = {
	id: LAND_ID,
	name: "Land",
	group: "nature",
	hint: "",
	takes: ["size"],
	size: 44,
};

/** How pixels are selected: by a box or an ellipse, by a line drawn round them, or by their color. */
export type TSelectKind = "box" | "ellipse" | "lasso" | "color";

/** Kept in this browser: whether the pixel tools are shown here at all while they're being built. */
const OFFERED_KEY = `${APP_NAME.toLowerCase()}:pixels`;

const readIsOffered = () => {
	try {
		return typeof window !== "undefined" && window.localStorage.getItem(OFFERED_KEY) === "1";
	} catch {
		return false;
	}
};

type TKeptOptions = Pick<
	IToolOptions,
	"of" | "shade" | "texture" | "isLit" | "mirror" | "wraps" | "isFilled" | "letters" | "stamp"
>;

/** The block that a click puts down, as it'll be. */
export interface IBlockInHand {
	block: string;
	version: string;
	sets: Record<string, unknown>;
	seed: number;
	size: number;
	isFlipped: boolean;
	rotation?: number;
	light?: TPlacedBlock["light"];
}

/** One thing a pen changes as it draws: by how hard it's pressed, the tip's size or its hardness. */
export interface IPenChange {
	id: string;
	by: "pressure";
	changes: "size" | "hardness";
	enabled: boolean;
	/** What's left of it at the lightest touch, as a share. */
	least: number;
}

export interface IPixelOptions extends TKeptOptions {
	/** Whether this browser shows the pixel tools: once their own address was opened in it. */
	isOffered: boolean;
	/** One of the pixel tools, `PICK_ID`, `PLACE_ID`, `SELECT_ID` or `LIGHTS_ID`. */
	toolId: string;
	/** What a click with the eyedropper goes back to. */
	toolBeforePick: string;
	/** Each tool's own tip, as far as it's been changed. */
	tips: Record<string, Partial<IBrushTip>>;
	/** Each tool's own settings, as far as they've been changed. */
	toolSets: Record<string, TToolSets>;
	/** A color made here that may not be in the picture yet: painting with it puts it there. */
	ownColor: TOwnColor | null;
	/** How large a new picture's pixels are, in the page's px; null goes by the artboard. */
	pixelSize: number | null;
	/** A new picture as a square so many pixels a side, in the middle; null goes across the artboard. */
	squareSide: number | null;
	/** Lines between the pixels, numbered, once they're large enough on the screen. */
	showsGrid: boolean;
	/** Where a tool that works along edges finds them is marked while it's in hand. */
	showsEdges: boolean;
	/** The palette of a new picture. */
	paletteId: string;
	/** The layer painted on; null, or one that isn't there, is the topmost. */
	layerId: string | null;
	block: IBlockInHand | null;
	/** What the Land tool paints, and whether it takes away instead. */
	land: TLandId;
	carvesLand: boolean;
	/** Whether every block put down is another throw of it, so no two are alike. */
	variesBlocks: boolean;
	/** A change to a block is made in every frame, and not from the one that shows on. */
	changesAllFrames: boolean;
	/** How far apart blocks come while the pointer's dragged, in their own widths. */
	blockSpacing: number;
	selectKind: TSelectKind;
	/** Whether a color is selected wherever it is, and not only where it hangs together. */
	selectsAnywhere: boolean;
	/** A pen has been used here, so what it changes is offered. */
	hasPen: boolean;
	penChanges: IPenChange[];
	/** The blocks picked in the picture in hand. */
	pickedBlockIds: string[];
	/** Which layers show their blocks in Layers, or don't, by id: those someone folded or opened. */
	unfoldedLayers: Readonly<Record<string, boolean>>;
	/** The light picked in it. */
	pickedLightId: string | null;
	/** What's pointed at in the list of lights, shown on the canvas while it is: where they are and how far they reach. */
	pointedLights: readonly { x: number; y: number; reach: number }[];
	set: (options: Partial<IPixelOptions>) => void;
}

export const usePixelOptions = keepOnHotReload("pixel-options", () =>
	create<IPixelOptions>()((set) => ({
		isOffered: readIsOffered(),
		toolId: "pencil",
		toolBeforePick: "pencil",
		tips: {},
		toolSets: {},
		of: "leaf",
		shade: 4,
		texture: null,
		ownColor: null,
		isLit: false,
		mirror: "none",
		wraps: false,
		isFilled: true,
		letters: LETTERS,
		stamp: NO_STAMP,
		pixelSize: null,
		squareSide: null,
		showsGrid: true,
		showsEdges: true,
		paletteId: "morning",
		layerId: null,
		block: null,
		land: "crag",
		carvesLand: false,
		variesBlocks: true,
		changesAllFrames: false,
		blockSpacing: 1,
		selectKind: "box",
		selectsAnywhere: false,
		hasPen: false,
		penChanges: [
			{ id: "size", by: "pressure", changes: "size", enabled: true, least: 0.1 },
			{ id: "hardness", by: "pressure", changes: "hardness", enabled: false, least: 0 },
		],
		pickedBlockIds: [],
		unfoldedLayers: {},
		pickedLightId: null,
		pointedLights: [],
		set: (options) => set(options),
	})),
);

export const pixelOptions = () => usePixelOptions.getState();

/** Lists a layer's blocks under it in Layers, or puts them away. */
export const unfoldLayer = (layerId: string, isUnfolded: boolean) =>
	usePixelOptions.setState(({ unfoldedLayers }) => ({
		unfoldedLayers: { ...unfoldedLayers, [layerId]: isUnfolded },
	}));

/** Shows the pixel tools in this browser from now on. */
export const offerPixels = () => {
	try {
		window.localStorage.setItem(OFFERED_KEY, "1");
	} catch {
		// No storage: they're there for this visit.
	}
	pixelOptions().set({ isOffered: true });
};

/** The tool in hand; none while a color is being picked. */
export const pixelToolOf = ({ toolId }: Pick<IPixelOptions, "toolId">): IPixelTool | undefined =>
	toolId === LAND_ID ? LAND_BRUSH : toolOf(toolId);

/** What a tool touches the picture with. */
export const tipOf = (
	{ tips }: Pick<IPixelOptions, "tips">,
	{ id, size = 1, hardness = 1 }: Pick<IPixelTool, "id" | "size" | "hardness">,
): IBrushTip => ({ size, hardness, shape: "round", ...tips[id] });

/** A tip as a pen pressed this hard has it; nothing for a mouse, which has it as it's set. */
export const penTip = (
	{ penChanges }: Pick<IPixelOptions, "penChanges">,
	{ size, hardness }: TPenTip,
	pressure: number | undefined,
): TPenTip | undefined => {
	if (pressure === undefined) {
		return undefined;
	}
	const share = (changes: IPenChange["changes"]) =>
		penChanges
			.filter((one) => one.enabled && one.changes === changes)
			.reduce((all, { least }) => all * (least + (1 - least) * Math.min(pressure * 1.1, 1)), 1);
	return {
		size: Math.max(1, Math.round(size * share("size"))),
		hardness: hardness * share("hardness"),
	};
};

export const setToolSetting = (
	{ id }: IPixelTool,
	setting: TToolSetting,
	value: number | boolean,
) => {
	const { toolSets, set } = pixelOptions();
	set({ toolSets: { ...toolSets, [id]: { ...toolSets[id], [setting.id]: value } } });
};

/** A tool's own settings as they start. */
export const resetToolSettings = ({ id }: IPixelTool) => {
	const { [id]: _, ...toolSets } = pixelOptions().toolSets;
	pixelOptions().set({ toolSets });
};

/** The largest a tool can be. */
export const MOST_SIZE = 128;

export const setTip = (tool: IPixelTool, changes: Partial<IBrushTip>) => {
	const { tips, set } = pixelOptions();
	const { size, hardness, shape } = { ...tipOf(pixelOptions(), tool), ...changes };
	const tip = {
		shape,
		size: Math.min(Math.max(Math.round(size), 1), MOST_SIZE),
		hardness: Math.min(Math.max(hardness, 0), 1),
	};
	set({ tips: { ...tips, [tool.id]: tip } });
};

/** A block's size a tenth larger or smaller, between a quarter and four times. */
export const steppedSize = (size: number, by: 1 | -1) =>
	Math.min(Math.max(Math.round(size * 10 + by) / 10, 0.3), 4);

/** One step larger or smaller, by more the larger it is. */
export const stepSize = (by: 1 | -1) => {
	const { toolId, block, set } = pixelOptions();
	if (toolId === PLACE_ID && block) {
		set({ block: { ...block, size: steppedSize(block.size, by) } });
		return;
	}
	const tool = pixelToolOf(pixelOptions());
	if (tool?.takes.includes("size")) {
		const { size } = tipOf(pixelOptions(), tool);
		setTip(tool, { size: size + by * Math.max(1, Math.floor(size / 8)) });
	}
};

/** Takes a pixel tool in hand, whatever was in it. */
export const pickTool = (id: string) => {
	const { toolId, set } = pixelOptions();
	set({ toolId: id, ...(id === PICK_ID && toolId !== PICK_ID && { toolBeforePick: toolId }) });
	editor().setTool("pixels");
};

/** Whether the tool in hand draws with the color or texture in hand, and not with something of its own. */
export const takesInk = (options: Pick<IPixelOptions, "toolId" | "stamp">) => {
	const takes = pixelToolOf(options)?.takes ?? [];
	return takes.includes("ink") && (!takes.includes("stamp") || options.stamp.takesInk);
};

/** The texture the tool in hand paints with: none for one that takes none, though it's kept for the next that does. */
export const textureInUse = (options: Pick<IPixelOptions, "toolId" | "stamp" | "texture">) =>
	takesInk(options) ? options.texture : null;

/** A texture in hand, or put down when it was. With a tool that takes none it's the pencil that paints with it. */
export const pickTexture = (id: string) => {
	const options = pixelOptions();
	options.set({ texture: textureInUse(options) === id ? null : id });
	pickTool(takesInk(options) ? options.toolId : "pencil");
};

/** A color in hand, in place of the texture there was. */
export const pickColor = (of: string, shade: number) =>
	pixelOptions().set({ of, shade: Math.min(Math.max(shade, 0), SHADES - 1), texture: null });

/** Whether one pixel tool is the one in hand: the editor can have another in hand meanwhile. */
export const isPixelToolInHand = (
	{ isInPixels, tool }: { isInPixels: boolean; tool: string },
	{ toolId }: Pick<IPixelOptions, "toolId">,
	id: string,
) => isInPixels && tool === "pixels" && toolId === id;
