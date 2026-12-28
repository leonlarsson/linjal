import { TAU, type TVec } from "#/lib/math";

/**
 * Icons made from a seed, for the Nu Industrial pattern.
 * They're loops in a square from -1 to 1, cut apart like a stencil's.
 * Loops of one icon never cross, which is what lets a whole sheet of them be one shape.
 */

/** A corner of a loop, with how far its curve's handles reach from it, where it has any. */
export interface INode {
	at: TVec;
	out?: TVec;
	into?: TVec;
}

/** A closed outline; a hole is cut out of what's round it. */
export interface ILoop {
	nodes: INode[];
	isHole: boolean;
}

export type TRandom = () => number;

export const loopOf = (corners: TVec[], isHole = false): ILoop => ({
	nodes: corners.map((at) => ({ at })),
	isHole,
});

export const boxLoop = (x: number, y: number, width: number, height: number, isHole = false) =>
	loopOf(
		[
			[x, y],
			[x + width, y],
			[x + width, y + height],
			[x, y + height],
		],
		isHole,
	);

/** A box with its corners cut off, those of `which` alone (from the top left, clockwise). */
export const cutBoxLoop = (
	x: number,
	y: number,
	width: number,
	height: number,
	cut: number,
	which = [true, true, true, true],
	isHole = false,
) => {
	const c = Math.min(cut, width / 2, height / 2);
	const corners: [TVec, TVec, TVec][] = [
		[
			[x, y + c],
			[x + c, y],
			[x, y],
		],
		[
			[x + width - c, y],
			[x + width, y + c],
			[x + width, y],
		],
		[
			[x + width, y + height - c],
			[x + width - c, y + height],
			[x + width, y + height],
		],
		[
			[x + c, y + height],
			[x, y + height - c],
			[x, y + height],
		],
	];

	return loopOf(
		corners.flatMap(([from, to, corner], i) => (which[i] && c > 0 ? [from, to] : [corner])),
		isHole,
	);
};

/** How far a curve's handles reach for an arc this long, as a share of its radius. */
const handleOf = (sweep: number) => (4 / 3) * Math.tan(sweep / 4);

export const arcNodes = ([x, y]: TVec, radius: number, from: number, to: number): INode[] => {
	const steps = Math.max(Math.ceil(Math.abs(to - from) / (Math.PI / 2) - 1e-6), 1);
	const sweep = (to - from) / steps;
	const reach = handleOf(sweep) * radius;

	return Array.from({ length: steps + 1 }, (_, i) => {
		const angle = from + sweep * i;
		const [cos, sin] = [Math.cos(angle), Math.sin(angle)];

		return {
			at: [x + cos * radius, y + sin * radius],
			...(i < steps && { out: [-sin * reach, cos * reach] as TVec }),
			...(i > 0 && { into: [sin * reach, -cos * reach] as TVec }),
		};
	});
};

export const circleLoop = (at: TVec, radius: number, isHole = false): ILoop => {
	const nodes = arcNodes(at, radius, 0, TAU);
	const last = nodes.pop();
	nodes[0].into = last?.into;

	return { nodes, isHole };
};

export const ringLoops = (at: TVec, outer: number, inner: number) => [
	circleLoop(at, outer),
	circleLoop(at, inner, true),
];

/** A piece of a ring from one angle to another; with no inner radius, a slice. */
export const bandLoop = (
	at: TVec,
	outer: number,
	inner: number,
	from: number,
	to: number,
	isHole = false,
): ILoop => ({
	nodes: [
		...arcNodes(at, outer, from, to),
		...(inner > 0 ? arcNodes(at, inner, to, from) : [{ at }]),
	],
	isHole,
});

/** A box with round ends or corners. */
export const roundBoxLoop = (
	x: number,
	y: number,
	width: number,
	height: number,
	radius: number,
	isHole = false,
): ILoop => {
	const r = Math.min(radius, width / 2, height / 2);

	if (r <= 0) {
		return boxLoop(x, y, width, height, isHole);
	}

	const quarter = TAU / 4;
	const nodes = [
		arcNodes([x + r, y + r], r, 2 * quarter, 3 * quarter),
		arcNodes([x + width - r, y + r], r, 3 * quarter, 4 * quarter),
		arcNodes([x + width - r, y + height - r], r, 0, quarter),
		arcNodes([x + r, y + height - r], r, quarter, 2 * quarter),
	].flat();
	// Where a side has no length its two corners are one.
	const kept: INode[] = [];

	for (const node of nodes) {
		const last = kept.at(-1);

		if (last && Math.hypot(last.at[0] - node.at[0], last.at[1] - node.at[1]) < 1e-9) {
			last.out = node.out;
		} else {
			kept.push(node);
		}
	}

	const [first, last] = [kept[0], kept[kept.length - 1]];

	if (Math.hypot(first.at[0] - last.at[0], first.at[1] - last.at[1]) < 1e-9) {
		first.into = last.into;
		kept.pop();
	}

	return { nodes: kept, isHole };
};

