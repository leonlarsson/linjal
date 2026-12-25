import { create } from "zustand";

import { SHADES } from "#/doc/pixels/ramps";
import type { TOwnColor } from "#/doc/pixels/schema";
import { type IPixelTool, type IToolOptions, TOOLS, toolOf } from "#/doc/pixels/tools";
import { APP_NAME } from "#/lib/app";
import { keepOnHotReload } from "#/lib/hot";

/**
 * What the pixel tools draw with: the tool, color and settings in hand. None of it is the document's.
 */

/** The eyedropper's id among the pixel tools: it takes a color and changes nothing. */
export const PICK_ID = "pick";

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
	"of" | "shade" | "texture" | "isLit" | "mirror" | "wraps" | "isFilled"
>;

export interface IPixelOptions extends TKeptOptions {
	/** Whether this browser shows the pixel tools: once their own address was opened in it. */
	isOffered: boolean;
	/** One of the pixel tools, or `PICK_ID`. */
	toolId: string;
	/** What a click with the eyedropper goes back to. */
	toolBeforePick: string;
	/** Each tool's own size, once it's been changed. */
	sizes: Record<string, number>;
	/** A color made here that may not be in the picture yet: painting with it puts it there. */
	ownColor: TOwnColor | null;
	/** How large a new picture's pixels are, in the page's px; null goes by the artboard. */
	pixelSize: number | null;
	/** The palette of a new picture. */
	paletteId: string;
	/** The layer painted on; null, or one that isn't there, is the topmost. */
	layerId: string | null;
	set: (options: Partial<IPixelOptions>) => void;
}

export const usePixelOptions = keepOnHotReload("pixel-options", () =>
	create<IPixelOptions>()((set) => ({
		isOffered: readIsOffered(),
		toolId: "pencil",
		toolBeforePick: "pencil",
		sizes: {},
		of: "leaf",
		shade: 4,
		texture: null,
		ownColor: null,
		isLit: false,
		mirror: "none",
		wraps: false,
		isFilled: true,
		pixelSize: null,
		paletteId: "morning",
		layerId: null,
		set: (options) => set(options),
	})),
);

export const pixelOptions = () => usePixelOptions.getState();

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
	toolOf(toolId);

export const sizeOf = (
	{ sizes }: Pick<IPixelOptions, "sizes">,
	{ id, size = 1 }: Pick<IPixelTool, "id" | "size">,
) => sizes[id] ?? size;

/** The largest a tool can be. */
export const MOST_SIZE = 128;

export const setSize = (tool: IPixelTool, size: number) => {
	const { sizes, set } = pixelOptions();
	set({ sizes: { ...sizes, [tool.id]: Math.min(Math.max(Math.round(size), 1), MOST_SIZE) } });
};

/** One step larger or smaller, by more the larger it is. */
export const stepSize = (by: 1 | -1) => {
	const tool = pixelToolOf(pixelOptions());
	if (tool?.takes.includes("size")) {
		const size = sizeOf(pixelOptions(), tool);
		setSize(tool, size + by * Math.max(1, Math.floor(size / 8)));
	}
};

export const pickTool = (id: string) => {
	const { toolId, set } = pixelOptions();
	set({ toolId: id, ...(id === PICK_ID && toolId !== PICK_ID && { toolBeforePick: toolId }) });
};

/** A color in hand, in place of the texture there was. */
export const pickColor = (of: string, shade: number) =>
	pixelOptions().set({ of, shade: Math.min(Math.max(shade, 0), SHADES - 1), texture: null });

/** The tools that have a key, by it. */
export const PIXEL_KEYS = new Map(
	TOOLS.flatMap(({ id, key }) => (key ? [[key, id] as const] : [])),
);
