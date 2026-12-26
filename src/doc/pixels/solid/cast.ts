import type { TSolid } from "./shapes";
import { cross, dot, type T3, unit } from "./vector";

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

/** How far a solid reaches one way and the other along a direction. A round one's is known without its corners. */
const spanOf = (solid: TSolid, way: T3): readonly [number, number] => {
	if (solid.kind === "ball") {
		const { at, size } = solid;
		const middle = dot(at, way);
		const reach = Math.sqrt(
			(size[0] * way[0]) ** 2 + (size[1] * way[1]) ** 2 + (size[2] * way[2]) ** 2,
		);
		return [middle - reach, middle + reach];
	}
	let [least, most] = [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];
	for (const point of solid.points) {
		const at = dot(point, way);
		least = Math.min(least, at);
		most = Math.max(most, at);
	}
	return [least, most];
};

/** The view from somewhere that holds every solid, and a sample more all round. */
export const viewFrom = (toward: T3, scale: number, solids: readonly TSolid[]): IView => {
	const right = Math.abs(toward[2]) > 0.999 ? ([1, 0, 0] as const) : unit(cross([0, 0, 1], toward));
	const up = cross(toward, right);
	let [left, top, end, bottom] = [
		Number.POSITIVE_INFINITY,
		Number.POSITIVE_INFINITY,
		Number.NEGATIVE_INFINITY,
		Number.NEGATIVE_INFINITY,
	];
	for (const solid of solids) {
		const across = spanOf(solid, right);
		const upward = spanOf(solid, up);
		left = Math.min(left, across[0] * scale);
		end = Math.max(end, across[1] * scale);
		top = Math.min(top, -upward[1] * scale);
		bottom = Math.max(bottom, -upward[0] * scale);
	}
	left = Math.floor(left) - 1;
	top = Math.floor(top) - 1;
	const width = Math.max(Math.ceil(end) + 1 - left, 1);
	const height = Math.max(Math.ceil(bottom) + 1 - top, 1);
	return { right, up, toward, scale, left, top, width, height };
};

/** A solid as a view's rays meet it: each face how far along the ray, as a sum of where the ray is. */
interface IMet {
	count: number;
	/** For each face, what it's at, how that changes to the right and down, and which end of the ray it cuts. */
	sums: Float64Array;
	/** 1 where the ray comes out toward us, -1 where it goes in, 0 where it runs along it. */
	ways: Int8Array;
}

const metBy = (solid: TSolid, { right, up, toward }: IView): IMet => {
	if (solid.kind === "ball") {
		return { count: 0, sums: new Float64Array(0), ways: new Int8Array(0) };
	}
	const count = solid.planes.length;
	const sums = new Float64Array(count * 3);
	const ways = new Int8Array(count);
	solid.planes.forEach(({ n, d }, k) => {
		const facing = dot(n, toward);
		const way = Math.abs(facing) < 1e-6 ? 0 : Math.sign(facing);
		const by = way === 0 ? 1 : 1 / facing;
		ways[k] = way;
		sums[k * 3] = d * by;
		sums[k * 3 + 1] = -dot(n, right) * by;
		sums[k * 3 + 2] = dot(n, up) * by;
	});
	return { count, sums, ways };
};

/** Where the last ray that was asked of came out of a solid and went in, and through which faces. */
const met = { out: 0, into: 0, outFace: 0, intoFace: 0 };

