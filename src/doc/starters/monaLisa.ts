import type { TVec } from "#/lib/math";

import { newEffect } from "../animation/effects";
import { topologyOf } from "../geometry/topology";
import { newId } from "../ids";
import {
	ellipseShape,
	makeEdge,
	makeGroup,
	makePoint,
	newDoc,
	newShape,
	polygonShape,
	polylineShape,
	rectShape,
} from "../makers";
import { type TDoc } from "../schema";
import { type TTrack } from "../schema/animation";
import { ShapeSchema, type TShape } from "../schema/shape";

const WIDTH = 1080;
const HEIGHT = 1620;
const LOOP = 6;

const ICE = "#e8fbff";
const WIRE = "#7fdcff";
const NIGHT = "#040816";

type TRgb = [number, number, number];

/** A seeded random number from 0 to 1, so the portrait is the same every time it's made. */
const randomFrom = (seed: number) => {
	let state = seed;

	return () => {
		state = (state * 16807) % 2147483647;

		return state / 2147483647;
	};
};

const rgbOf = (hex: string): TRgb => [
	Number.parseInt(hex.slice(1, 3), 16),
	Number.parseInt(hex.slice(3, 5), 16),
	Number.parseInt(hex.slice(5, 7), 16),
];

const mixRgb = (a: TRgb, b: TRgb, t: number): TRgb => [
	a[0] + (b[0] - a[0]) * t,
	a[1] + (b[1] - a[1]) * t,
	a[2] + (b[2] - a[2]) * t,
];

const hexOf = ([r, g, b]: TRgb) =>
	`#${[r, g, b]
		.map((value) =>
			Math.round(Math.min(Math.max(value, 0), 255))
				.toString(16)
				.padStart(2, "0"),
		)
		.join("")}`;

// The portrait as a painting would have it, in shares of the artboard (u across, v down): a
// woman seated half-length, her face turned three-quarters and lit from the left, hair falling
// past her shoulders, hands folded, before a hazy landscape whose horizon sits higher on the
// left than on the right, a road winding on one side and a lake and bridge on the other.

type TUv = [number, number];

/** A closed or open outline through `spots`, smoothed (Catmull–Rom) into a dense polyline. */
const smoothed = (spots: TUv[], isClosed: boolean): TUv[] => {
	const count = spots.length;
	const at = (i: number) =>
		isClosed ? spots[((i % count) + count) % count] : spots[Math.min(Math.max(i, 0), count - 1)];
	const dense: TUv[] = [];
	const last = isClosed ? count : count - 1;

	for (let i = 0; i < last; i++) {
		const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];

		for (let s = 0; s < 8; s++) {
			const t = s / 8;
			const t2 = t * t;
			const t3 = t2 * t;
			dense.push(
				[0, 1].map(
					(k) =>
						0.5 *
						(2 * p1[k] +
							(-p0[k] + p2[k]) * t +
							(2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 +
							(-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3),
				) as TUv,
			);
		}
	}

	if (!isClosed) {
		dense.push(spots[count - 1]);
	}

	return dense;
};

/** The box around each outline, so a point far from one is turned away at once. */
const boxes = new WeakMap<TUv[], [number, number, number, number]>();

const boxOf = (outline: TUv[]) => {
	let box = boxes.get(outline);

	if (!box) {
		const us = outline.map(([u]) => u);
		const vs = outline.map(([, v]) => v);
		box = [Math.min(...us), Math.min(...vs), Math.max(...us), Math.max(...vs)];
		boxes.set(outline, box);
	}

	return box;
};

/**
 * Where each outline crosses each row of the artboard's pixels, from left to right: the mesh
 * asks tens of thousands of times whether a spot is inside, and a row is worked out only once.
 */
const crossingsByRow = new WeakMap<TUv[], Map<number, number[]>>();

const crossingsAt = (outline: TUv[], row: number) => {
	let rows = crossingsByRow.get(outline);

	if (!rows) {
		rows = new Map();
		crossingsByRow.set(outline, rows);
	}

	let crossings = rows.get(row);

	if (!crossings) {
		const v = row / HEIGHT;
		crossings = [];

		for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
			const [ui, vi] = outline[i];
			const [uj, vj] = outline[j];

			if (vi > v !== vj > v) {
				crossings.push(((uj - ui) * (v - vi)) / (vj - vi) + ui);
			}
		}

		crossings.sort((a, b) => a - b);
		rows.set(row, crossings);
	}

	return crossings;
};

