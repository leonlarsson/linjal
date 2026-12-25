import { useEffect } from "react";

import { patternToLink } from "#/editor/patternLink";
import { homeColorSets } from "#/editor/patternsHome";
import {
	type IKeptLook,
	keepLookOfPattern,
	keepLookOfVisit,
	readLookOfPattern,
} from "#/lib/keptLook";

import { stripOf } from "./ColorStrip";
import type { TInHand } from "./useInHand";
import type { IHung } from "./usePrint";

/**
 * Enough to know a pattern by until it's drawn: the first of these that's few enough letters, of
 * the five million a browser keeps for a site. A pattern of a great many fine lines comes to more:
 * then only the page's colors are kept.
 */
const COPIES = [
	{ width: 640, quality: 0.7 },
	{ width: 480, quality: 0.5 },
];
const MOST_LETTERS = 110_000;

/** Once it has been as it is this long, so it's written once and not after each press. */
const REST_MS = 700;

const readAsAddress = (blob: Blob) =>
	new Promise<string>((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => resolve(String(reader.result));
		reader.onerror = () => reject(reader.error);
		reader.readAsDataURL(blob);
	});

/** A small copy of a picture as an address that holds all of it, or "" where it takes too much. */
const copyOf = async (image: ImageBitmap): Promise<string> => {
	for (const { width, quality } of COPIES) {
		const canvas = document.createElement("canvas");
		canvas.width = Math.min(width, image.width);
		canvas.height = Math.round((canvas.width / image.width) * image.height);
		const context = canvas.getContext("2d");
		if (!context) {
			return "";
		}
		context.imageSmoothingQuality = "high";
		context.drawImage(image, 0, 0, canvas.width, canvas.height);
		const blob = await new Promise<Blob | null>((resolve) => {
			canvas.toBlob(resolve, "image/webp", quality);
		});
		// A browser that can't write that gives a PNG, which is many times the size.
		if (blob?.type === "image/webp" && blob.size * 1.4 < MOST_LETTERS) {
			return readAsAddress(blob);
		}
	}
	return "";
};

interface ILookShown extends Pick<IKeptLook, "paint" | "sets"> {
	hung: IHung | null;
	/** What's in hand as it's drawn, or null while it isn't. */
	drawn: ImageBitmap | null;
	wall: string;
}

/**
 * Keeps how the page looks, for its first paint the next time it's loaded (`lib/keptLook.ts`): with
 * the pattern in hand, or for the visit where that's still the print it began on.
 */
export const useLookKept = (hand: TInHand, { hung, drawn, wall, paint, sets }: ILookShown) => {
	const { picture, isKnown, isKept } = hand;
	const files = hung?.files ?? "";
	useEffect(() => {
		if (!isKnown || (!files && !drawn)) {
			return;
		}
		const isGrid = picture.grid.enabled;
		if (!isKept) {
			if (hung) {
				keepLookOfVisit({ print: hung.print.id, look: { files, copy: "", paint, isGrid, sets } });
			}
			return;
		}
		let isDropped = false;
		const keep = async () => {
			const of = patternToLink(picture);
			const before = readLookOfPattern(of);
			const copy = files || !drawn ? "" : before?.copy || (await copyOf(drawn));
			if (!isDropped) {
				const { settings } = picture;
				keepLookOfPattern({
					of,
					look: { files, copy, paint, isGrid, sets },
					setsInNewTab: stripOf(homeColorSets(settings, hand.shownColors), hand.shownColors, wall),
				});
			}
		};
		const timer = window.setTimeout(() => void keep(), REST_MS);
		return () => {
			isDropped = true;
			window.clearTimeout(timer);
		};
	}, [picture, files, drawn, wall, isKnown, isKept]);
};
