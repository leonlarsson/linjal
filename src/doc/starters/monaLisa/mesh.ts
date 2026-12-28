import { type TVec } from "#/lib/math";

import { HEIGHT, randomFrom, WIDTH } from "./colors";
import {
	BODY,
	BRIDGE,
	BROWS,
	EYES,
	FACE,
	FACE_MIDDLE,
	FAR_ARM,
	FAR_HAND,
	FINGERS,
	FOLDS,
	HAIR,
	HAIR_OPENING,
	HORIZON_LEFT,
	HORIZON_RIGHT,
	isInside,
	LAKE,
	MOUTH,
	NEAR_HAND,
	NECK,
	NOSE_SHADOW,
	PARAPET,
	RIDGE_LEFT,
	RIDGE_RIGHT,
	ROAD,
	SLEEVE,
	type TUv,
} from "./likeness";

const spacingAt = (u: number, v: number) => {
	const [fx, fy] = FACE_MIDDLE;

	if (EYES.some((eye) => Math.hypot((u - eye.cx) * WIDTH, (v - eye.cy) * HEIGHT) < 40)) {
		return 11;
	}

	if (Math.hypot((u - fx) * WIDTH * 0.95, (v - fy) * HEIGHT * 0.62) < 125) {
		return 23;
	}

	if (isInside(NEAR_HAND, u, v) || isInside(FAR_HAND, u, v) || (isInside(NECK, u, v) && v > 0.43)) {
		return 21;
	}

	if (isInside(SLEEVE, u, v) || isInside(NECK, u, v)) {
		return 26;
	}

	if (isInside(HAIR, u, v) || isInside(BODY, u, v)) {
		return 34;
	}

	if (u > BRIDGE.left - 0.02 && u < BRIDGE.right + 0.02 && Math.abs(v - 0.5) < 0.03) {
		return 16;
	}

	return 58;
};

const alongPath = (path: TUv[], spacing: number): TVec[] => {
	const spots: TVec[] = [];
	let carried = 0;

	for (let i = 1; i < path.length; i++) {
		const [ax, ay] = [path[i - 1][0] * WIDTH, path[i - 1][1] * HEIGHT];
		const [bx, by] = [path[i][0] * WIDTH, path[i][1] * HEIGHT];
		const length = Math.hypot(bx - ax, by - ay);
		let at = spacing - carried;

		while (at <= length) {
			spots.push([ax + ((bx - ax) * at) / length, ay + ((by - ay) * at) / length]);
			at += spacing;
		}

		carried = length - (at - spacing);
	}

	return spots;
};

const closed = (path: TUv[]): TUv[] => [...path, path[0]];

const line = (from: TUv, to: TUv): TUv[] => [from, to];

