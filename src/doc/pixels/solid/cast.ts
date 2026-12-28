import { cross3, unit3 } from "#/lib/vector3";

import type { TSolid } from "./shapes";
import type { T3 } from "./vector";

/** Where a model is looked at from, far off: what's to the right, what's up, and the way to whoever looks. */
export interface IView {
	right: T3;
	up: T3;
	toward: T3;
	/** Its samples to a unit of the model. */
	scale: number;
	/** The box of samples that's looked at. */
	left: number;
	top: number;
	width: number;
	height: number;
}

/** What's seen at each sample of a view. */
export interface ISeen {
	view: IView;
	/** How near it is, along `toward`; the lowest there is where there's nothing. */
	depth: Float32Array;
	/** The solid's place in the list, -1 for none. */
	solid: Int32Array;
	/** The face's place in it; for one a cut left, `CUT` for each cut up to its own, and its face there. */
	face: Int32Array;
}

export const NOWHERE = -1e9;
export const CUT = 1024;

/**
 * A model's solids as rows of numbers, which every view of them reads: thousands of them are looked at
 * from a dozen sides, and reading them so is most of what makes that quick. What's cut out of one is a
 * solid too, after all the others.
 */
export interface IPacked {
	/** How many there are without the cuts. */
	count: number;
	/** 1 for a ball, whose `points` are its middle and its size. */
	isBall: Uint8Array;
	/** 1 where its corners are its own, so the outline round them is what's seen of it. */
	isExact: Uint8Array;
	/** Where each one's faces begin among all, and one more: four numbers each, the way it faces and how far out. */
	planesFrom: Int32Array;
	planes: Float64Array;
	pointsFrom: Int32Array;
	points: Float64Array;
	/** Where each one's cuts begin among the solids. */
	cutsFrom: Int32Array;
}

export const packed = (solids: readonly TSolid[]): IPacked => {
	const cutsFrom = new Int32Array(solids.length + 1);
	const all = [...solids];

	for (const [i, { cuts = [] }] of solids.entries()) {
		cutsFrom[i] = all.length;
		all.push(...cuts);
	}

	cutsFrom[solids.length] = all.length;
	const planesFrom = new Int32Array(all.length + 1);
	const pointsFrom = new Int32Array(all.length + 1);
	const planes: number[] = [];
	const points: number[] = [];

	for (const [i, solid] of all.entries()) {
		if (solid.kind === "ball") {
			points.push(...solid.at, ...solid.size);
		} else {
			for (const { n, d } of solid.planes) {
				planes.push(...n, d);
			}

			for (const point of solid.points) {
				points.push(...point);
			}
		}

		planesFrom[i + 1] = planes.length / 4;
		pointsFrom[i + 1] = points.length / 3;
	}

	return {
		count: solids.length,
		isBall: Uint8Array.from(all, ({ kind }) => (kind === "ball" ? 1 : 0)),
		isExact: Uint8Array.from(all, ({ isLoose }) => (isLoose ? 0 : 1)),
		planesFrom,
		planes: Float64Array.from(planes),
		pointsFrom,
		points: Float64Array.from(points),
		cutsFrom,
	};
};

/** How far the last solid that was asked of reaches along a direction, one way and the other. */
const span = { least: 0, most: 0 };

const spanOf = ({ isBall, pointsFrom, points }: IPacked, at: number, [x, y, z]: T3) => {
	const from = pointsFrom[at] * 3;

	if (isBall[at]) {
		const middle = points[from] * x + points[from + 1] * y + points[from + 2] * z;
		const reach = Math.sqrt(
			(points[from + 3] * x) ** 2 + (points[from + 4] * y) ** 2 + (points[from + 5] * z) ** 2,
		);
		span.least = middle - reach;
		span.most = middle + reach;

		return;
	}

	let [least, most] = [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];
	const end = pointsFrom[at + 1] * 3;

	for (let i = from; i < end; i += 3) {
		const reach = points[i] * x + points[i + 1] * y + points[i + 2] * z;

		if (reach < least) {
			least = reach;
		}

		if (reach > most) {
			most = reach;
		}
	}

	span.least = least;
	span.most = most;
};

