import type { IDrawnPixels } from "../drawn";
import type { ILighting, TLight } from "../light";
import type { IPaint, IPixelBox } from "../paint";
import type { TPixelFrame, TPixelLayer, TPixels } from "../schema";

/** What a layer is drawn into, and by what. */
export interface ILayerDrawing {
	into: IDrawnPixels;
	pixels: TPixels;
	frameId?: string;
	/** How far through the picture's frames it is, from 0 to 1. */
	time: number;
	light: TLight;
	/** Only this much of it. */
	box: IPixelBox;
	/** Paint that's in hand, in place of the layer's own. */
	paint?: IPaint;
}

/** One thing that stands on a layer, as it's drawn. */
export interface IStanding {
	id: string;
	/** Its image: another one when it looks different. */
	look: object | null;
	/** What's set about its light, which its image has nothing of. */
	light?: object;
	/** What of the picture it takes, and what its lamps light. */
	box: IPixelBox;
	lit: readonly IPixelBox[];
}

/** Where each column and each row of a picture is taken from in the one before; -1 for none. */
export interface IPlacesFrom {
	across: readonly number[];
	down: readonly number[];
	/** Only what shows in this frame is wanted. */
	onlyFrameId?: string;
}

/**
 * A kind of layer: everything a picture asks of one. What's optional is left out by a kind it says
 * nothing about, and a layer of a kind there's none of here is kept as it is and not drawn.
 */
export interface ILayerKind<TLayer extends TPixelLayer> {
	draw: (layer: TLayer, drawing: ILayerDrawing) => void;
	/** Puts it into a paint, over what's there, as it is before the light works on it. */
	paintInto: (
		layer: TLayer,
		into: { paint: IPaint; pixels: TPixels; frameId: string; time: number },
	) => void;
	/** Whether some of it can't be drawn yet: until then it isn't made into paint. */
	isComing?: (layer: TLayer) => boolean;
	/** Whether there's nothing on it, in any frame. */
	isEmpty: (layer: TLayer) => boolean;
	/** What in it would be dropped, in words. */
	problemsIn: (pixels: TPixels, layer: TLayer) => string[];
	/** Whether it's another picture at another time, whatever the frame has of its own. */
	movesByTime?: boolean;
	/** The one of its settings that has a part for each frame, and the part that shows in one. */
	inFrame?: {
		setting: keyof TLayer;
		partOf: (pixels: TPixels, layer: TLayer, id: string) => unknown;
	};
	/** For a layer things stand on, each drawn by itself: the setting that lists them, and what's drawn of each. */
	standing?: {
		setting: keyof TLayer;
		of: (
			layer: TLayer,
			as: { pixels: TPixels; frameId: string; time: number },
		) => readonly IStanding[];
	};
	/** The lamps it brings: a street lamp lights the ground under it. */
	lampsOf?: (layer: TLayer, pixels: TPixels, frameId?: string) => ILighting["lights"];
	/** The picture gets other frames, or the same in another order. */
	withFrames?: (pixels: TPixels, layer: TLayer, frames: readonly TPixelFrame[]) => TLayer;
	/** The picture gets another size: what it holds pixel by pixel, taken from the one before. */
	withPlacesFrom?: (pixels: TPixels, layer: TLayer, from: IPlacesFrom) => TLayer;
	/** What stands at a place, moved so far. */
	moved?: (layer: TLayer, across: number, down: number) => TLayer;
	/** What stands at a place, with the picture so many times as wide and as tall. */
	scaled?: (layer: TLayer, byX: number, byY: number) => TLayer;
}