const meets = (solid: TSolid, { count, sums, ways }: IMet, view: IView, x: number, y: number) => {
	if (solid.kind === "ball") {
		const { at, size } = solid;
		const { right, up, toward } = view;
		let [a, b, c] = [0, 0, -1];
		for (let i = 0; i < 3; i++) {
			const from = ((right[i] ?? 0) * x - (up[i] ?? 0) * y - (at[i] ?? 0)) / (size[i] ?? 1);
			const way = (toward[i] ?? 0) / (size[i] ?? 1);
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
	let [out, into, outFace, intoFace] = [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, 0, 0];
	for (let k = 0; k < count; k++) {
		const s = (sums[k * 3] ?? 0) + (sums[k * 3 + 1] ?? 0) * x + (sums[k * 3 + 2] ?? 0) * y;
		const way = ways[k];
		if (way === 1) {
			if (s < out) {
				out = s;
				outFace = k;
			}
		} else if (way === -1) {
			if (s > into) {
				into = s;
				intoFace = k;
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

/**
 * How far across a row of samples a solid reaches, as the outline round its corners has it: a long thin
 * beam fills little of its box.
 */
const reachOn = (xs: readonly number[], ys: readonly number[], y: number) => {
	let [from, to] = [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];
	for (let a = 0; a < xs.length; a++) {
		const [ax = 0, ay = 0] = [xs[a], ys[a]];
		for (let b = a + 1; b < xs.length; b++) {
			const by = ys[b] ?? 0;
			if (ay < y === by < y) {
				continue;
			}
			const x = ax + (((xs[b] ?? 0) - ax) * (y - ay)) / (by - ay);
			from = Math.min(from, x);
			to = Math.max(to, x);
		}
	}
	return [from, to] as const;
};
/** From how many samples in its box, and up to how many corners, asking that is quicker than trying them all. */
const LARGE = 60;
const MOST_CORNERS = 24;

/** Looks at a model: each solid only where it is in the view, so thousands of small ones cost little. */
export const cast = (solids: readonly TSolid[], view: IView): ISeen => {
	const { width, height, left, top, scale, right, up } = view;
	const depth = new Float32Array(width * height).fill(NOWHERE);
	const solid = new Int32Array(width * height).fill(-1);
	const face = new Int32Array(width * height);
	// The nearest first: what stands behind it is then passed over without a sum.
	const nearest = solids.map((solid) => spanOf(solid, view.toward)[1]);
	const order = solids.map((_, at) => at).sort((a, b) => (nearest[b] ?? 0) - (nearest[a] ?? 0));
	for (const at of order) {
		const one = solids[at] as TSolid;
		const most = nearest[at] ?? 0;
		const own = metBy(one, view);
		const cuts = (one.cuts ?? []).map((cut) => ({ cut, by: metBy(cut, view) }));
		const across = spanOf(one, right);
		const upward = spanOf(one, up);
		const fromX = Math.floor(across[0] * scale - left - 0.5);
		const toX = Math.ceil(across[1] * scale - left);
		const fromY = Math.floor(-upward[1] * scale - top - 0.5);
		const toY = Math.ceil(-upward[0] * scale - top);
		const isNarrowed =
			one.kind === "loft" &&
			one.points.length <= MOST_CORNERS &&
			(toX - fromX) * (toY - fromY) > LARGE;
		const xs = isNarrowed ? one.points.map((point) => dot(point, right) * scale - left) : [];
		const ys = isNarrowed ? one.points.map((point) => -dot(point, up) * scale - top) : [];
		for (let j = Math.max(fromY, 0); j <= Math.min(toY, height - 1); j++) {
			const y = (top + j + 0.5) / scale;
			let [first, last] = [fromX, toX];
			if (isNarrowed) {
				const [from, to] = reachOn(xs, ys, j + 0.5);
				first = Math.max(first, Math.floor(from - 0.5));
				last = Math.min(last, Math.ceil(to));
			}
			for (let i = Math.max(first, 0); i <= Math.min(last, width - 1); i++) {
				const x = (left + i + 0.5) / scale;
				const to = j * width + i;
				if (
					most <= (depth[to] ?? 0) ||
					!meets(one, own, view, x, y) ||
					met.out <= (depth[to] ?? 0)
				) {
					continue;
				}
				let { out, outFace } = met;
				const { into } = met;
				// What's cut away in front goes; a cut may start inside another.
				for (let round = 0; round < cuts.length; round++) {
					let isCut = false;
					for (const [c, { cut, by }] of cuts.entries()) {
						if (meets(cut, by, view, x, y) && met.out >= out - 1e-6 && met.into < out - 1e-6) {
							out = met.into;
							outFace = CUT * (c + 1) + met.intoFace;
							isCut = true;
						}
					}
					if (!isCut) {
						break;
					}
				}
				if (out > into && out > (depth[to] ?? 0)) {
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
export const isHidden = ({ view, depth }: ISeen, point: T3, room: number) => {
	const { right, up, toward, scale, left, top, width, height } = view;
	const x = Math.floor(dot(point, right) * scale - left);
	const y = Math.floor(-dot(point, up) * scale - top);
	return (
		x >= 0 &&
		y >= 0 &&
		x < width &&
		y < height &&
		(depth[y * width + x] ?? NOWHERE) > dot(point, toward) + room
	);
};