export const meshPoints = (): TVec[] => {
	const random = randomFrom(1503);
	const outlines: TVec[] = [
		// The artboard's edge, so the mesh runs to it.
		...alongPath(
			closed([
				[0, 0],
				[1, 0],
				[1, 1],
				[0, 1],
			]),
			70,
		),
		[0, 0],
		[WIDTH, 0],
		[WIDTH, HEIGHT],
		[0, HEIGHT],
		...alongPath(closed(FACE), 18),
		...alongPath(closed(HAIR), 26),
		...alongPath(closed(HAIR_OPENING), 22),
		...FOLDS.flatMap((fold) => alongPath(fold, 18)),
		...alongPath(closed(NECK), 18),
		...alongPath(closed(BODY), 30),
		...alongPath(closed(SLEEVE), 22),
		...alongPath(closed(FAR_ARM), 26),
		...alongPath(closed(NEAR_HAND), 16),
		...alongPath(closed(FAR_HAND), 16),
		...EYES.flatMap((eye) => alongPath(closed(eye.outline), 7)),
		...BROWS.flatMap((brow) => alongPath(closed(brow), 12)),
		...alongPath(closed(NOSE_SHADOW), 10),
		...alongPath(closed(MOUTH), 9),
		...FINGERS.flatMap((finger) => alongPath(finger, 9)),
		...alongPath(line([0, HORIZON_LEFT], [0.4, HORIZON_LEFT]), 46),
		...alongPath(line([0.6, HORIZON_RIGHT], [1, HORIZON_RIGHT]), 46),
		...alongPath(RIDGE_LEFT, 36),
		...alongPath(RIDGE_RIGHT, 36),
		...alongPath(ROAD, 26),
		...alongPath(closed(LAKE), 34),
		...alongPath(
			closed([
				[BRIDGE.left, BRIDGE.top],
				[BRIDGE.right, BRIDGE.top],
				[BRIDGE.right, BRIDGE.bottom],
				[BRIDGE.left, BRIDGE.bottom],
			]),
			14,
		),
		...alongPath(line([0, PARAPET.top], [1, PARAPET.top]), 40),
		...alongPath(line([0, PARAPET.bottom], [1, PARAPET.bottom]), 40),
	];
	const points: TVec[] = [];
	// A grid of buckets, so each new point is checked only against those near it.
	const bucket = 24;
	const columns = Math.ceil(WIDTH / bucket);
	const buckets = new Map<number, TVec[]>();
	const isRoomAt = (x: number, y: number, room: number) => {
		const reach = Math.ceil(room / bucket);
		const bx = Math.floor(x / bucket);
		const by = Math.floor(y / bucket);

		for (let j = by - reach; j <= by + reach; j++) {
			for (let i = bx - reach; i <= bx + reach; i++) {
				for (const [px, py] of buckets.get(j * columns + i) ?? []) {
					if ((px - x) ** 2 + (py - y) ** 2 < room * room) {
						return false;
					}
				}
			}
		}

		return true;
	};
	const add = (x: number, y: number) => {
		points.push([x, y]);
		const key = Math.floor(y / bucket) * columns + Math.floor(x / bucket);
		const list = buckets.get(key);

		if (list) {
			list.push([x, y]);
		} else {
			buckets.set(key, [[x, y]]);
		}
	};

	for (const [x, y] of outlines) {
		const at: TVec = [Math.min(Math.max(x, 0), WIDTH), Math.min(Math.max(y, 0), HEIGHT)];

		if (isRoomAt(at[0], at[1], 4.5)) {
			add(at[0], at[1]);
		}
	}

	for (let tries = 0; tries < 50000; tries++) {
		const x = 4 + random() * (WIDTH - 8);
		const y = 4 + random() * (HEIGHT - 8);
		const room = spacingAt(x / WIDTH, y / HEIGHT) * 0.8;

		if (isRoomAt(x, y, room)) {
			add(x, y);
		}
	}

	return points;
};

export const triangulate = (points: TVec[]): [number, number, number][] => {
	const all: TVec[] = [
		...points,
		[-WIDTH * 10, -HEIGHT * 10],
		[WIDTH * 10, -HEIGHT * 10],
		[WIDTH / 2, HEIGHT * 20],
	];
	const n = points.length;
	type TTriangle = { a: number; b: number; c: number; x: number; y: number; r2: number };
	const make = (a: number, b: number, c: number): TTriangle => {
		const [ax, ay] = all[a];
		const [bx, by] = all[b];
		const [cx, cy] = all[c];
		const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
		const ux =
			((ax * ax + ay * ay) * (by - cy) +
				(bx * bx + by * by) * (cy - ay) +
				(cx * cx + cy * cy) * (ay - by)) /
			d;
		const uy =
			((ax * ax + ay * ay) * (cx - bx) +
				(bx * bx + by * by) * (ax - cx) +
				(cx * cx + cy * cy) * (bx - ax)) /
			d;

		return { a, b, c, x: ux, y: uy, r2: (ax - ux) ** 2 + (ay - uy) ** 2 };
	};
	let triangles: TTriangle[] = [make(n, n + 1, n + 2)];

	for (let i = 0; i < n; i++) {
		const [x, y] = all[i];
		const broken: TTriangle[] = [];
		const kept: TTriangle[] = [];

		for (const triangle of triangles) {
			((x - triangle.x) ** 2 + (y - triangle.y) ** 2 < triangle.r2 ? broken : kept).push(triangle);
		}

		// The hole's rim: the broken triangles' sides that only one of them has.
		const sides = new Map<string, [number, number]>();

		for (const { a, b, c } of broken) {
			for (const [p, q] of [
				[a, b],
				[b, c],
				[c, a],
			]) {
				const key = p < q ? `${p},${q}` : `${q},${p}`;

				if (sides.has(key)) {
					sides.delete(key);
				} else {
					sides.set(key, [p, q]);
				}
			}
		}

		for (const [p, q] of sides.values()) {
			kept.push(make(p, q, i));
		}

		triangles = kept;
	}

	return triangles.filter(({ a, b, c }) => a < n && b < n && c < n).map(({ a, b, c }) => [a, b, c]);
};
