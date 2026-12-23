import { flattenCurve, isInsidePolygons } from "#/doc/bezier";
import type { IDisplayList, IDrawItem } from "#/doc/displayList";
import { markPath, type TPath } from "#/doc/path";
import { applyMatrix, type IBounds, invert, type TMatrix, type TVec } from "#/lib/math";

/** For tests: what a display list shows at a place, worked out without a canvas to draw it on. */

/** One subpath as straight pieces, and the box round it, which says at once that most are elsewhere. */
interface ILine {
	points: TVec[];
	box: IBounds;
}

const lineOf = (points: TVec[]): ILine => {
	const box = {
		minX: Number.POSITIVE_INFINITY,
		minY: Number.POSITIVE_INFINITY,
		maxX: Number.NEGATIVE_INFINITY,
		maxY: Number.NEGATIVE_INFINITY,
	};
	for (const [x, y] of points) {
		box.minX = Math.min(box.minX, x);
		box.minY = Math.min(box.minY, y);
		box.maxX = Math.max(box.maxX, x);
		box.maxY = Math.max(box.maxY, y);
	}
	return { points, box };
};

/** A path's subpaths, in its own space. */
const flattened = (path: TPath): TVec[][] => {
	const lines: TVec[][] = [];
	for (const piece of path) {
		const line = lines[lines.length - 1];
		if (piece[0] === "M") {
			lines.push([[piece[1], piece[2]]]);
		} else if (piece[0] === "L") {
			line.push([piece[1], piece[2]]);
		} else if (piece[0] === "C") {
			const [, x1, y1, x2, y2, x, y] = piece;
			line.push(...flattenCurve([line[line.length - 1], [x1, y1], [x2, y2], [x, y]], 8).slice(1));
		} else if (piece[0] === "Z") {
			line.push(line[0]);
		} else if (piece[0] === "O") {
			const [, x, y, r] = piece;
			lines.push(
				Array.from({ length: 33 }, (_, at): TVec => {
					const turn = (at / 32) * Math.PI * 2;
					return [x + Math.cos(turn) * r, y + Math.sin(turn) * r];
				}),
			);
		} else {
			const [, mark, size, middles] = piece;
			for (let at = 0; at < middles.length; at += 2) {
				lines.push(...flattened(markPath(mark, middles[at], middles[at + 1], size)));
			}
		}
	}
	return lines;
};

const outlines = new WeakMap<TPath, ILine[]>();

/** Kept: the same outline is drawn many times over. */
const outlineOf = (path: TPath): ILine[] => {
	const known = outlines.get(path) ?? flattened(path).map(lineOf);
	outlines.set(path, known);
	return known;
};

const isInBox = ({ minX, minY, maxX, maxY }: IBounds, [x, y]: TVec, by = 0) =>
	x >= minX - by && x <= maxX + by && y >= minY - by && y <= maxY + by;

const isIn = (path: TPath, at: TVec) =>
	isInsidePolygons(
		outlineOf(path).flatMap(({ points, box }) => (isInBox(box, at) ? [points] : [])),
		at,
	);

/** Whether a line this far to either side of a path covers a place. */
const isNear = (path: TPath, [x, y]: TVec, reach: number) =>
	outlineOf(path).some(({ points, box }) => {
		if (!isInBox(box, [x, y], reach)) {
			return false;
		}
		for (let i = 1; i < points.length; i++) {
			const [ax, ay] = points[i - 1];
			const [dx, dy] = [points[i][0] - ax, points[i][1] - ay];
			const long = dx * dx + dy * dy;
			const share = long > 0 ? Math.min(Math.max(((x - ax) * dx + (y - ay) * dy) / long, 0), 1) : 0;
			if ((ax + dx * share - x) ** 2 + (ay + dy * share - y) ** 2 <= reach * reach) {
				return true;
			}
		}
		return false;
	});

/** The color an item covers a place with, or null when it leaves it as it was. */
const colorOfItem = (
	{ path, fill, stroke, clip }: IDrawItem,
	back: TMatrix,
	at: TVec,
): string | null => {
	const own = applyMatrix(back, at);
	if (clip && !isIn(clip, own)) {
		return null;
	}
	if (stroke?.paint.kind === "solid" && isNear(path, own, stroke.width / 2)) {
		return stroke.paint.color;
	}
	return fill?.paint.kind === "solid" && isIn(path, own) ? fill.paint.color : null;
};

/** Says the color a list shows at any place on the page: that of the last thing drawn there. */
export const colorsOf = ({ backdrop, groups }: IDisplayList) => {
	const drawn = [{ items: backdrop, clips: undefined }, ...groups].reverse().map((group) => ({
		clips: group.clips,
		items: [...group.items].reverse().map((item) => ({ item, back: invert(item.matrix) })),
	}));
	return (at: TVec): string | null => {
		for (const { clips, items } of drawn) {
			if (clips && !clips.every((clip) => isIn(clip, at))) {
				continue;
			}
			for (const { item, back } of items) {
				const color = colorOfItem(item, back, at);
				if (color) {
					return color;
				}
			}
		}
		return null;
	};
};

/** Places along the outlines a list draws, evenly spread, each with the way straight across there. */
export const edgesOf = ({ groups }: IDisplayList, count: number) => {
	const pieces = groups.flatMap(({ items }) =>
		items.flatMap(({ path, matrix }) =>
			outlineOf(path).flatMap(({ points }) => {
				const placed = points.map((one) => applyMatrix(matrix, one));
				return placed.slice(1).map((to, i) => ({ from: placed[i], to }));
			}),
		),
	);
	const lengths = pieces.map(({ from, to }) => Math.hypot(to[0] - from[0], to[1] - from[1]));
	const whole = lengths.reduce((sum, length) => sum + length, 0);
	const places: { at: TVec; across: TVec }[] = [];
	let passed = 0;
	for (const [i, { from, to }] of pieces.entries()) {
		const next = () => ((places.length + 0.5) * whole) / count;
		while (places.length < count && next() <= passed + lengths[i]) {
			const share = (next() - passed) / lengths[i];
			const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
			places.push({
				at: [from[0] + dx * share, from[1] + dy * share],
				across: [-dy / lengths[i], dx / lengths[i]],
			});
		}
		passed += lengths[i];
	}
	return places;
};
