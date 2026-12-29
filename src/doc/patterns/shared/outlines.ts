import { makeEdge, makePoint } from "#/doc/makers";
import { type TEdge } from "#/doc/schema/shape";
import { type IBounds, type TVec } from "#/lib/math";

export const middleOf = (box: IBounds): TVec => [
	(box.minX + box.maxX) / 2,
	(box.minY + box.maxY) / 2,
];

export const cornersOf = (box: IBounds): TVec[] => [
	[box.minX, box.minY],
	[box.maxX, box.minY],
	[box.maxX, box.maxY],
	[box.minX, box.maxY],
];

/** Where in the box a share of it is: [0.5, 0.5] is its middle. */
export const atShareOf = (box: IBounds, share: TVec): TVec => [
	box.minX + (box.maxX - box.minX) * share[0],
	box.minY + (box.maxY - box.minY) * share[1],
];

/** What's left of an outline on the side of a line that `normal` points away from. */
export const cutBy = (outline: TVec[], on: TVec, normal: TVec): TVec[] => {
	const sideOf = (at: TVec) => (at[0] - on[0]) * normal[0] + (at[1] - on[1]) * normal[1];
	const kept: TVec[] = [];
	outline.forEach((a, i) => {
		const b = outline[(i + 1) % outline.length];
		const [sideA, sideB] = [sideOf(a), sideOf(b)];

		if (sideA <= 0) {
			kept.push(a);
		}

		if (sideA < 0 !== sideB < 0 && sideA !== 0 && sideB !== 0) {
			const t = sideA / (sideA - sideB);
			kept.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
		}
	});

	return kept;
};

/** An outline without corners that all but coincide with the one before them. */
export const tidyOutline = (outline: TVec[], closest = 0.01): TVec[] => {
	const kept: TVec[] = [];

	for (const at of outline) {
		const last = kept.at(-1);

		if (!last || Math.hypot(at[0] - last[0], at[1] - last[1]) > closest) {
			kept.push(at);
		}
	}

	const [first, last] = [kept[0], kept.at(-1)];

	if (
		kept.length > 1 &&
		first &&
		last &&
		Math.hypot(first[0] - last[0], first[1] - last[1]) <= closest
	) {
		kept.pop();
	}

	return kept;
};

/** What's left of an outline inside a box. */
export const withinBox = (outline: TVec[], box: IBounds) => {
	let kept = cutBy(outline, [box.minX, 0], [-1, 0]);
	kept = cutBy(kept, [box.maxX, 0], [1, 0]);
	kept = cutBy(kept, [0, box.minY], [0, -1]);

	return tidyOutline(cutBy(kept, [0, box.maxY], [0, 1]));
};

export const areaOf = (outline: TVec[]) => {
	let twice = 0;
	outline.forEach((a, i) => {
		const b = outline[(i + 1) % outline.length];
		twice += a[0] * b[1] - b[0] * a[1];
	});

	return Math.abs(twice) / 2;
};

/** Outlines cut down to a box, leaving out what's too small to see. */
export const keptInBox = (outlines: TVec[][], box: IBounds) =>
	outlines.flatMap((outline) => {
		const kept = withinBox(outline, box);

		return kept.length >= 3 && areaOf(kept) > 0.5 ? [kept] : [];
	});

/** A place turned by an angle (in radians) about another. */
export const turnedAbout = (at: TVec, about: TVec, turn: number): TVec => {
	const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
	const [dx, dy] = [at[0] - about[0], at[1] - about[1]];

	return [about[0] + dx * cos - dy * sin, about[1] + dx * sin + dy * cos];
};

/** For a tiling laid at an angle. */
export const coverOfTurned = (box: IBounds, turn: number): IBounds => {
	const middle = middleOf(box);
	const corners = cornersOf(box).map((corner) => turnedAbout(corner, middle, -turn));
	const xs = corners.map((corner) => corner[0]);
	const ys = corners.map((corner) => corner[1]);

	return {
		minX: Math.min(...xs),
		minY: Math.min(...ys),
		maxX: Math.max(...xs),
		maxY: Math.max(...ys),
	};
};

/**
 * Cells whose sides another cell's corner lies on are given that corner too.
 * So neighbours share every side exactly and each cell is a surface of its own.
 */
