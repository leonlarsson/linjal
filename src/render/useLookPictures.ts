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

/** What a picture with no finishes goes by, and one whose finishes are no look's. */
export const NO_LOOK = "none";
export const OWN_LOOK = "own";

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
 * Each look on the pattern in hand, small, by the look's id, and its own finishes where they're no
 * look's (`own`). They're drawn away from the page, one
 * after the other; until those of a changed pattern are done, the ones before them stay.
 */
export const useLookPictures = (
	settings: TPatternSettings,
	size: { width: number; height: number },
	own: TFinish[] | null = null,
): ReadonlyMap<string, ImageBitmap> => {
	const [shown, setShown] = useState<ReadonlyMap<string, ImageBitmap>>(new Map());
	const width = Math.min(size.width, PART.width);
	const height = Math.min(size.height, (width * PART.height) / PART.width);
	const key = JSON.stringify([{ ...settings, finishes: [], repeats: false }, width, height]);
	const ownKey = own && `${OWN_LOOK} ${JSON.stringify(own)}`;
	useEffect(() => {
		const kept = memory.get(key);
		/** As the page asks for them: finishes of someone's own by one name, whatever they are. */
		const named = (pictures: Map<string, ImageBitmap>) => {
			const ownPicture = ownKey && pictures.get(ownKey);
			return ownPicture ? new Map(pictures).set(OWN_LOOK, ownPicture) : new Map(pictures);
		};
		const missing = [
			...(own && ownKey ? [{ id: ownKey, finishes: seenSmall(own) }] : []),
			...LOOKS,
		].filter(({ id }) => !kept?.has(id));
		// Until its own are drawn, those shown before stay.
		if (kept && missing.every(({ id }) => id === ownKey)) {
			setShown((now) => {
				const before = now.get(OWN_LOOK);
				const next = named(kept);
				return before && ownKey && !next.has(OWN_LOOK) ? next.set(OWN_LOOK, before) : next;
			});
		}
		if (missing.length === 0) {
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
			const drawAll = missing.map(async ({ id, finishes }) => {
				try {
					const { image } = await opened.draw(id, pictureOf(finishes), PICTURE_WIDTH);
					const pictures = keepFor(key);
					pictures.set(id, image);
					if (id === ownKey) {
						// A slider goes through many: only the last is worth keeping.
						for (const old of [...pictures.keys()]) {
							if (old.startsWith(`${OWN_LOOK} `) && old !== id) {
								pictures.delete(old);
							}
						}
					}
					setShown((now) => new Map(now).set(id === ownKey ? OWN_LOOK : id, image));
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
	}, [key, ownKey]);
	return shown;
};
