import { useEffect } from "react";

import { type IPatternPicture, patternToLink } from "#/editor/patternLink";
import { type IKeptPicture, keepPicture, readKeptPicture } from "#/lib/keptPicture";

/** A picture as drawn, or the address of a ready-made one. */
type TShownPicture = ImageBitmap | string;

interface IPictureShown extends Pick<IKeptPicture, "fills" | "isGrid" | "setInUse"> {
	picture: IPatternPicture;
	/** All of it; null while it's being drawn, or where it isn't the visitor's to keep. */
	image: TShownPicture | null;
	sets: [key: string, image: TShownPicture | undefined][];
}

/** How small they're written: the first that's few enough letters, or none. */
interface IWrittenSize {
	width: number;
	quality: number;
}

/**
 * Enough to know it by until it's drawn, and some 200,000 letters at the most in all, of the five
 * million a browser keeps for a site. A pattern of a great many fine lines comes to more: there's
 * no picture of that.
 */
const WHOLE = {
	sizes: [
		{ width: 800, quality: 0.7 },
		{ width: 640, quality: 0.5 },
	],
	mostLetters: 90_000,
};
const IN_SET = { sizes: [{ width: 120, quality: 0.7 }], mostLetters: 10_000 };

/** Once everything shown has rested this long, so it's written once and not after each picture. */
const REST_MS = 400;

/** A file as an address that holds all of it. */
export const readAsAddress = (blob: Blob) =>
	new Promise<string>((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => resolve(String(reader.result));
		reader.onerror = () => reject(reader.error);
		reader.readAsDataURL(blob);
	});

/** A picture as an address that holds all of it, or "" where it takes too much. */
const addressOf = async (
	image: TShownPicture | undefined,
	{ sizes, mostLetters }: { sizes: IWrittenSize[]; mostLetters: number },
): Promise<string> => {
	if (typeof image === "string") {
		return image;
	}
	// One let go of since has no size.
	for (const { width, quality } of image?.width ? sizes : []) {
		const canvas = document.createElement("canvas");
		canvas.width = Math.min(width, image?.width ?? 0);
		canvas.height = Math.round((canvas.width / (image?.width ?? 1)) * (image?.height ?? 0));
		const context = canvas.getContext("2d");
		if (!image || !context) {
			return "";
		}
		context.imageSmoothingQuality = "high";
		context.drawImage(image, 0, 0, canvas.width, canvas.height);
		const blob = await new Promise<Blob | null>((resolve) => {
			canvas.toBlob(resolve, "image/webp", quality);
		});
		// A browser that can't write that gives a PNG, which is many times the size.
		if (blob?.type === "image/webp" && blob.size * 1.4 < mostLetters) {
			return readAsAddress(blob);
		}
	}
	return "";
};

/**
 * Keeps small pictures of the pattern in hand as it's shown (`lib/keptPicture.ts`), so the page has
 * them in its first paint the next time it's loaded.
 */
export const usePictureKept = ({
	picture,
	image,
	sets,
	fills,
	isGrid,
	setInUse,
}: IPictureShown) => {
	useEffect(() => {
		if (!image) {
			return;
		}
		let isDropped = false;
		const keep = async () => {
			const of = patternToLink(picture);
			const kept = readKeptPicture(of);
			const isAsKept =
				kept?.setInUse === setInUse &&
				kept.sets.length === sets.length &&
				sets.every(([key, one], place) => {
					const [keptKey, src] = kept.sets[place];
					return key === keptKey && (src !== "" || !one);
				});
			if (isAsKept) {
				return;
			}
			const address = await addressOf(image, WHOLE);
			const inSets = await Promise.all(
				sets.map(
					async ([key, one]): Promise<[string, string]> => [key, await addressOf(one, IN_SET)],
				),
			);
			if (!isDropped && address) {
				keepPicture({ of, picture: address, fills, isGrid, setInUse, sets: inSets });
			}
		};
		const timer = window.setTimeout(() => void keep(), REST_MS);
		return () => {
			isDropped = true;
			window.clearTimeout(timer);
		};
	}, [picture, image, setInUse, sets.map(([key, one]) => [key, !!one]).join()]);
};
