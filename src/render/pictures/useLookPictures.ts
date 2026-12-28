import { FINISH_LOOKS, seenSmall } from "#/doc/finishes/finishLooks";
import type { TFinish } from "#/doc/finishes/finishSchema";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";

import { type ITilePicture, useTilePictures } from "./useTilePictures";

/** What a picture with no finishes goes by, and one whose finishes are no look's. */
export const NO_LOOK = "none";
export const OWN_LOOK = "own";

const LOOKS: { id: string; finishes: TFinish[] }[] = [
	{ id: NO_LOOK, finishes: [] },
	...FINISH_LOOKS.map(({ id, finishes }) => ({ id, finishes: seenSmall(finishes) })),
];

/**
 * Each look on the pattern in hand, small, by the look's id, and its own finishes where they're no
 * look's (`own`). With `dropsOld`, another pattern has none until its own are drawn.
 */
export const useLookPictures = (
	settings: TPatternSettings,
	size: { width: number; height: number },
	own: TFinish[] | null = null,
	dropsOld = false,
): ReadonlyMap<string, ImageBitmap> => {
	const looks = LOOKS.map(
		({ id, finishes }): ITilePicture => ({
			id,
			settings: { ...settings, finishes },
		}),
	);
	const ofOwn: ITilePicture[] = own
		? [
				{
					id: `${OWN_LOOK} ${JSON.stringify(own)}`,
					shownAs: OWN_LOOK,
					isPassing: true,
					settings: { ...settings, finishes: seenSmall(own) },
				},
			]
		: [];

	return useTilePictures(
		JSON.stringify({ ...settings, finishes: [], repeats: false }),
		size,
		[...ofOwn, ...looks],
		dropsOld,
	);
};
