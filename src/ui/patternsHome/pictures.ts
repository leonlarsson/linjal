import type { TPatternKind } from "#/doc/patterns";
import { homeColorSets, OFFERED, offeredPicture } from "#/editor/patternsHome";
import { colorSetKey } from "#/render/usePatternPieces";

/** The ready-made pictures, by `scripts/bake-start-page.mjs` unless it says otherwise. */
const FILES = import.meta.glob<string>("./pictures/*/*.webp", { eager: true, import: "default" });

const fileOf = (path: string) => FILES[`./pictures/${path}.webp`];

export const kindPictureOf = (kind: TPatternKind) => fileOf(`kinds/${kind}`);

/** One of the pages in Play with patterns, by `scripts/bake-previews.mjs`. */
export const playPictureOf = (id: string) => fileOf(`play/${id}`);

/** The pattern a newcomer is offered, for a narrow screen and for a wide one, by their widths. */
export const OFFERED_FILES = [
	{ width: 1200, src: fileOf(`offered/${OFFERED.kind}-narrow`) },
	{ width: 1920, src: fileOf(`offered/${OFFERED.kind}`) },
];

/** That pattern in each set of colors there is to press, by the set's key. */
export const offeredInColors = () => {
	const { settings } = offeredPicture();
	return new Map(
		homeColorSets(settings, settings.colors).map((set, index) => [
			colorSetKey(set),
			fileOf(`colors/${index}`),
		]),
	);
};