export const joinedAtCorners = (cells: TVec[][], closest = 0.02): TVec[][] => {
	const bucket = 32;
	const corners = new Map<string, TVec[]>();
	const keyOf = (x: number, y: number) => `${Math.floor(x / bucket)},${Math.floor(y / bucket)}`;

	for (const cell of cells) {
		for (const corner of cell) {
			const key = keyOf(corner[0], corner[1]);
			const known = corners.get(key);

			if (known) {
				known.push(corner);
			} else {
				corners.set(key, [corner]);
			}
		}
	}

	return cells.map((cell) =>
		cell.flatMap((from, i) => {
			const to = cell[(i + 1) % cell.length];
			const length = Math.hypot(to[0] - from[0], to[1] - from[1]);

			if (length < closest * 4) {
				return [from];
			}

			const along: TVec = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
			const found: { t: number; at: TVec }[] = [];
			const seen = new Set<string>();
			const [lowX, highX] = [Math.min(from[0], to[0]), Math.max(from[0], to[0])];
			const [lowY, highY] = [Math.min(from[1], to[1]), Math.max(from[1], to[1])];

			for (let bx = Math.floor(lowX / bucket); bx <= Math.floor(highX / bucket); bx++) {
				for (let by = Math.floor(lowY / bucket); by <= Math.floor(highY / bucket); by++) {
					for (const at of corners.get(`${bx},${by}`) ?? []) {
						const t = (at[0] - from[0]) * along[0] + (at[1] - from[1]) * along[1];

						if (t <= closest || t >= length - closest) {
							continue;
						}

						const off = Math.abs((at[0] - from[0]) * -along[1] + (at[1] - from[1]) * along[0]);
						const key = `${Math.round(at[0] * 50)},${Math.round(at[1] * 50)}`;

						if (off <= closest && !seen.has(key)) {
							seen.add(key);
							found.push({ t, at });
						}
					}
				}
			}

			found.sort((a, b) => a.t - b.t);

			return [from, ...found.map((one) => one.at)];
		}),
	);
};

/** Triangles joining strewn points so that none is long and thin where a rounder one would do. */
export const joined = (spots: TVec[]): TVec[][] => {
	const xs = spots.map((spot) => spot[0]);
	const ys = spots.map((spot) => spot[1]);
	const span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), 1);
	const middle: TVec = [
		(Math.max(...xs) + Math.min(...xs)) / 2,
		(Math.max(...ys) + Math.min(...ys)) / 2,
	];
	const all: TVec[] = [
		...spots,
		[middle[0] - span * 20, middle[1] - span],
		[middle[0], middle[1] + span * 20],
		[middle[0] + span * 20, middle[1] - span],
	];
	interface ITriangle {
		corners: [number, number, number];
		x: number;
		y: number;
		reach: number;
	}
	const triangleOf = (a: number, b: number, c: number): ITriangle | null => {
		const [[ax, ay], [bx, by], [cx, cy]] = [all[a], all[b], all[c]];
		const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));

		if (Math.abs(d) < 1e-9) {
			return null;
		}

		const x =
			((ax * ax + ay * ay) * (by - cy) +
				(bx * bx + by * by) * (cy - ay) +
				(cx * cx + cy * cy) * (ay - by)) /
			d;
		const y =
			((ax * ax + ay * ay) * (cx - bx) +
				(bx * bx + by * by) * (ax - cx) +
				(cx * cx + cy * cy) * (bx - ax)) /
			d;

		return { corners: [a, b, c], x, y, reach: (ax - x) ** 2 + (ay - y) ** 2 };
	};
	const first = triangleOf(spots.length, spots.length + 1, spots.length + 2);
	let triangles: ITriangle[] = first ? [first] : [];
	spots.forEach(([x, y], spot) => {
		const sides = new Map<string, [number, number]>();
		const kept: ITriangle[] = [];

		for (const triangle of triangles) {
			if ((x - triangle.x) ** 2 + (y - triangle.y) ** 2 >= triangle.reach) {
				kept.push(triangle);
				continue;
			}

			const [a, b, c] = triangle.corners;

			for (const [from, to] of [
				[a, b],
				[b, c],
				[c, a],
			]) {
				const key = from < to ? `${from}+${to}` : `${to}+${from}`;

				// A side two of them share is inside the hole.
				if (sides.has(key)) {
					sides.delete(key);
				} else {
					sides.set(key, [from, to]);
				}
			}
		}

		for (const [from, to] of sides.values()) {
			const made = triangleOf(from, to, spot);

			if (made) {
				kept.push(made);
			}
		}

		triangles = kept;
	});

	return triangles
		.filter((triangle) => triangle.corners.every((corner) => corner < spots.length))
		.map((triangle) => triangle.corners.map((corner) => all[corner]));
};

