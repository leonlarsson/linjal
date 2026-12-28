import type { TVec } from "#/lib/math";

import { freshTopologyOf } from "../geometry/topology";
import { makeEdge, makePoint } from "../makers";
import { numberedIds } from "../patterns/shared/parts";
import { type TEdge, type TPoint, type TShape } from "../schema/shape";

import { hexOf, type IPixelPicture, NOTHING } from "./draw";

/**
 * A pixel picture as one shape of points and edges: each patch of a color is a surface of its own, so it
 * can be filled, moved by its corners and animated as any drawing can. Neighbors share their edges, which
 * is what keeps gaps from showing between them.
 */

/** The most edges made: past that the editor would be slow with it. */
export const MOST_SIDES = 12_000;

/** What a place shows, by its color; -1 for nothing, and outside. Two values can look the same. */
const colorsAt = ({ width, height, at, table }: IPixelPicture) => {
	const colors: string[] = [];
	const numbers = new Map<string, number>();
	const byValue = new Map<number, number>([[NOTHING, -1]]);
	const placed = Int32Array.from(at, (value) => {
		let number = byValue.get(value);

		if (number === undefined) {
			const color = hexOf(table, value);
			number = numbers.get(color) ?? colors.length;

			if (number === colors.length) {
				numbers.set(color, number);
				colors.push(color);
			}

			byValue.set(value, number);
		}

		return number;
	});

	return {
		colors,
		colorAt: (x: number, y: number) =>
			x >= 0 && y >= 0 && x < width && y < height ? placed[y * width + x] : -1,
	};
};

/** The points, edges and surfaces a picture is made of, across a box; null when there are too many, or nothing. */
export const outlinesOfPicture = (
	picture: IPixelPicture,
	box: { minX: number; minY: number; width: number; height: number },
): Pick<TShape, "points" | "edges" | "surfaces"> | null => {
	const { width, height } = picture;
	const { colors, colorAt } = colorsAt(picture);
	const idOf = numberedIds("p");
	const points: TPoint[] = [];
	const edges: TEdge[] = [];
	const placeOf = new Map<string, TVec>();
	/** The last point on the line that comes from the left, and on each that comes from above. */
	let fromLeft: TPoint | null = null;
	const fromAbove = new Array<TPoint | null>(width + 1).fill(null);
	const join = (a: TPoint | null, b: TPoint) => {
		if (a) {
			edges.push({ ...makeEdge(a.id, b.id), id: idOf() });
		}
	};

	for (let y = 0; y <= height; y++) {
		fromLeft = null;

		for (let x = 0; x <= width; x++) {
			const [a, b] = [colorAt(x - 1, y - 1), colorAt(x, y - 1)];
			const [c, d] = [colorAt(x - 1, y), colorAt(x, y)];
			const [up, down, left, right] = [a !== b, c !== d, a !== c, b !== d];
			const isPoint =
				(up || down || left || right) &&
				!(up && down && !left && !right) &&
				!(left && right && !up && !down);

			if (!isPoint) {
				continue;
			}

			const point = {
				...makePoint([box.minX + (x * box.width) / width, box.minY + (y * box.height) / height]),
				id: idOf(),
			};
			points.push(point);
			placeOf.set(point.id, [x, y]);
			join(left ? fromLeft : null, point);
			join(up ? fromAbove[x] : null, point);
			fromLeft = right ? point : null;
			fromAbove[x] = down ? point : null;
		}

		if (edges.length > MOST_SIDES) {
			return null;
		}
	}

	const surfaces: TShape["surfaces"] = {};

	for (const { key, boundary } of freshTopologyOf({ points, edges }).surfaces) {
		// Which side of its outline it's on is by which way round that goes.
		let area = 0;

		for (const { from, to } of boundary) {
			const [[ax, ay], [bx, by]] = [placeOf.get(from) ?? [0, 0], placeOf.get(to) ?? [0, 0]];
			area += ax * by - bx * ay;
		}

		const [ax, ay] = placeOf.get(boundary[0].from) ?? [0, 0];
		const [bx, by] = placeOf.get(boundary[0].to) ?? [0, 0];
		const turn = Math.sign(area);
		const [dx, dy] = [Math.sign(bx - ax), Math.sign(by - ay)];
		// Half a pixel along the first of its edges, and half a pixel in from there.
		const color = colorAt(
			Math.floor(ax + (dx - dy * turn) / 2),
			Math.floor(ay + (dy + dx * turn) / 2),
		);
		surfaces[key] = color < 0 ? null : { kind: "solid", color: colors[color] };
	}

	return edges.length > 0 ? { points, edges, surfaces } : null;
};
