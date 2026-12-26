import { create } from "zustand";

import { keepOnHotReload } from "./hot";

/** How the interface is dressed: `pixels` is what it wears while pixels are drawn (`ui/pixelLook/`). */
export type TLook = "usual" | "pixels";

/** An icon as rows of pixels, one drawing for each size (`ui/pixelLook/iconGrids.ts`). */
export type TPixelIcons = Readonly<Record<string, readonly string[]>>;

interface ILookState {
	look: TLook;
	pixelIcons: TPixelIcons | null;
}

/** Here and not in the interface's own folder, since the canvas's chrome is dressed by it too. */
export const useLook = keepOnHotReload("look", () =>
	create<ILookState>()(() => ({ look: "usual", pixelIcons: null })),
);

/**
 * The font the canvas writes its own chrome in, at a size of the usual look. Letters made of pixels
 * have one size, or they'd fall between the page's.
 */
export const chromeFont = (size: number) =>
	useLook.getState().look === "pixels"
		? '12px "Linjal Pixels", "Inter Variable", sans-serif'
		: `${size}px Inter Variable, sans-serif`;