/** Whether a spot is inside an outline (even-odd), read on the pixel row it's on. */
const isInside = (outline: TUv[], u: number, v: number) => {
	const [minU, minV, maxU, maxV] = boxOf(outline);

	if (u < minU || u > maxU || v < minV || v > maxV) {
		return false;
	}

	let inside = false;

	for (const crossing of crossingsAt(outline, Math.round(v * HEIGHT))) {
		if (crossing > u) {
			break;
		}

		inside = !inside;
	}

	return inside;
};

const ellipse = (cx: number, cy: number, rx: number, ry: number, turn = 0): TUv[] =>
	Array.from({ length: 48 }, (_, i) => {
		const a = (i / 48) * Math.PI * 2;
		const x = Math.cos(a) * rx;
		const y = Math.sin(a) * ry;

		return [
			cx + x * Math.cos(turn) - y * Math.sin(turn),
			cy + x * Math.sin(turn) + y * Math.cos(turn),
		];
	});

// Turned three-quarters to the left: the far cheek (on the right) is narrower and in shadow.
const FACE = smoothed(
	[
		[0.508, 0.152],
		[0.565, 0.161],
		[0.603, 0.196],
		[0.616, 0.245],
		[0.608, 0.293],
		[0.585, 0.333],
		[0.55, 0.36],
		[0.508, 0.37],
		[0.466, 0.361],
		[0.435, 0.334],
		[0.414, 0.294],
		[0.406, 0.245],
		[0.417, 0.197],
		[0.453, 0.162],
	],
	true,
);
const FACE_MIDDLE: TUv = [0.51, 0.266];
const HAIR = smoothed(
	[
		[0.508, 0.124],
		[0.583, 0.134],
		[0.632, 0.176],
		[0.65, 0.243],
		[0.654, 0.318],
		[0.664, 0.39],
		[0.69, 0.452],
		[0.728, 0.505],
		[0.7, 0.54],
		[0.66, 0.53],
		[0.5, 0.53],
		[0.34, 0.53],
		[0.29, 0.535],
		[0.312, 0.49],
		[0.338, 0.43],
		[0.354, 0.36],
		[0.36, 0.29],
		[0.368, 0.22],
		[0.392, 0.165],
		[0.44, 0.135],
	],
	true,
);
// Between the strands of hair: the face, the neck and the chest show through.
const HAIR_OPENING = smoothed(
	[
		[0.508, 0.16],
		[0.585, 0.172],
		[0.615, 0.245],
		[0.598, 0.33],
		[0.566, 0.38],
		[0.572, 0.43],
		[0.626, 0.472],
		[0.666, 0.53],
		[0.5, 0.56],
		[0.35, 0.53],
		[0.39, 0.47],
		[0.452, 0.43],
		[0.456, 0.38],
		[0.42, 0.33],
		[0.402, 0.245],
		[0.43, 0.172],
	],
	true,
);
const NECK = smoothed(
	[
		[0.468, 0.34],
		[0.552, 0.34],
		[0.566, 0.425],
		[0.64, 0.46],
		[0.69, 0.5],
		[0.632, 0.532],
		[0.558, 0.551],
		[0.5, 0.555],
		[0.438, 0.549],
		[0.372, 0.526],
		[0.33, 0.5],
		[0.38, 0.46],
		[0.455, 0.425],
	],
	true,
);
const BODY = smoothed(
	[
		[0.445, 0.43],
		[0.355, 0.455],
		[0.265, 0.497],
		[0.198, 0.55],
		[0.148, 0.63],
		[0.118, 0.75],
		[0.098, 0.9],
		[0.085, 1.03],
		[0.925, 1.03],
		[0.912, 0.88],
		[0.884, 0.74],
		[0.842, 0.622],
		[0.782, 0.532],
		[0.7, 0.475],
		[0.585, 0.43],
	],
	true,
);
// Her left arm, lit, its sleeve gathered in folds; her right arm in shadow, reaching to her hands.
const SLEEVE = smoothed(
	[
		[0.615, 0.775],
		[0.69, 0.722],
		[0.79, 0.7],
		[0.885, 0.712],
		[0.93, 0.77],
		[0.9, 0.84],
		[0.8, 0.862],
		[0.7, 0.858],
		[0.63, 0.838],
	],
	true,
);
const FAR_ARM = smoothed(
	[
		[0.17, 0.615],
		[0.252, 0.6],
		[0.335, 0.695],
		[0.425, 0.785],
		[0.405, 0.86],
		[0.3, 0.845],
		[0.205, 0.765],
		[0.152, 0.7],
	],
	true,
);
const NEAR_HAND = smoothed(
	[
		[0.37, 0.812],
		[0.42, 0.792],
		[0.5, 0.775],
		[0.575, 0.774],
		[0.63, 0.787],
		[0.676, 0.81],
		[0.712, 0.842],
		[0.69, 0.864],
		[0.64, 0.862],
		[0.58, 0.868],
		[0.5, 0.872],
		[0.43, 0.862],
		[0.385, 0.846],
	],
	true,
);
const FAR_HAND = smoothed(
	[
		[0.61, 0.842],
		[0.69, 0.83],
		[0.76, 0.836],
		[0.79, 0.862],
		[0.74, 0.89],
		[0.65, 0.892],
	],
	true,
);
// The folds of the lit sleeve, across the forearm.
const FOLDS: TUv[][] = [0, 1, 2, 3, 4, 5].map((i) => {
	const u = 0.66 + i * 0.045;

	return smoothed(
		[
			[u, 0.7],
			[u + 0.012, 0.75],
			[u - 0.004, 0.8],
			[u + 0.008, 0.865],
		],
		false,
	);
});