/** The least a shard's height is, as a share of its longest side: thinner reads as a splinter. */
const THINNEST_SHARD = 0.22;

/**
 * For a triangle that's a sliver, its tip all but on the side across from it.
 * Null for one that's thick enough.
 */
export const movedOffSide = (triangle: TVec[]): { tip: number; by: TVec } | null => {
	const lengths = triangle.map((corner, at) =>
		Math.hypot(corner[0] - triangle[(at + 1) % 3][0], corner[1] - triangle[(at + 1) % 3][1]),
	);
	const longest = lengths.indexOf(Math.max(...lengths));
	const from = triangle[longest];
	const to = triangle[(longest + 1) % 3];
	const tip = triangle[(longest + 2) % 3];
	const along: TVec = [(to[0] - from[0]) / lengths[longest], (to[1] - from[1]) / lengths[longest]];
	const off = (tip[0] - from[0]) * -along[1] + (tip[1] - from[1]) * along[0];
	const wanted = lengths[longest] * THINNEST_SHARD;

	if (Math.abs(off) >= wanted) {
		return null;
	}

	const push = (wanted - Math.abs(off)) * (off < 0 ? -1 : 1) * 1.1;

	return { tip: (longest + 2) % 3, by: [-along[1] * push, along[0] * push] };
};

/** A line through places with fewer of them, none of those left out further than `tolerance` from it. */
export const simplified = (spots: TVec[], tolerance: number): TVec[] => {
	if (spots.length < 3) {
		return spots;
	}

	const keep = new Array<boolean>(spots.length).fill(false);
	keep[0] = true;
	keep[spots.length - 1] = true;
	const stack: [number, number][] = [[0, spots.length - 1]];

	while (stack.length > 0) {
		const [from, to] = stack.pop() as [number, number];
		const [a, b] = [spots[from], spots[to]];
		const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-9;
		let farthest = -1;
		let far = tolerance;

		for (let i = from + 1; i < to; i++) {
			const off =
				Math.abs((spots[i][0] - a[0]) * (b[1] - a[1]) - (spots[i][1] - a[1]) * (b[0] - a[0])) /
				length;

			if (off > far) {
				far = off;
				farthest = i;
			}
		}

		if (farthest >= 0) {
			keep[farthest] = true;
			stack.push([from, farthest], [farthest, to]);
		}
	}

	return spots.filter((_, i) => keep[i]);
};

/** The same for a line whose ends may meet, which has no straight way from one to the other to go by. */
export const simplifiedLoop = (spots: TVec[], tolerance: number): TVec[] => {
	const [a, b] = [spots[0], spots[spots.length - 1]];

	if (spots.length < 4 || Math.hypot(b[0] - a[0], b[1] - a[1]) > tolerance) {
		return simplified(spots, tolerance);
	}

	const half = spots.length >> 1;

	return [
		...simplified(spots.slice(0, half + 1), tolerance),
		...simplified(spots.slice(half), tolerance).slice(1),
	];
};

/** A handle the other way round, without a -0 (which a document read back from JSON loses). */
export const backOf = ([x, y]: TVec): TVec => [x === 0 ? 0 : -x, y === 0 ? 0 : -y];

/** Points and edges of a smooth line through places. */
export const smoothLineParts = (spots: TVec[], isClosed: boolean) => {
	const points = spots.map((at) => makePoint(at));
	const count = spots.length;
	const lengthOf = (a: TVec, b: TVec) => Math.hypot(b[0] - a[0], b[1] - a[1]);
	const along = (at: number): TVec => {
		const before = isClosed ? spots[(at + count - 1) % count] : spots[Math.max(at - 1, 0)];
		const after = isClosed ? spots[(at + 1) % count] : spots[Math.min(at + 1, count - 1)];
		const length = lengthOf(before, after) || 1;

		return [(after[0] - before[0]) / length, (after[1] - before[1]) / length];
	};
	const edges: TEdge[] = [];
	const sides = isClosed ? count : count - 1;

	for (let i = 0; i < sides; i++) {
		const next = (i + 1) % count;
		const reach = lengthOf(spots[i], spots[next]) / 3;
		const [out, into] = [along(i), along(next)];
		edges.push(
			makeEdge(
				points[i].id,
				points[next].id,
				[out[0] * reach, out[1] * reach],
				backOf([into[0] * reach, into[1] * reach]),
			),
		);
	}

	return { points, edges };
};