/** The view from somewhere that holds every solid, and a sample more all round. */
export const viewFrom = (toward: T3, scale: number, solids: IPacked): IView => {
	const right =
		Math.abs(toward[2]) > 0.999 ? ([1, 0, 0] as const) : unit3(cross3([0, 0, 1], toward));
	const up = cross3(toward, right);
	let [left, top, end, bottom] = [
		Number.POSITIVE_INFINITY,
		Number.POSITIVE_INFINITY,
		Number.NEGATIVE_INFINITY,
		Number.NEGATIVE_INFINITY,
	];

	for (let at = 0; at < solids.count; at++) {
		spanOf(solids, at, right);
		left = Math.min(left, span.least * scale);
		end = Math.max(end, span.most * scale);
		spanOf(solids, at, up);
		top = Math.min(top, -span.most * scale);
		bottom = Math.max(bottom, -span.least * scale);
	}

	left = Math.floor(left) - 1;
	top = Math.floor(top) - 1;
	const width = Math.max(Math.ceil(end) + 1 - left, 1);
	const height = Math.max(Math.ceil(bottom) + 1 - top, 1);

	return { right, up, toward, scale, left, top, width, height };
};

/** A view's rays against every face: how far along the ray each is, as a sum of where the ray is. */
interface IMet {
	/** For each face, what it's at, and how that changes to the right and down. */
	sums: Float64Array;
	/** 1 where the ray comes out toward us, -1 where it goes in, 0 where it runs along it. */
	ways: Int8Array;
}

const metBy = ({ planes }: IPacked, { right, up, toward }: IView): IMet => {
	const count = planes.length / 4;
	const sums = new Float64Array(count * 3);
	const ways = new Int8Array(count);

	for (let k = 0; k < count; k++) {
		const [x, y, z, d] = [planes[k * 4], planes[k * 4 + 1], planes[k * 4 + 2], planes[k * 4 + 3]];
		const facing = x * toward[0] + y * toward[1] + z * toward[2];
		const way = Math.abs(facing) < 1e-6 ? 0 : Math.sign(facing);
		const by = way === 0 ? 1 : 1 / facing;
		ways[k] = way;
		sums[k * 3] = d * by;
		sums[k * 3 + 1] = -(x * right[0] + y * right[1] + z * right[2]) * by;
		sums[k * 3 + 2] = (x * up[0] + y * up[1] + z * up[2]) * by;
	}

	return { sums, ways };
};

/** Where the last ray that was asked of came out of a solid and went in, and through which faces. */
const met = { out: 0, into: 0, outFace: 0, intoFace: 0 };

const meets = (
	{ isBall, planesFrom, pointsFrom, points }: IPacked,
	{ sums, ways }: IMet,
	{ right, up, toward }: IView,
	at: number,
	x: number,
	y: number,
) => {
	if (isBall[at]) {
		const p = pointsFrom[at] * 3;
		let [a, b, c] = [0, 0, -1];

		for (let i = 0; i < 3; i++) {
			const size = points[p + 3 + i];
			const from = (right[i] * x - up[i] * y - points[p + i]) / size;
			const way = toward[i] / size;
			a += way * way;
			b += way * from;
			c += from * from;
		}

		const left = b * b - a * c;

		if (left <= 0) {
			return false;
		}

		const root = Math.sqrt(left);
		met.out = (root - b) / a;
		met.into = (-root - b) / a;
		met.outFace = 0;
		met.intoFace = 0;

		return true;
	}

	const first = planesFrom[at];
	const end = planesFrom[at + 1];
	let [out, into, outFace, intoFace] = [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, 0, 0];

	for (let k = first; k < end; k++) {
		const s = sums[k * 3] + sums[k * 3 + 1] * x + sums[k * 3 + 2] * y;
		const way = ways[k];

		if (way === 1) {
			if (s < out) {
				out = s;
				outFace = k - first;
			}
		} else if (way === -1) {
			if (s > into) {
				into = s;
				intoFace = k - first;
			}
		} else if (s < 0) {
			return false;
		}

		if (into >= out) {
			return false;
		}
	}

	met.out = out;
	met.into = into;
	met.outFace = outFace;
	met.intoFace = intoFace;

	return true;
};

/** The outline round a solid's corners as it's seen, in samples: the corners in order, across and down. */
const outline = { count: 0, xs: new Float64Array(0), ys: new Float64Array(0) };
let order = new Int32Array(0);
let [acrosses, downs] = [new Float64Array(0), new Float64Array(0)];