export interface IPlace {
	x: number;
	y: number;
	scale: number | TVec;
	/** In radians. */
	turn?: number;
}

/** Loops moved to a place, turned and resized. */
export const placed = (loops: ILoop[], { x, y, scale, turn = 0 }: IPlace): ILoop[] => {
	const [sx, sy] = typeof scale === "number" ? [scale, scale] : scale;
	const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
	const turned = ([u, v]: TVec): TVec => {
		const [a, b] = [u * sx, v * sy];

		return [a * cos - b * sin, a * sin + b * cos];
	};

	return loops.map(({ nodes, isHole }) => ({
		isHole,
		nodes: nodes.map(({ at, out, into }) => {
			const [a, b] = turned(at);

			return {
				at: [x + a, y + b] as TVec,
				...(out && { out: turned(out) }),
				...(into && { into: turned(into) }),
			};
		}),
	}));
};

export const turnedBy = (loops: ILoop[], turn: number) =>
	placed(loops, { x: 0, y: 0, scale: 1, turn });

/** The same loops with what's filled and what's empty swapped, to cut them out of a plate. */
export const inverted = (loops: ILoop[]) =>
	loops.map((loop) => ({ ...loop, isHole: !loop.isHole }));

/** The outlines of a grid's filled cells, each cell `side` large from (`x`, `y`). */
export const cellLoops = (
	isFilled: (column: number, row: number) => boolean,
	columns: number,
	rows: number,
	x: number,
	y: number,
	side: number,
): ILoop[] => {
	const at = (column: number, row: number) =>
		column >= 0 && row >= 0 && column < columns && row < rows && isFilled(column, row);
	const from = new Map<string, TVec[]>();
	const add = (a: TVec, b: TVec) => {
		const key = `${a[0]},${a[1]}`;
		from.set(key, [...(from.get(key) ?? []), b]);
	};

	for (let row = 0; row < rows; row++) {
		for (let column = 0; column < columns; column++) {
			if (!at(column, row)) {
				continue;
			}

			if (!at(column, row - 1)) {
				add([column, row], [column + 1, row]);
			}

			if (!at(column + 1, row)) {
				add([column + 1, row], [column + 1, row + 1]);
			}

			if (!at(column, row + 1)) {
				add([column + 1, row + 1], [column, row + 1]);
			}

			if (!at(column - 1, row)) {
				add([column, row + 1], [column, row]);
			}
		}
	}

	const loops: ILoop[] = [];

	for (const [key, ends] of from) {
		while (ends.length > 0) {
			const start = key.split(",").map(Number) as TVec;
			const corners: TVec[] = [start];
			let here = ends.pop() as TVec;
			let way: TVec = [here[0] - start[0], here[1] - start[1]];

			while (here[0] !== start[0] || here[1] !== start[1]) {
				const list = from.get(`${here[0]},${here[1]}`) ?? [];
				// Where two cells only meet at a corner, keep to this one: turn right.
				const spot = here;
				const right = list.findIndex(([a, b]) => a - spot[0] === -way[1] && b - spot[1] === way[0]);
				const [next] = list.splice(Math.max(right, 0), 1);

				if (!next) {
					break;
				}

				const nextWay: TVec = [next[0] - here[0], next[1] - here[1]];

				if (nextWay[0] !== way[0] || nextWay[1] !== way[1]) {
					corners.push(here);
				}

				here = next;
				way = nextWay;
			}

			// The first corner is one only if the way turns there.
			const [second, last] = [corners[1], corners.at(-1)];
			const isStraight =
				second &&
				last &&
				((second[0] === start[0] && last[0] === start[0]) ||
					(second[1] === start[1] && last[1] === start[1]));
			const kept = isStraight ? corners.slice(1) : corners;
			const area = kept.reduce((sum, [ax, ay], i) => {
				const [bx, by] = kept[(i + 1) % kept.length];

				return sum + ax * by - bx * ay;
			}, 0);
			loops.push(
				loopOf(
					kept.map(([a, b]) => [x + a * side, y + b * side]),
					area < 0,
				),
			);
		}
	}

	return loops;
};

export const CUT = 0.13;

export const pick = <T>(random: TRandom, list: readonly T[]) =>
	list[Math.min(Math.floor(random() * list.length), list.length - 1)];

export const arrowLoop = (width: number, head: number, isHole = false) =>
	loopOf(
		[
			[0, -0.95],
			[0.85, -0.95 + head],
			[width, -0.95 + head],
			[width, 0.95],
			[-width, 0.95],
			[-width, -0.95 + head],
			[-0.85, -0.95 + head],
		],
		isHole,
	);
