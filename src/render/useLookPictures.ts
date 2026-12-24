import { useEffect, useState } from "react";

import { FINISH_LOOKS, seenSmall } from "#/doc/finishLooks";
import type { TFinish } from "#/doc/schema";
import { DEFAULT_GRID, type IPatternPicture } from "#/editor/patternLink";
import type { TPatternSettings } from "#/editor/patterns";
import { keepOnHotReload } from "#/lib/hot";

import { openVariationStudio } from "./variationStudio";
import { NotWantedError } from "./workerPool";

/** How wide each picture is drawn: twice what its tile shows it at, for a fine screen. */
const PICTURE_WIDTH = 240;

/** The part of a picture that's shown, so its cells are large enough to be told apart. */
const PART = { width: 960, height: 600 };

/** A pattern left alone this long has its looks drawn: one being changed keeps those it had. */
const REST_MS = 350;

/** What a picture with no finishes goes by. */
export const NO_LOOK = "none";

const LOOKS: { id: string; finishes: TFinish[] }[] = [
	{ id: NO_LOOK, finishes: [] },
	...FINISH_LOOKS.map(({ id, finishes }) => ({ id, finishes: seenSmall(finishes) })),
];

const PATTERNS_KEPT = 6;

/** The looks drawn this visit, by the pattern they're of, so opening the section again shows them. */
const memory = keepOnHotReload("lookPictures", () => new Map<string, Map<string, ImageBitmap>>());

const keepFor = (key: string) => {
	let kept = memory.get(key);
	if (!kept) {
		kept = new Map();
		memory.set(key, kept);
		for (const [oldKey, old] of memory) {
			if (memory.size <= PATTERNS_KEPT) {
				break;
			}
			memory.delete(oldKey);
			for (const image of old.values()) {
				image.close();
			}
		}
	}
	return kept;
};

/**
 * Each look on the pattern in hand, small, by the look's id. They're drawn away from the page, one
 * after the other; until those of a changed pattern are done, the ones before them stay.
 */
export const useLookPictures = (
	settings: TPatternSettings,
	size: { width: number; height: number },
): ReadonlyMap<string, ImageBitmap> => {
	const [shown, setShown] = useState<ReadonlyMap<string, ImageBitmap>>(new Map());
	const width = Math.min(size.width, PART.width);
	const height = Math.min(size.height, (width * PART.height) / PART.width);
	const key = JSON.stringify([{ ...settings, finishes: [], repeats: false }, width, height]);
	useEffect(() => {
		const kept = memory.get(key);
		if (kept && kept.size === LOOKS.length) {
			setShown(new Map(kept));
			return;
		}
		let studio: ReturnType<typeof openVariationStudio> | null = null;
		const timer = window.setTimeout(() => {
			// One at a time: the worker keeps the pattern itself from one look to the next.
			const opened = openVariationStudio(1);
			studio = opened;
			const pictureOf = (finishes: TFinish[]): IPatternPicture => ({
				settings: { ...settings, repeats: false, finishes },
				width,
				height,
				grid: DEFAULT_GRID,
			});
			const drawAll = LOOKS.map(async ({ id, finishes }) => {
				try {
					const { image } = await opened.draw(id, pictureOf(finishes), PICTURE_WIDTH);
					keepFor(key).set(id, image);
					setShown((now) => new Map(now).set(id, image));
				} catch (error) {
					if (!(error instanceof NotWantedError)) {
						throw error;
					}
				}
			});
			// Its worker isn't needed again until the pattern is another.
			void Promise.allSettled(drawAll).then(() => opened.close());
		}, REST_MS);
		return () => {
			window.clearTimeout(timer);
			studio?.close();
		};
	}, [key]);
	return shown;
};
