import {
	MOST_SCANLINES_STROKES,
	SCANLINES_PICTURES,
	ScanlinesPictureSchema,
	ScanlinesSchema,
} from "#/doc/patterns/scanlines/scanlineSchema";
import { thousandths } from "#/lib/math";

import { type TPattern } from "../patternSchema";

import { type TScanlinesPicture } from "./scanlinePictures";
import { picturesIn, type TDealtBy, type TScanlines, type TWanted } from "./scanlinesStyles";

const MOST_LAID = 72;

/** How many ghosts show over so many pictures, each of which every ghost lays again. */
export const ghostsShownWith = (pictureCount: number) =>
	Math.max(Math.floor(MOST_LAID / Math.max(pictureCount, 1)) - 1, 0);

export type TScanlinesStroke = TScanlines["strokes"][number];

/** The strokes of a cell: somebody's own, or one of each color, or two where one hangs under another. */
export const strokesIn = ({
	colors,
	scanlines: { strokes, strokeLayout, fringeDrop },
}: Pick<TPattern, "colors" | "scanlines">): TScanlinesStroke[] => {
	if (strokes.length > 0) {
		return strokes;
	}

	const own = Math.max(colors.length - 1, 1);
	const isBeside = strokeLayout === "beside";
	const count = Math.min(own, isBeside ? MOST_SCANLINES_STROKES : 2);

	return Array.from({ length: count }, (_, i) => ({
		id: `s${i + 1}`,
		color: null,
		x: isBeside ? thousandths((i + 0.5) / count) : 0.5,
		// Of three, the one in the middle is a little wider than those beside it.
		width: thousandths(
			isBeside ? (count === 1 ? 0.62 : i % 3 === 1 ? 0.98 : 0.92) / count : 0.72 + i * 0.04,
		),
		drop: thousandths(i * fringeDrop),
		strength: 1,
	}));
};

const PICTURE_NAMES: Record<TScanlinesPicture["picture"], string> = {
	sun: "Sun",
	moon: "Moon",
	ball: "Ball",
	ring: "Ring",
	globe: "Globe",
	cross: "Cross",
	polygon: "Polygon",
	star: "Star",
	heart: "Heart",
	letter: "Letter",
	spiral: "Spiral",
	tunnel: "Tunnel",
	boxes: "Boxes",
	floor: "Floor",
	hills: "Hills",
	trace: "Trace",
	waves: "Waves",
	ramp: "Fade",
	bars: "Color bars",
	slashes: "Slashes",
	stars: "Stars",
	clock: "Clock",
	grid: "Grid",
};

export const pictureNameOf = ({ picture }: Pick<TScanlinesPicture, "picture">) =>
	PICTURE_NAMES[picture];

/** What can be added, by what its button says. */
export const SCANLINES_ADDS = SCANLINES_PICTURES.map((value) => ({
	value,
	label: PICTURE_NAMES[value],
}));

const NEW_PICTURES: Partial<Record<TScanlinesPicture["picture"], TWanted>> = {
	polygon: { count: 3, thickness: 0.3 },
	star: { count: 5, thickness: 0.4 },
	globe: { count: 7 },
	tunnel: { count: 9, size: 1.5, stretch: 1.5 },
	floor: { count: 10, size: 1.5, y: 0.6 },
	hills: { count: 3, y: 0.75, size: 0.5 },
	trace: { count: 6, size: 0.5, stretch: 2 },
	waves: { count: 4, size: 1 },
	ramp: { count: 1, size: 1 },
	bars: { count: 8, size: 1, stretch: 2 },
	slashes: { count: 6, size: 0.6, stretch: 2, angle: 28 },
	stars: { count: 5, size: 2, thickness: 0.1 },
	spiral: { count: 2, size: 1 },
	clock: { size: 0.36, hour: 12, minute: 0 },
	grid: { count: 8, size: 0.9, stretch: 1.6, strength: 0.4, thickness: 0 },
	boxes: { count: 9, size: 0.9, stretch: 1.6, angle: 30 },
};

/** One more picture, at a place or in the middle. */
export const newPicture = (settings: TDealtBy, id: string, what?: string): TScanlinesPicture => {
	const picture = SCANLINES_PICTURES.find((one) => one === what) ?? "ring";
	const count = picturesIn(settings).length;

	return ScanlinesPictureSchema.parse({
		size: 0.5,
		...NEW_PICTURES[picture],
		id,
		picture,
		// The first is in every stroke's light, and those after it take a color each.
		inks: count === 0 ? [] : [(count % 3) + 1],
	});
};

/** What's in its small picture where it's picked. */
export const PICTURED_SCANLINES = ScanlinesSchema.parse({
	dealsPictures: false,
	pictures: [{ id: "p1", picture: "cross", size: 1, thickness: 0.6, angle: 45 }],
	screenGlow: 0.1,
	halo: 0,
	edgeFade: 0,
});
