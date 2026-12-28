import { HEIGHT, WIDTH } from "./colors";

// The portrait as a painting would have it, in shares of the artboard.

export type TUv = [number, number];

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
export const isInside = (outline: TUv[], u: number, v: number) => {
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

export const FACE = smoothed(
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

export const FACE_MIDDLE: TUv = [0.51, 0.266];

export const HAIR = smoothed(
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

export const HAIR_OPENING = smoothed(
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

export const NECK = smoothed(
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

export const BODY = smoothed(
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

export const SLEEVE = smoothed(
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

export const FAR_ARM = smoothed(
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

export const NEAR_HAND = smoothed(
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

export const FAR_HAND = smoothed(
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

export const FOLDS: TUv[][] = [0, 1, 2, 3, 4, 5].map((i) => {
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

export const FINGERS: TUv[][] = [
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

export const EYES = [
	{ outline: ellipse(0.466, 0.243, 0.021, 0.0075, -0.05), cx: 0.466, cy: 0.243 },
	{ outline: ellipse(0.552, 0.242, 0.019, 0.007, 0.05), cx: 0.552, cy: 0.242 },
];

export const BROWS = [
	ellipse(0.466, 0.232, 0.03, 0.011, -0.08),
	ellipse(0.553, 0.231, 0.027, 0.011, 0.08),
];

export const NOSE_SHADOW = smoothed(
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

export const MOUTH = smoothed(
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
export const HORIZON_LEFT = 0.262;

export const HORIZON_RIGHT = 0.31;

const horizonAt = (u: number) => (u < 0.5 ? HORIZON_LEFT : HORIZON_RIGHT);

export const RIDGE_LEFT = smoothed(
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

export const RIDGE_RIGHT = smoothed(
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

export const ROAD = smoothed(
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

export const LAKE: TUv[] = smoothed(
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

export const BRIDGE = { top: 0.488, bottom: 0.512, left: 0.735, right: 0.885 };

export const PARAPET = { top: 0.6, bottom: 0.625 };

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
export const brightnessAt = (u: number, v: number) => {
	let light: number;
	const horizon = horizonAt(u);

	if (v < horizon) {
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

	light -= Math.max(0, Math.hypot((u - 0.5) * 1.1, v - 0.45) - 0.42) * 0.7;

	if (isInside(BODY, u, v)) {
		light = 0.07 + (Math.sin(u * 150 - v * 18) > 0.75 && v < 0.7 ? 0.04 : 0);
	}

	if (isInside(FAR_ARM, u, v)) {
		light = 0.16 + (Math.sin(u * 60 + v * 90) > 0.4 ? 0.07 : 0);
	}

	if (isInside(SLEEVE, u, v)) {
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
		light =
			0.82 -
			Math.max(0, 0.43 - v) * 3.2 -
			Math.max(0, u - 0.5) * 1.1 -
			Math.max(0, v - 0.505) * 2.4;

		if (!isInside(NECK, u, v + 0.009)) {
			light = 0.3;
		}
	}

	if (isInside(HAIR, u, v) && !isInside(HAIR_OPENING, u, v)) {
		light = 0.1 + (u < 0.5 ? 0.05 : 0) + (Math.sin(v * 140 + u * 30) > 0.6 ? 0.05 : 0);
	}

	if (isInside(FACE, u, v)) {
		light =
			0.86 -
			Math.max(0, u - 0.47) * 2.9 -
			Math.max(0, v - 0.335) * 3.4 +
			(Math.hypot((u - 0.455) * WIDTH, (v - 0.29) * HEIGHT) < 42 ? 0.06 : 0) -
			(u > 0.585 ? 0.08 : 0);

		if (Math.hypot((u - 0.512) * WIDTH * 0.8, (v - 0.318) * HEIGHT) < 14) {
			light -= 0.14;
		}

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
