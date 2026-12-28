import { type IDrawGroup, type IDrawItem } from "../display/drawList";
import type { TPath } from "../geometry/path";
import type { IPixelsPaint } from "../look/paint";

import { hexOf, type IPixelPicture, NOTHING } from "./draw";

/**
 * Pixel pictures as plain lines, for what draws from paths (SVG, a PDF's inks, what's worked out of a
 * drawing's colors): a color at a time, each the rows it fills as level lines one pixel wide.
 */

interface IRowsOfColor {
	color: string;
	/** In the picture's own pixels: from, to, and how far down their middle is. */
	rows: Float32Array;
}

const rowsByPicture = new WeakMap<IPixelPicture, IRowsOfColor[]>();

/** The rows each color of a picture fills. */
export const rowsOfPicture = (picture: IPixelPicture): IRowsOfColor[] => {
	const known = rowsByPicture.get(picture);

	if (known) {
		return known;
	}

	const { width, height, at, table } = picture;
	const byColor = new Map<string, number[]>();

	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; ) {
			const value = at[y * width + x];
			const from = x;

			while (x < width && at[y * width + x] === value) {
				x++;
			}

			if (value !== NOTHING) {
				const color = hexOf(table, value);
				const rows = byColor.get(color) ?? [];
				rows.push(from, x, y + 0.5);
				byColor.set(color, rows);
			}
		}
	}

	const made = [...byColor].map(([color, rows]) => ({ color, rows: Float32Array.from(rows) }));
	rowsByPicture.set(picture, made);

	return made;
};

/** The same item in the same place gives the same paths, so what follows a path from frame to frame can. */
const placed = new WeakMap<IPixelPicture, Map<string, { color: string; path: TPath }[]>>();

const pathsOf = ({ picture, x, y, width, height }: IPixelsPaint) => {
	const byPlace = placed.get(picture) ?? new Map<string, { color: string; path: TPath }[]>();
	placed.set(picture, byPlace);
	const key = [x, y, width, height].join();
	let paths = byPlace.get(key);

	if (!paths) {
		const [across, down] = [width / picture.width, height / picture.height];
		paths = rowsOfPicture(picture).map(({ color, rows }) => ({
			color,
			path: [
				["R", rows.map((value, i) => (i % 3 === 2 ? y + value * down : x + value * across)), true],
			],
		}));
		byPlace.set(key, paths);
	}

	return paths;
};

const flatItems = (item: IDrawItem, paint: IPixelsPaint): IDrawItem[] =>
	pathsOf(paint).map(({ color, path }) => ({
		path,
		matrix: item.matrix,
		isCrisp: true,
		stroke: {
			paint: { kind: "solid", color },
			width: paint.height / paint.picture.height,
			cap: "butt",
			join: "miter",
			dash: null,
			dashOffset: 0,
		},
		...(!paint.isWhole && { clip: item.path }),
	}));

/** Draw groups with every pixel picture as plain lines; the same ones where there's none. */
export const withFlatPixels = <T extends IDrawGroup>(groups: T[]): T[] =>
	groups.some(({ items }) => items.some(({ fill }) => fill?.paint.kind === "pixels"))
		? groups.map((group) => ({
				...group,
				items: group.items.flatMap((item) =>
					item.fill?.paint.kind === "pixels" ? flatItems(item, item.fill.paint) : [item],
				),
			}))
		: groups;
