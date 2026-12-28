import { type TPath } from "../geometry/path";
import { type TEdge, type TShape } from "../schema/shape";

/** Fewer lines than this are drawn as any others are. */
const FEWEST_ROWS = 24;

/** This many are worth packing though none lies right under another. */
const MANY_ROWS = 400;

/**
 * Kept by the lines they're of: a moving picture hands on those that stay as they are, and what's
 * the very same path is traced once.
 */
const keptRows = new WeakMap<
	TEdge[],
	{ points: TShape["points"]; width: number; path: TPath | null }
>();

const rowsAt = (points: TShape["points"], edges: TEdge[], width: number): TPath | null => {
	const rows = new Float32Array(edges.length * 3);
	let meets = false;

	for (let i = 0; i < edges.length; i++) {
		const edge = edges[i];
		const [a, b] = [points[i * 2], points[i * 2 + 1]];

		if (
			edge.a !== a.id ||
			edge.b !== b.id ||
			a.y !== b.y ||
			edge.handleA ||
			edge.handleB ||
			edge.isHidden ||
			edge.color !== null ||
			edge.width !== null
		) {
			return null;
		}

		meets ||= i > 0 && Math.abs(a.y - rows[i * 3 - 1] - width) < 1e-3;
		rows[i * 3] = a.x;
		rows[i * 3 + 1] = b.x;
		rows[i * 3 + 2] = a.y;
	}

	return meets || edges.length >= MANY_ROWS ? [["R", rows, meets]] : null;
};

/**
 * A shape that's nothing but level lines, each with two points of its own, some right under others
 * as pixel art's rows are, or very many of them: where each starts, ends and lies, in one array, or null for any other
 * shape. A moving picture keeps every frame it has made, and tens of thousands of lines weigh a
 * tenth as much so.
 */
export const rowsOf = ({ points, edges, stroke }: TShape): TPath | null => {
	if (
		edges.length < FEWEST_ROWS ||
		points.length !== edges.length * 2 ||
		!stroke.enabled ||
		stroke.width <= 0 ||
		stroke.cap !== "butt" ||
		stroke.trimStart > 0 ||
		stroke.trimEnd < 1 ||
		stroke.dashLength > 0 ||
		stroke.widthProfile.length > 0
	) {
		return null;
	}

	const known = keptRows.get(edges);

	if (known && known.points === points && known.width === stroke.width) {
		return known.path;
	}

	const path = rowsAt(points, edges, stroke.width);
	keptRows.set(edges, { points, width: stroke.width, path });

	return path;
};