const outlineOf = (
	{ pointsFrom, points }: IPacked,
	at: number,
	{ right, up, scale, left, top }: IView,
) => {
	const from = pointsFrom[at];
	const count = pointsFrom[at + 1] - from;

	if (order.length < count) {
		order = new Int32Array(count);
		acrosses = new Float64Array(count);
		downs = new Float64Array(count);
		outline.xs = new Float64Array(count * 2 + 2);
		outline.ys = new Float64Array(count * 2 + 2);
	}

	for (let i = 0; i < count; i++) {
		const p = (from + i) * 3;
		const [x, y, z] = [points[p], points[p + 1], points[p + 2]];
		const across = (x * right[0] + y * right[1] + z * right[2]) * scale - left;
		const down = -(x * up[0] + y * up[1] + z * up[2]) * scale - top;
		// Few corners, so putting each in its place is the quickest way to order them.
		let k = i;

		while (
			k > 0 &&
			(acrosses[k - 1] > across || (acrosses[k - 1] === across && downs[k - 1] > down))
		) {
			acrosses[k] = acrosses[k - 1];
			downs[k] = downs[k - 1];
			k--;
		}

		acrosses[k] = across;
		downs[k] = down;
	}

	const { xs, ys } = outline;
	let made = 0;
	const lay = (i: number, least: number) => {
		while (
			made >= least + 2 &&
			(xs[made - 1] - xs[made - 2]) * (downs[i] - ys[made - 2]) -
				(ys[made - 1] - ys[made - 2]) * (acrosses[i] - xs[made - 2]) <=
				0
		) {
			made--;
		}

		xs[made] = acrosses[i];
		ys[made] = downs[i];
		made++;
	};

	for (let i = 0; i < count; i++) {
		lay(i, 0);
	}

	const half = made - 1;

	for (let i = count - 2; i >= 0; i--) {
		lay(i, half);
	}

	outline.count = Math.max(made - 1, 1);
};

/** How far across each row of samples the outline reaches: from its first row on. */
let [froms, tos] = [new Float64Array(0), new Float64Array(0)];

const findRows = (first: number, last: number) => {
	const rows = last - first + 1;

	if (froms.length < rows) {
		froms = new Float64Array(rows * 2);
		tos = new Float64Array(rows * 2);
	}

	froms.fill(Number.POSITIVE_INFINITY, 0, rows);
	tos.fill(Number.NEGATIVE_INFINITY, 0, rows);
	const { count, xs, ys } = outline;
	let [ax, ay] = [xs[count - 1], ys[count - 1]];

	for (let i = 0; i < count; i++) {
		const [bx, by] = [xs[i], ys[i]];
		const from = Math.max(Math.ceil(Math.min(ay, by) - 0.5), first);
		const to = Math.min(Math.ceil(Math.max(ay, by) - 0.5) - 1, last);
		const slope = (bx - ax) / (by - ay);

		for (let j = from; j <= to; j++) {
			const x = ax + slope * (j + 0.5 - ay);
			const row = j - first;

			if (x < froms[row]) {
				froms[row] = x;
			}

			if (x > tos[row]) {
				tos[row] = x;
			}
		}

		ax = bx;
		ay = by;
	}
};

/** The solids from the nearest on, near enough: into so many shelves by how near they are. */
const SHELVES = 1024;
const inOrderOf = (nearest: Float64Array) => {
	const count = nearest.length;
	let [least, most] = [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];

	for (const near of nearest) {
		least = Math.min(least, near);
		most = Math.max(most, near);
	}

	const by = (SHELVES - 1) / (most - least || 1);
	const starts = new Int32Array(SHELVES + 1);
	const shelves = new Int32Array(count);

	for (let at = 0; at < count; at++) {
		shelves[at] = Math.floor((most - nearest[at]) * by);
		starts[shelves[at] + 1]++;
	}

	for (let i = 0; i < SHELVES; i++) {
		starts[i + 1] += starts[i];
	}

	const inOrder = new Int32Array(count);

	for (let at = 0; at < count; at++) {
		inOrder[starts[shelves[at]]++] = at;
	}

	return inOrder;
};

/** No solid has more faces than that. */
const MOST_FRONTS = 256;