// Where the fingers of the hand on top part, draped over the other wrist.
const FINGERS: TUv[][] = [
	[
		[0.598, 0.79],
		[0.64, 0.842],
	],
	[
		[0.628, 0.8],
		[0.668, 0.85],
	],
	[
		[0.655, 0.81],
		[0.69, 0.853],
	],
];
const EYES = [
	{ outline: ellipse(0.466, 0.243, 0.021, 0.0075, -0.05), cx: 0.466, cy: 0.243 },
	{ outline: ellipse(0.552, 0.242, 0.019, 0.007, 0.05), cx: 0.552, cy: 0.242 },
];
const BROWS = [
	ellipse(0.466, 0.232, 0.03, 0.011, -0.08),
	ellipse(0.553, 0.231, 0.027, 0.011, 0.08),
];
const NOSE_SHADOW = smoothed(
	[
		[0.517, 0.25],
		[0.527, 0.25],
		[0.534, 0.3],
		[0.524, 0.316],
		[0.51, 0.318],
		[0.518, 0.3],
	],
	true,
);
const MOUTH = smoothed(
	[
		[0.473, 0.329],
		[0.49, 0.333],
		[0.507, 0.332],
		[0.524, 0.332],
		[0.542, 0.327],
		[0.526, 0.337],
		[0.507, 0.339],
		[0.488, 0.338],
	],
	true,
);
// The horizon is higher on her right (the viewer's left) than on her left.
const HORIZON_LEFT = 0.262;
const HORIZON_RIGHT = 0.31;
const horizonAt = (u: number) => (u < 0.5 ? HORIZON_LEFT : HORIZON_RIGHT);
const RIDGE_LEFT = smoothed(
	[
		[0, 0.222],
		[0.06, 0.19],
		[0.12, 0.214],
		[0.19, 0.175],
		[0.26, 0.205],
		[0.33, 0.188],
		[0.4, 0.226],
	],
	false,
);
const RIDGE_RIGHT = smoothed(
	[
		[0.6, 0.26],
		[0.68, 0.228],
		[0.76, 0.248],
		[0.84, 0.205],
		[0.92, 0.235],
		[1, 0.215],
	],
	false,
);
const ridgeAt = (ridge: TUv[], u: number) => {
	for (let i = 1; i < ridge.length; i++) {
		if (ridge[i][0] >= u) {
			const [u0, v0] = ridge[i - 1];
			const [u1, v1] = ridge[i];

			return v0 + ((v1 - v0) * (u - u0)) / (u1 - u0 || 1);
		}
	}

	return ridge[ridge.length - 1][1];
};
const ROAD = smoothed(
	[
		[0.05, 0.6],
		[0.2, 0.52],
		[0.08, 0.44],
		[0.26, 0.37],
		[0.15, 0.31],
		[0.3, 0.275],
	],
	false,
);
const LAKE: TUv[] = smoothed(
	[
		[0.66, 0.312],
		[0.82, 0.305],
		[1, 0.31],
		[1, 0.36],
		[0.86, 0.372],
		[0.7, 0.355],
	],
	true,
);
const BRIDGE = { top: 0.488, bottom: 0.512, left: 0.735, right: 0.885 };
const PARAPET = { top: 0.6, bottom: 0.625 };

