import type { ISize } from "#/doc/artboard";
import { newDoc } from "#/doc/makers";

import { openPatternDialog, randomPatternSettings } from "../commands/patterns";
import { pickFilesToImport, startFromFiles } from "../importing";
import { enterPixels } from "../pixels/pictures";

import { startDoc } from "./persistence";

/**
 * The ways a document starts that the start page and File → New share. Each leaves what's open in
 * its slot, so nothing asks first.
 */

export interface IArtboardSize extends ISize {
	id: string;
	/** What it's for, in a word. */
	name: string;
	/** Asked for most: it has a place of its own on the start page. */
	isUsual?: boolean;
}

/** Blank artboards, by what they're for: another one is another entry. */
export const ARTBOARD_SIZES: IArtboardSize[] = [
	{ id: "sprite", name: "Sprite", width: 64, height: 64 },
	{ id: "logo", name: "Logo", width: 512, height: 512 },
	{ id: "post", name: "Post", width: 1080, height: 1080, isUsual: true },
	{ id: "video", name: "Video", width: 1280, height: 720, isUsual: true },
	{ id: "phone", name: "Phone", width: 1080, height: 1920, isUsual: true },
	{ id: "desktop", name: "Desktop", width: 1920, height: 1080, isUsual: true },
	{ id: "4k", name: "4K", width: 3840, height: 2160 },
];

/** The size of a new document when nothing is said about it. */
export const FIRST_SIZE: ISize = { width: 512, height: 512 };

/** The largest artboard side offered: beyond it a canvas gets too big to draw. */
export const MAX_SIDE = 8192;

export const sizeWords = ({ width, height }: ISize) => `${width} × ${height}`;

/** A blank document on an artboard of a size. */
export const startBlank = ({ width, height }: ISize) =>
	void startDoc(newDoc({ name: "Untitled", width, height }), { isFresh: true });

/** What there is to draw pixels on to begin with: 320 × 180 of them, four px each. */
const PIXELS_ARTBOARD = { width: 1280, height: 720 };

/** A blank document with the pixel tools in hand: taken first, since the address follows them. */
export const startPixels = () => {
	enterPixels();

	return startDoc(newDoc({ name: "Untitled", ...PIXELS_ARTBOARD }), {
		isFresh: true,
		then: () => enterPixels(),
	});
};

/**
 * A blank artboard with the generator open on a pattern at random: Randomize throws another, Add
 * keeps it.
 */
export const startPattern = ({ width, height }: ISize) =>
	void startDoc(newDoc({ name: "Pattern", width, height }), {
		isFresh: true,
		then: () => openPatternDialog("artboard", randomPatternSettings()),
	});

/** Asks for SVGs or PDFs and puts them on an artboard of their own; what's open stays as it is. */
export const startFromImport = () => pickFilesToImport(startFromFiles);