/** Looks at a model: each solid only where it is in the view, so thousands of small ones cost little. */
export const cast = (solids: IPacked, view: IView): ISeen => {
	const { width, height, left, top, scale, right, up, toward } = view;
	const { count, isExact, planesFrom, cutsFrom } = solids;
	const depth = new Float32Array(width * height).fill(NOWHERE);
	const solid = new Int32Array(width * height).fill(-1);
	const face = new Int32Array(width * height);
	const by = metBy(solids, view);
	const { sums, ways } = by;
	// The nearest first: what stands behind it is then passed over without a sum.
	const nearest = new Float64Array(count);

	for (let at = 0; at < count; at++) {
		spanOf(solids, at, toward);
		nearest[at] = span.most;
	}

	const inOrder = inOrderOf(nearest);
	/** The faces of a solid that look at us: where each is on this row, and how that changes across. */
	let fronts = 0;
	const frontFaces = new Int32Array(MOST_FRONTS);
	const [atRow, across] = [new Float64Array(MOST_FRONTS), new Float64Array(MOST_FRONTS)];

	for (const at of inOrder) {
		const most = nearest[at];
		spanOf(solids, at, right);
		const fromX = Math.max(Math.floor(span.least * scale - left - 0.5), 0);
		const toX = Math.min(Math.ceil(span.most * scale - left), width - 1);
		spanOf(solids, at, up);
		const fromY = Math.max(Math.floor(-span.most * scale - top - 0.5), 0);
		const toY = Math.min(Math.ceil(-span.least * scale - top), height - 1);
		const firstCut = cutsFrom[at];
		const cutCount = cutsFrom[at + 1] - firstCut;
		const exact = isExact[at] === 1;

		if (exact) {
			outlineOf(solids, at, view);
			findRows(fromY, toY);
		}

		const firstFace = planesFrom[at];
		const endFace = planesFrom[at + 1];
		const isPlain = exact && cutCount === 0;

		if (isPlain) {
			fronts = 0;

			for (let k = firstFace; k < endFace; k++) {
				if (ways[k] === 1) {
					frontFaces[fronts] = k;
					across[fronts] = sums[k * 3 + 1] / scale;
					fronts++;
				}
			}
		}

		for (let j = fromY; j <= toY; j++) {
			const y = (top + j + 0.5) / scale;
			let [first, last] = [fromX, toX];

			if (exact) {
				first = Math.max(first, Math.ceil(froms[j - fromY] - 0.5));
				last = Math.min(last, Math.ceil(tos[j - fromY] - 0.5) - 1);
			}

			const row = j * width;

			if (isPlain) {
				// Within its outline a ray meets it for sure, so only where it comes out is asked.
				for (let f = 0; f < fronts; f++) {
					const k = frontFaces[f] * 3;
					atRow[f] = sums[k] + (sums[k + 1] * (left + 0.5)) / scale + sums[k + 2] * y;
				}

				for (let i = first; i <= last; i++) {
					const to = row + i;
					const had = depth[to];

					if (most <= had) {
						continue;
					}

					let out = Number.POSITIVE_INFINITY;
					let front = -1;

					for (let f = 0; f < fronts; f++) {
						const s = atRow[f] + across[f] * i;

						if (s < out) {
							out = s;
							front = f;
						}
					}

					if (out > had && front >= 0) {
						depth[to] = out;
						solid[to] = at;
						face[to] = frontFaces[front] - firstFace;
					}
				}

				continue;
			}

			for (let i = first; i <= last; i++) {
				const to = row + i;
				const had = depth[to];
				const x = (left + i + 0.5) / scale;

				if (most <= had || !meets(solids, by, view, at, x, y) || met.out <= had) {
					continue;
				}

				let { out, outFace } = met;
				const { into } = met;

				// What's cut away in front goes; a cut may start inside another.
				for (let round = 0; round < cutCount; round++) {
					let isCut = false;

					for (let c = 0; c < cutCount; c++) {
						if (
							meets(solids, by, view, firstCut + c, x, y) &&
							met.out >= out - 1e-6 &&
							met.into < out - 1e-6
						) {
							out = met.into;
							outFace = CUT * (c + 1) + met.intoFace;
							isCut = true;
						}
					}

					if (!isCut) {
						break;
					}
				}

				if (out > into && out > had) {
					depth[to] = out;
					solid[to] = at;
					face[to] = outFace;
				}
			}
		}
	}

	return { view, depth, solid, face };
};

/** Whether something stands between a place and whoever looks, by more than `room`. */
export const isHidden = ({ view, depth }: ISeen, point: T3, room: number) =>
	isHiddenAt(view, depth, point[0], point[1], point[2], room);

/** The same without a place of its own to hand over, for what asks it millions of times. */
export const isHiddenAt = (
	view: IView,
	depth: Float32Array,
	px: number,
	py: number,
	pz: number,
	room: number,
) => {
	const { right, up, toward, scale, left, width } = view;
	const x = Math.floor((px * right[0] + py * right[1] + pz * right[2]) * scale - left);
	const y = Math.floor(-(px * up[0] + py * up[1] + pz * up[2]) * scale - view.top);

	return (
		x >= 0 &&
		y >= 0 &&
		x < width &&
		y < view.height &&
		depth[y * width + x] > px * toward[0] + py * toward[1] + pz * toward[2] + room
	);
};