const distanceToPolyline = (line: TUv[], u: number, v: number) => {
	let best = Number.POSITIVE_INFINITY;

	for (let i = 1; i < line.length; i++) {
		const [ax, ay] = [line[i - 1][0] * WIDTH, line[i - 1][1] * HEIGHT];
		const [bx, by] = [line[i][0] * WIDTH, line[i][1] * HEIGHT];
		const [px, py] = [u * WIDTH, v * HEIGHT];
		const dx = bx - ax;
		const dy = by - ay;
		const t = Math.min(
			Math.max(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1), 0),
			1,
		);
		best = Math.min(best, Math.hypot(px - ax - dx * t, py - ay - dy * t));
	}

	return best;
};

/** How bright the painting is at a point, 0 to 1: the light the glass will let through. */
const brightnessAt = (u: number, v: number) => {
	let light: number;
	const horizon = horizonAt(u);

	if (v < horizon) {
		// Darker high up, a pale haze at the horizon, and blue mountains in the distance.
		light = 0.34 + 0.3 * (v / horizon);
		const ridge = ridgeAt(u < 0.5 ? RIDGE_LEFT : RIDGE_RIGHT, u);

		if (v > ridge) {
			light = 0.5 - (v - ridge) * 0.8;
		}
	} else {
		light = 0.42 - Math.min((v - horizon) / 0.35, 1) * 0.2;

		if (isInside(LAKE, u, v)) {
			light = 0.46;
		}

		if (distanceToPolyline(ROAD, u, v) < 12) {
			light = 0.56;
		}

		if (u > BRIDGE.left && u < BRIDGE.right && v > BRIDGE.top && v < BRIDGE.bottom) {
			// Its arches let the light through.
			light =
				Math.sin(((u - BRIDGE.left) / (BRIDGE.right - BRIDGE.left)) * Math.PI * 4) > 0.3 &&
				v > 0.497
					? 0.55
					: 0.16;
		}

		if (v > PARAPET.top && v < PARAPET.bottom) {
			light = 0.4;
		} else if (v >= PARAPET.bottom) {
			light = 0.14;
		}
	}

	// The corners fall into shadow.
	light -= Math.max(0, Math.hypot((u - 0.5) * 1.1, v - 0.45) - 0.42) * 0.7;

	if (isInside(BODY, u, v)) {
		// Pleats run down from the neckline.
		light = 0.07 + (Math.sin(u * 150 - v * 18) > 0.75 && v < 0.7 ? 0.04 : 0);
	}

	if (isInside(FAR_ARM, u, v)) {
		light = 0.16 + (Math.sin(u * 60 + v * 90) > 0.4 ? 0.07 : 0);
	}

	if (isInside(SLEEVE, u, v)) {
		// Gathered folds of a lit sleeve.
		// Each fold lit on one side, in shadow on the other.
		const fold = FOLDS.findIndex(
			(line) =>
				ridgeAt(
					line.map(([x, y]) => [y, x] as TUv),
					v,
				) > u,
		);
		light = 0.22 + [0.15, 0.05, 0.12, 0.02, 0.16, 0.07, 0.11][fold < 0 ? FOLDS.length : fold];
		light += Math.sin(v * 70 + u * 20) * 0.03;
	}

	if (isInside(NECK, u, v)) {
		// In the chin's shadow at the top, lit across the chest, falling away to her left.
		light =
			0.82 -
			Math.max(0, 0.43 - v) * 3.2 -
			Math.max(0, u - 0.5) * 1.1 -
			Math.max(0, v - 0.505) * 2.4;

		// The embroidered hem of the neckline.
		if (!isInside(NECK, u, v + 0.009)) {
			light = 0.3;
		}
	}

	if (isInside(HAIR, u, v) && !isInside(HAIR_OPENING, u, v)) {
		// Dark, with a little light along the waves on the lit side.
		light = 0.1 + (u < 0.5 ? 0.05 : 0) + (Math.sin(v * 140 + u * 30) > 0.6 ? 0.05 : 0);
	}

	if (isInside(FACE, u, v)) {
		// In planes, lit from the left: forehead and near cheek bright, the far side and the jaw
		// falling into shadow.
		light =
			0.86 -
			Math.max(0, u - 0.47) * 2.9 -
			Math.max(0, v - 0.335) * 3.4 +
			(Math.hypot((u - 0.455) * WIDTH, (v - 0.29) * HEIGHT) < 42 ? 0.06 : 0) -
			(u > 0.585 ? 0.08 : 0);

		if (Math.hypot((u - 0.512) * WIDTH * 0.8, (v - 0.318) * HEIGHT) < 14) {
			light -= 0.14;
		}

		// The sockets of the eyes, soft.
		if (EYES.some((eye) => Math.hypot((u - eye.cx) * WIDTH, (v - eye.cy) * HEIGHT) < 34)) {
			light -= 0.1;
		}

		if (BROWS.some((brow) => isInside(brow, u, v))) {
			light -= 0.18;
		}

		if (isInside(NOSE_SHADOW, u, v)) {
			light -= 0.2;
		}

		if (EYES.some((eye) => isInside(eye.outline, u, v))) {
			light = 0.12;
		}

		if (isInside(MOUTH, u, v)) {
			light -= 0.3;
		}

		// The shadow under the lower lip, and the one under the chin.
		if (Math.hypot((u - 0.507) * WIDTH, (v - 0.348) * HEIGHT * 1.6) < 16) {
			light -= 0.12;
		}
	}

	if (isInside(FAR_HAND, u, v)) {
		light = 0.66 - (v - 0.82) * 2;
	}

	if (isInside(NEAR_HAND, u, v)) {
		light = 0.86 - Math.max(0, u - 0.45) * 0.6 - Math.max(0, v - 0.8) * 2;

		if (FINGERS.some((finger) => distanceToPolyline(finger, u, v) < 3.5)) {
			light -= 0.25;
		}
	}

	return Math.min(Math.max(light, 0), 1);
};

