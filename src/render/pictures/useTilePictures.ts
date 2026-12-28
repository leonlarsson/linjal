import { useLayoutEffect, useState } from "react";

import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { DEFAULT_GRID } from "#/editor/patterns/patternLink";
import { keepOnHotReload } from "#/lib/hot";

import { NotWantedError } from "../workers/workerPool";

import { openVariationStudio } from "./variationStudio";

/** How wide each picture is drawn: twice what its tile shows it at, for a fine screen. */
const PICTURE_WIDTH = 240;

/** The part of a picture that's shown, so its cells are large enough to be told apart. */
const PART = { width: 960, height: 600 };

/** A pattern left alone this long has its pictures drawn: one being changed keeps those it had. */
const REST_MS = 350;

/** Where nothing is shown meanwhile, it's waited for less. */
const SHORT_REST_MS = 120;

const PATTERNS_KEPT = 4;

/** Those drawn this visit, by the pattern they're of, so opening them again shows them. */
const memory = keepOnHotReload("tilePictures", () => new Map<string, Map<string, ImageBitmap>>());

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

const NONE: ReadonlyMap<string, ImageBitmap> = new Map();

export interface ITilePicture {
	/** What's in it, told apart from every other of the same pattern. */
	id: string;
	/** What the page asks for it by, where that isn't its id. */
	shownAs?: string;
	settings: TPatternSettings;
	/** One of many a slider goes through: only the last of those of its name is kept. */
	isPassing?: boolean;
}

/**
 * Small pictures of a pattern, each with something done to it, for the tiles that offer that. They're
 * drawn away from the page, one after the other; until those of a changed pattern are done, the ones
 * before them stay, unless `dropsOld`. `of` says which pattern they're of.
 */
export const useTilePictures = (
	of: string,
	size: { width: number; height: number },
	wanted: ITilePicture[],
	dropsOld = false,
): ReadonlyMap<string, ImageBitmap> => {
	const [shown, setShown] = useState({ key: "", pictures: NONE });
	const width = Math.min(size.width, PART.width);
	const height = Math.min(size.height, (width * PART.height) / PART.width);
	const key = `${of} ${width} ${height}`;
	const ids = wanted.map(({ id }) => id).join("\n");
	// Before the page is drawn, so those kept from before never show as missing first.
	useLayoutEffect(() => {
		const show = (ready: [string, ImageBitmap][]) =>
			setShown((now) => ({
				key,
				pictures: new Map([...(dropsOld && now.key !== key ? NONE : now.pictures), ...ready]),
			}));
		const kept = memory.get(key);
		const nameOf = ({ id, shownAs = id }: ITilePicture) => shownAs;
		const missing = wanted.filter(({ id }) => !kept?.has(id));
		// Those drawn before are shown at once, also where the section was closed halfway through them.
		// What's missing keeps the picture it had until its own is drawn.
		const ready = wanted.flatMap((one): [string, ImageBitmap][] => {
			const image = kept?.get(one.id);

			return image ? [[nameOf(one), image]] : [];
		});

		if (ready.length > 0) {
			show(ready);
		}

		if (missing.length === 0) {
			return;
		}

		let studio: ReturnType<typeof openVariationStudio> | null = null;
		const timer = window.setTimeout(
			() => {
				// One at a time: the worker keeps the pattern itself from one to the next.
				const opened = openVariationStudio(1);
				studio = opened;
				const drawAll = missing.map(async (one) => {
					const picture = {
						settings: { ...one.settings, repeats: false },
						width,
						height,
						grid: DEFAULT_GRID,
					};

					try {
						const { image } = await opened.draw(one.id, picture, PICTURE_WIDTH);
						const pictures = keepFor(key);

						if (one.isPassing) {
							for (const old of [...pictures.keys()]) {
								if (old.startsWith(`${nameOf(one)} `)) {
									pictures.delete(old);
								}
							}
						}

						pictures.set(one.id, image);
						show([[nameOf(one), image]]);
					} catch (error) {
						if (!(error instanceof NotWantedError)) {
							throw error;
						}
					}
				});
				// Its worker isn't needed again until the pattern is another.
				void Promise.allSettled(drawAll).then(() => opened.close());
			},
			dropsOld ? SHORT_REST_MS : REST_MS,
		);

		return () => {
			window.clearTimeout(timer);
			studio?.close();
		};
	}, [key, ids]);

	return dropsOld && shown.key !== key ? NONE : shown.pictures;
};