/** Dark to light, as glass lit from behind: deep navy, through blue, to ice. */
const GLASS = ["#040a1f", "#0a1c45", "#113c75", "#1d66aa", "#3d97d4", "#84cbee", "#d6f5ff"].map(
	rgbOf,
);

const glassOf = (brightness: number): TRgb => {
	const at = Math.min(Math.max(brightness, 0), 1) * (GLASS.length - 1);
	const below = Math.min(Math.floor(at), GLASS.length - 2);

	return mixRgb(GLASS[below], GLASS[below + 1], at - below);
};

/** How close together the mesh's points sit at a point, in pixels: finest where the face is read. */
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

/** Points along an outline, about a spacing apart, as page positions. */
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

/** The points of the mesh: the outlines the eye reads first, then the rest filled in evenly. */
const meshPoints = (): TVec[] => {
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

/** The Delaunay triangles between points (Bowyer–Watson), each as three indices into them. */
const triangulate = (points: TVec[]): [number, number, number][] => {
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

const STROKE = ShapeSchema.shape.stroke.parse({});
const strokeOf = (color: string, width: number) => ({
	...STROKE,
	enabled: true,
	paint: { kind: "solid" as const, color },
	width,
	cap: "round" as const,
	join: "round" as const,
});

/**
 * A portrait in light and glass: the famous half-length sitter as a low-poly mesh, each facet
 * the color of the painting beneath it turned to blue light, its wires glowing, a scan sweeping
 * down that lights them as it passes, and the whole mesh trembling a little.
 */
export const createMonaLisaDoc = (): TDoc => {
	const spots = meshPoints();
	const corners = triangulate(spots);
	const points = spots.map((spot) => makePoint(spot));
	const edgeIds = new Map<string, string>();
	const edges = [];

	for (const [a, b, c] of corners) {
		for (const [p, q] of [
			[a, b],
			[b, c],
			[c, a],
		]) {
			const key = p < q ? `${p},${q}` : `${q},${p}`;

			if (!edgeIds.has(key)) {
				const edge = makeEdge(points[p].id, points[q].id);
				edgeIds.set(key, edge.id);
				edges.push(edge);
			}
		}
	}

	// The mesh trembles: the same wiggle on every layer of it moves each point alike.
	const tremble = () => ({ ...newEffect("wiggle"), amount: 1.6 });
	const middle: TVec = [WIDTH / 2, HEIGHT / 2];

	const facets = newShape({
		name: "Facets",
		points,
		edges,
		origin: middle,
		stroke: { ...STROKE, enabled: false },
		effects: [tremble()],
	});
	// Each facet the painting's color under it, as light: sampled at its corners and middle.
	const byId = new Map(points.map((point) => [point.id, point]));
	const light = randomFrom(77);

	for (const surface of topologyOf(facets).surfaces) {
		const around = surface.boundary.flatMap((half) => byId.get(half.from) ?? []);

		if (around.length === 0) {
			continue;
		}

		const cx = around.reduce((sum, point) => sum + point.x, 0) / around.length;
		const cy = around.reduce((sum, point) => sum + point.y, 0) / around.length;
		const samples = [[cx, cy], ...around.map((point) => [(point.x + cx) / 2, (point.y + cy) / 2])];
		const brightness =
			samples.reduce((sum, [x, y]) => sum + brightnessAt(x / WIDTH, y / HEIGHT), 0) /
			samples.length;
		// Cut glass: each facet a little lighter or darker than its neighbors.
		const glint = (light() - 0.5) * 0.07;
		const color = glassOf(brightness + glint);
		facets.surfaces[surface.key] = { kind: "solid", color: hexOf(color) };
	}

	const wires = newShape({
		name: "Wires",
		points: points.map((point) => ({ ...point })),
		edges: edges.map((edge) => ({ ...edge })),
		origin: middle,
		stroke: strokeOf(`${WIRE}59`, 0.9),
		glow: { enabled: true, color: null, radius: 6, strength: 0.7 },
		dots: { enabled: true, placement: "everyPoint", shape: "circle", size: 2.2, color: `${ICE}99` },
		effects: [tremble()],
	});

	// The scan: a band that sweeps down the loop. The wires light up in a long soft trail above
	// its line, as a gradient in their stroke that slides down with it, so nothing ends hard.
	const bandHeight = 220;
	const trail = 200;
	// From above the artboard to below it, the trail included, so the loop starts over unseen.
	const sweptFrom = -bandHeight - 40;
	const sweptTo = HEIGHT + trail + 20;
	const scanLight = (top: number) => ({
		kind: "linear" as const,
		stops: [
			{ offset: 0, color: `${ICE}00` },
			{ offset: 0.45, color: `${ICE}26` },
			{ offset: 0.8, color: `${ICE}99` },
			{ offset: 0.96, color: ICE },
			{ offset: 1, color: `${ICE}00` },
		],
		gradientAngle: 90,
		span: "shape" as const,
		// In shares of the mesh's box, which is the artboard: from the trail's top to the line.
		gradientLine: [
			[0.5, (top - trail) / HEIGHT],
			[0.5, (top + bandHeight) / HEIGHT],
		] as [TVec, TVec],
	});
	const litWires = newShape({
		name: "Lit wires",
		points: points.map((point) => ({ ...point })),
		edges: edges.map((edge) => ({ ...edge })),
		origin: middle,
		stroke: { ...strokeOf(ICE, 1.6), paint: scanLight(sweptFrom) },
		effects: [tremble()],
	});
	const glowBand = rectShape(0, 0, WIDTH, bandHeight, {
		name: "Scan glow",
		stroke: { ...STROKE, enabled: false },
		blend: "add",
		fill: {
			kind: "linear",
			stops: [
				{ offset: 0, color: "#3f9ad600" },
				{ offset: 0.85, color: "#3f9ad633" },
				{ offset: 1, color: "#86cdef66" },
			],
			gradientAngle: 90,
			span: "shape",
		},
	});
	const scanLine = rectShape(0, bandHeight - 2, WIDTH, 2, {
		name: "Scan line",
		stroke: { ...STROKE, enabled: false },
		fill: { kind: "solid", color: ICE },
		glow: { enabled: true, color: WIRE, radius: 16, strength: 1.6 },
	});
	const tracks: TTrack[] = [
		{
			id: newId(),
			shapeId: litWires.id,
			property: "stroke.paint",
			keys: [
				{ id: newId(), time: 0, value: scanLight(sweptFrom), ease: "linear" },
				{ id: newId(), time: LOOP, value: scanLight(sweptTo), ease: "linear" },
			],
		},
	];

	for (const swept of [glowBand, scanLine]) {
		tracks.push({
			id: newId(),
			shapeId: swept.id,
			property: "transform.y",
			keys: [
				{ id: newId(), time: 0, value: sweptFrom, ease: "linear" },
				{ id: newId(), time: LOOP, value: sweptTo, ease: "linear" },
			],
		});
	}

	// What the instrument draws over the portrait: a frame, a reticle on the face, its marks.
	const hud = makeGroup("Readout");
	const hudStroke = strokeOf(`${WIRE}aa`, 1.5);
	const inset = 44;
	const arm = 70;
	const brackets = [
		[
			[inset, inset + arm],
			[inset, inset],
			[inset + arm, inset],
		],
		[
			[WIDTH - inset - arm, inset],
			[WIDTH - inset, inset],
			[WIDTH - inset, inset + arm],
		],
		[
			[WIDTH - inset, HEIGHT - inset - arm],
			[WIDTH - inset, HEIGHT - inset],
			[WIDTH - inset - arm, HEIGHT - inset],
		],
		[
			[inset + arm, HEIGHT - inset],
			[inset, HEIGHT - inset],
			[inset, HEIGHT - inset - arm],
		],
	].map((spots, i) =>
		polylineShape(spots as TVec[], false, {
			name: `Corner ${i + 1}`,
			groupId: hud.id,
			stroke: hudStroke,
			glow: { enabled: true, color: null, radius: 6, strength: 0.8 },
		}),
	);
	const ticks = polylineShape(
		Array.from(
			{ length: 2 },
			(_, i): TVec => [inset - 16, inset + 120 + i * (HEIGHT - 2 * inset - 240)],
		),
		false,
		{
			name: "Scale",
			groupId: hud.id,
			stroke: { ...strokeOf(`${WIRE}66`, 8), cap: "butt", dashLength: 1.5, dashGap: 22 },
		},
	);
	const faceMiddle: TVec = [FACE_MIDDLE[0] * WIDTH, FACE_MIDDLE[1] * HEIGHT];
	const reticle = ellipseShape(faceMiddle[0], faceMiddle[1], 230, 230, {
		name: "Reticle",
		groupId: hud.id,
		stroke: { ...strokeOf(`${ICE}a6`, 2.2), dashLength: 22, dashGap: 16, cap: "butt" },
		glow: { enabled: true, color: null, radius: 8, strength: 0.7 },
		effects: [{ ...newEffect("flow"), amount: -2 }],
	});
	const reticleInner = ellipseShape(faceMiddle[0], faceMiddle[1], 252, 252, {
		name: "Reticle ring",
		groupId: hud.id,
		stroke: { ...strokeOf(`${WIRE}8c`, 1.5), dashLength: 2, dashGap: 10, cap: "butt" },
		effects: [{ ...newEffect("flow"), amount: 3 }],
	});
	const crosshairs = [
		[
			[faceMiddle[0] - 290, faceMiddle[1]],
			[faceMiddle[0] - 250, faceMiddle[1]],
		],
		[
			[faceMiddle[0] + 250, faceMiddle[1]],
			[faceMiddle[0] + 290, faceMiddle[1]],
		],
		[
			[faceMiddle[0], faceMiddle[1] - 290],
			[faceMiddle[0], faceMiddle[1] - 250],
		],
		[
			[faceMiddle[0], faceMiddle[1] + 250],
			[faceMiddle[0], faceMiddle[1] + 290],
		],
	].map((spots, i) =>
		polylineShape(spots as TVec[], false, {
			name: `Mark ${i + 1}`,
			groupId: hud.id,
			stroke: strokeOf(`${ICE}cc`, 2),
			glow: { enabled: true, color: WIRE, radius: 8, strength: 1 },
		}),
	);

	// Light caught in the eyes, and sparks on the mesh that flare one after another.
	const flare = (shape: TShape, moment: number, length: number) => {
		for (const property of ["transform.scaleX", "transform.scaleY"]) {
			tracks.push({
				id: newId(),
				shapeId: shape.id,
				property,
				keys: [
					{ id: newId(), time: Math.max(moment - 0.3, 0), value: 0, ease: "backOut" },
					{ id: newId(), time: moment, value: 1, ease: "easeIn" },
					{ id: newId(), time: Math.min(moment + length, LOOP), value: 0, ease: "linear" },
				],
			});
		}
	};
	const sparkAt = (at: TVec, size: number, name: string) =>
		polygonShape(
			at[0],
			at[1],
			size,
			size,
			{ cornerCount: 4, innerRadiusShare: 0.22, hasSpokes: false },
			{
				name,
				fill: { kind: "solid", color: "#ffffff" },
				stroke: { ...STROKE, enabled: false },
				glow: { enabled: true, color: WIRE, radius: 12, strength: 1.8 },
			},
		);
	const glints = EYES.map((eye, i) => {
		const glint = sparkAt(
			[(eye.cx + 0.006) * WIDTH, (eye.cy - 0.002) * HEIGHT],
			9,
			`Eye glint ${i + 1}`,
		);
		flare(glint, 1.6 + i * 0.12, 1.4);

		return glint;
	});
	const sparkle = randomFrom(31);
	const sparks = Array.from({ length: 9 }, (_, i) => {
		const point = points[Math.floor(sparkle() * points.length)];
		const spark = sparkAt([point.x, point.y], 10 + sparkle() * 8, `Spark ${i + 1}`);
		flare(spark, 0.4 + (i * (LOOP - 1)) / 9, 0.8);

		return spark;
	});

	const sparksGroup = makeGroup("Sparks");

	for (const spark of [...glints, ...sparks]) {
		spark.groupId = sparksGroup.id;
	}

	const portrait = makeGroup("Portrait");
	facets.groupId = portrait.id;
	wires.groupId = portrait.id;
	const scan = makeGroup("Scan");

	for (const part of [litWires, glowBand, scanLine]) {
		part.groupId = scan.id;
	}

	return newDoc({
		name: "Mona Lisa",
		width: WIDTH,
		height: HEIGHT,
		background: {
			color: NIGHT,
			isTransparent: false,
			pattern: "dots",
			patternColor: `${WIRE}1f`,
			patternSize: 24,
			patternLineWidth: 0.8,
		},
		shapes: [
			facets,
			wires,
			litWires,
			glowBand,
			scanLine,
			...brackets,
			ticks,
			reticleInner,
			reticle,
			...crosshairs,
			...glints,
			...sparks,
		],
		groups: [portrait, scan, hud, sparksGroup],
		animation: { duration: LOOP, framesPerSecond: 24, tracks },
		palette: [ICE, WIRE, "#3f9ad6", "#1f6aae", "#113e78", "#0a1d47", NIGHT, "#ffffff"],
	});
};
