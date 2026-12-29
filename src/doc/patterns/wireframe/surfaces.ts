import { clamp, lerp, smoothstep, TAU } from "#/lib/math";
import { cross3, type TVec3, unit3 } from "#/lib/vector3";

import { throwAt } from "../shared/shares";

import { gridMesh, type IWireMesh, joinedMesh, weldedMesh } from "./mesh";
import { turnedOutline } from "./solids";

/** What a thing is made by, besides its shape. */
export interface IMadeBy {
	lines: number;
	form: number;
	/** How far through its loop it is, for what moves in ways of its own. */
	flow: number;
	seed: number;
}

/** A tube round a line that closes on itself. */
const tubeRound = (
	lineAt: (share: number) => TVec3,
	{ along, round, radius }: { along: number; round: number; radius: number },
) => {
	const small = 1e-4;

	return gridMesh(
		along,
		round,
		(row, place) => {
			const share = row / along;
			const at = lineAt(share);
			const [before, after] = [lineAt(share - small), lineAt(share + small)];
			const way = unit3([after[0] - before[0], after[1] - before[1], after[2] - before[2]]);
			// Out from the middle, which is never along the line: so the tube is never wrung.
			const side = unit3(cross3(way, at));
			const out = cross3(side, way);
			const angle = (place / round) * TAU;
			const [cos, sin] = [Math.cos(angle) * radius, Math.sin(angle) * radius];

			return [
				at[0] + out[0] * cos + side[0] * sin,
				at[1] + out[1] * cos + side[1] * sin,
				at[2] + out[2] * cos + side[2] * sin,
			];
		},
		{ wrapsRows: true, wrapsAcross: true },
	);
};

export const ring = ({ lines, form }: IMadeBy) => {
	const radius = lerp(0.04, 0.5, form);

	return tubeRound(
		(share) => [Math.cos(share * TAU) * (1 - radius), 0, Math.sin(share * TAU) * (1 - radius)],
		{ along: lines, round: Math.max(Math.round(lines * lerp(0.25, 0.6, form)), 3), radius },
	);
};

export const knot = ({ lines, form, seed }: IMadeBy) => {
	const radius = lerp(0.03, 0.27, form);
	const [turns, laps] = [
		[2, 3],
		[3, 2],
		[2, 5],
		[3, 4],
	][Math.abs(seed) % 4];

	return tubeRound(
		(share) => {
			const angle = share * TAU * turns;
			const out = 0.62 + 0.3 * Math.cos(share * TAU * laps);

			return [Math.cos(angle) * out, Math.sin(share * TAU * laps) * 0.34, Math.sin(angle) * out];
		},
		{ along: lines * 3, round: Math.max(Math.round(lines * lerp(0.15, 0.4, form)), 3), radius },
	);
};

/** A band with half a turn in it, so it has one side. */
export const band = ({ lines, form, flow }: IMadeBy): IWireMesh => {
	const across = Math.max(Math.round(lines * form * 0.3), 1);
	const wide = lerp(0.1, 0.55, form);
	const spotAt = (share: number, place: number): TVec3 => {
		const angle = share * TAU;
		const off = (place / across - 0.5) * 2 * wide;
		const lean = angle / 2 + flow * Math.PI;
		const out = 0.72 + off * Math.cos(lean) * 0.8;

		return [Math.cos(angle) * out, off * Math.sin(lean), Math.sin(angle) * out];
	};

	return gridMesh(Math.max(lines, 3) * 2, across, (row, place) =>
		spotAt(row / (Math.max(lines, 3) * 2), place),
	);
};

/** A few cups and vases, as their outlines from the rim down. */
const VASES: [number, number][][] = [
	[
		[0.72, -1],
		[0.7, -0.7],
		[0.55, -0.35],
		[0.24, -0.08],
		[0.14, 0.1],
		[0.17, 0.28],
		[0.13, 0.45],
		[0.14, 0.72],
		[0.34, 0.9],
		[0.6, 1],
	],
	[
		[0.36, -1],
		[0.26, -0.82],
		[0.3, -0.62],
		[0.68, -0.25],
		[0.76, 0.1],
		[0.62, 0.5],
		[0.36, 0.82],
		[0.4, 1],
	],
	[
		[0.95, -0.7],
		[0.88, -0.35],
		[0.62, 0],
		[0.28, 0.22],
		[0.18, 0.36],
		[0.3, 0.52],
		[0.46, 0.62],
	],
	[
		[0.2, -1],
		[0.17, -0.7],
		[0.22, -0.4],
		[0.5, -0.05],
		[0.7, 0.35],
		[0.66, 0.75],
		[0.42, 1],
	],
];

const throughAll = (spots: [number, number][], share: number): [number, number] => {
	const at = clamp(share, 0, 1) * (spots.length - 1);
	const i = Math.min(Math.floor(at), spots.length - 2);
	const t = at - i;
	const [a, b, c, d] = [
		spots[Math.max(i - 1, 0)],
		spots[i],
		spots[i + 1],
		spots[Math.min(i + 2, spots.length - 1)],
	];
	const mixed = (axis: 0 | 1) =>
		0.5 *
		(2 * b[axis] +
			(c[axis] - a[axis]) * t +
			(2 * a[axis] - 5 * b[axis] + 4 * c[axis] - d[axis]) * t * t +
			(3 * b[axis] - a[axis] - 3 * c[axis] + d[axis]) * t * t * t);

	return [Math.max(mixed(0), 0.08), mixed(1)];
};

export const vase = ({ lines, form, seed }: IMadeBy) => {
	const outline = VASES[Math.abs(seed) % VASES.length];
	const rows = Math.max(Math.round(lines * 1.1), 3);
	const wide = lerp(0.55, 1.45, form);

	return turnedOutline(
		Array.from({ length: rows + 1 }, (_, i) => {
			const [out, down] = throughAll(outline, i / rows);

			return [out * wide, down];
		}),
		Math.max(lines, 3),
	);
};

/** A horn that winds about itself and widens as it goes. */
export const shell = ({ lines, form }: IMadeBy): IWireMesh => {
	const turns = lerp(1.6, 4.2, form);
	const along = Math.max(Math.round(lines * turns * 0.75), 6);
	const round = Math.max(Math.round(lines * 0.5), 3);
	const grows = Math.log(26) / turns;
	// Each coil just touches the one before it, however fast they grow.
	const rises = 0.43 * ((Math.exp(grows) + 1) / (Math.exp(grows) - 1));

	return gridMesh(
		along,
		round,
		(row, place) => {
			const far = (row / along) * turns;
			const large = Math.exp(grows * (far - turns));
			const angle = far * TAU;
			const mouth = (place / round) * TAU;
			const out = large * (0.56 + 0.42 * Math.cos(mouth));

			return [
				Math.cos(angle) * out,
				large * (rises + 0.44 * Math.sin(mouth)) - 0.72,
				Math.sin(angle) * out,
			];
		},
		{ wrapsAcross: true },
	);
};

/** A flat ring; `form` is how wide its hole is. */
export const disc = ({ lines, form }: IMadeBy): IWireMesh => {
	const inner = lerp(0.04, 0.94, form);
	const rows = Math.max(Math.round(lines * 0.35 * (1 - inner)), 1);

	return gridMesh(
		rows,
		Math.max(lines, 3) * 2,
		(row, place) => {
			const angle = (place / (Math.max(lines, 3) * 2)) * TAU;
			const out = lerp(inner, 1, row / rows);

			return [Math.cos(angle) * out, 0, Math.sin(angle) * out];
		},
		{ wrapsAcross: true },
	);
};

/** Steps winding up round an axis; `form` is how wide they are. */
export const spiral = ({ lines, form }: IMadeBy): IWireMesh => {
	const turns = 2;
	const steps = Math.max(lines, 3) * turns;
	const across = Math.max(Math.round(lines * 0.12 * form), 1);
	const inner = lerp(0.9, 0.06, form);

	return gridMesh(steps, across, (row, place) => {
		const angle = (row / steps) * turns * TAU;
		const out = lerp(inner, 1, place / across) * 0.62;

		return [Math.cos(angle) * out, 1 - (row / steps) * 2, Math.sin(angle) * out];
	});
};

/** A sheet that sinks into a hole in its middle; `form` is how deep. */
export const funnel = ({ lines, form }: IMadeBy): IWireMesh => {
	const rows = Math.max(Math.round(lines * 0.7), 2);
	const [narrow, deep] = [0.045, lerp(0.05, 2.2, form)];

	return gridMesh(
		rows,
		Math.max(lines, 3),
		(row, place) => {
			const angle = (place / Math.max(lines, 3)) * TAU;
			// Rings are closer together the further down they are, as squares on the sheet would be.
			const out = narrow * (1 / narrow) ** (1 - row / rows);
			const down = deep * (narrow / out) ** 0.55 * 1.6;

			return [Math.cos(angle) * out, down - deep * 0.3, Math.sin(angle) * out];
		},
		{ wrapsAcross: true },
	);
};

/** A tube you look down; `form` is how far it winds. */
export const tunnel = ({ lines, form, flow }: IMadeBy): IWireMesh => {
	const sides = Math.max(lines, 3);
	const apart = clamp(TAU / sides, 0.12, 1.2);
	const rows = Math.min(Math.round(16 / apart), 110) + 1;
	// The first and last rings stay at the tunnel's ends, or a ring would blink out while it's in view.
	const end = 3.4 - (rows - 1) * apart;
	// The rings come nearer by whole steps, so the last frame is the first.
	const again = Math.max(Math.round(3 / apart), 1);
	const gone = again * (flow - Math.floor(flow));
	const into = gone - Math.floor(gone);
	const mesh = gridMesh(
		rows,
		sides,
		(row, place) => {
			const far = clamp(3.4 - (row - into) * apart, end, 3.4);
			const angle = (place / sides) * TAU;
			const winds = form * Math.min(far - 1.5, 0) * 0.5;
			const aside = Math.sin(winds * 0.9) * form * 2.2;
			const down = (1 - Math.cos(winds * 0.7)) * form * 1.4;

			return [Math.cos(angle) + aside, Math.sin(angle) + down, far];
		},
		{ wrapsAcross: true },
	);

	return { ...mesh, rolls: { gone, again, rows, across: sides } };
};

/** How far the land goes in what it's made of, away from you and to the sides. */
const LAND = { near: 2.6, far: 15.4, aside: 10, repeats: 9 };

/** How high rolling land is, the same again each `LAND.repeats` away from you. */
const heightOf = (x: number, z: number, seed: number) => {
	let [height, strong] = [0, 0.62];

	for (const [octave, cell] of [3, 1.5, 0.75].entries()) {
		const again = Math.round(LAND.repeats / cell);
		const [u, v] = [x / cell, z / cell];
		const [i, j] = [Math.floor(u), Math.floor(v)];
		const [s, t] = [smoothstep(0, 1, u - i), smoothstep(0, 1, v - j)];
		const at = (dx: number, dz: number) =>
			throwAt(i + dx, (((j + dz) % again) + again) % again, seed * 31 + octave * 977);
		height += lerp(lerp(at(0, 0), at(1, 0), s), lerp(at(0, 1), at(1, 1), s), t) * strong;
		strong *= 0.45;
	}

	return height;
};

/** Land away to the horizon; `form` is how high it rises to either side of the way through it. */
export const land = ({ lines, form, flow, seed }: IMadeBy): IWireMesh => {
	const again = Math.max(Math.round(lines / 2), 3);
	const step = LAND.repeats / again;
	const rows = Math.min(Math.ceil((LAND.near + LAND.far) / step), 150) + 1;
	// The first and last rows stay at the land's ends, or a row would blink out while it's in view.
	const end = LAND.near + step - (rows - 1) * step;
	const half = Math.min(Math.ceil(LAND.aside / step), 60);
	const gone = (flow - Math.floor(flow)) * again;
	const into = gone - Math.floor(gone);

	const mesh = gridMesh(rows, half * 2, (row, place) => {
		const x = (place - half) * step;
		const z = clamp(LAND.near + step - (row - into) * step, end, LAND.near + step);
		const away = z - gone * step;
		const rises = smoothstep(0.25, 3.4, Math.abs(x)) * 0.95 + 0.05;

		return [x, -Math.max(heightOf(x, away, seed) - 0.22, 0) * rises * form * 7.5, z];
	});

	return { ...mesh, rolls: { gone, again, rows, across: half * 2 } };
};

/** Water that something fell into; `form` is how high its rings stand. */
export const ripples = ({ lines, form, flow }: IMadeBy): IWireMesh => {
	const pieces = Math.max(lines, 2);

	return gridMesh(pieces, pieces, (row, place) => {
		const [x, z] = [(place / pieces) * 2 - 1, 1 - (row / pieces) * 2];
		const out = Math.hypot(x, z);
		const high = Math.cos((out * 3.2 - flow) * TAU) * Math.exp(-out * 1.9);

		return [x, -high * form * 0.6, z];
	});
};

const block = (
	[x, z]: [number, number],
	[wide, deep]: [number, number],
	high: number,
	floors: number,
): IWireMesh => {
	const corners = [
		[-1, -1],
		[1, -1],
		[1, 1],
		[-1, 1],
	].map(([a, b]) => [x + a * wide, z + b * deep]);
	const walls = gridMesh(
		floors,
		4,
		(row, place) => [corners[place][0], -high * (1 - row / floors), corners[place][1]],
		{ wrapsAcross: true },
	);

	return {
		...walls,
		faces: [...walls.faces, [3, 2, 1, 0], [0, 1, 2, 3].map((i) => i + floors * 4)],
	};
};

/** Blocks of houses on a plate; `form` is how high they get. */
export const city = ({ lines, form, seed }: IMadeBy): IWireMesh => {
	const across = Math.max(lines, 2);
	const step = 2 / across;
	const plate = gridMesh(across, across, (row, place) => [place * step - 1, 0, row * step - 1]);
	const blocks = Array.from({ length: across * across }, (_, i) => {
		const [row, place] = [Math.floor(i / across), i % across];
		const thrown = (nth: number) => throwAt(row * 7 + nth * 131, place, seed * 17 + 5);
		const [x, z] = [(place + 0.5) * step - 1, (row + 0.5) * step - 1];
		const middling = Math.exp(-(x * x + z * z) * 2.4);
		const high = (0.05 + middling * thrown(1) ** 1.6 * 1.7 + thrown(2) * 0.12) * form * 1.5;

		if (thrown(3) < 0.16 || high < 0.01) {
			return null;
		}

		const [wide, deep] = [thrown(4), thrown(5)].map((one) => step * lerp(0.28, 0.42, one));
		const floors = Math.max(Math.round(high / 0.16), 1);
		const low = block([x, z], [wide, deep], high, floors);

		// A tall one has a narrower one on top.
		return high > 0.5 && thrown(6) < 0.6
			? joinedMesh([
					low,
					(({ spots, ...rest }) => ({
						...rest,
						spots: spots.map(([a, b, c]): TVec3 => [a, b - high, c]),
					}))(block([x, z], [wide * 0.55, deep * 0.55], high * 0.35, 2)),
				])
			: low;
	}).filter((one) => one !== null);

	// Every block is shut, but the plate isn't: its underside hides what's over it as well.
	return { ...joinedMesh([plate, ...blocks]), isClosed: false };
};

/** A cube in four directions, seen in three. It turns through the fourth. */
export const hypercube = ({ lines, form, flow }: IMadeBy): IWireMesh => {
	const angle = (flow + form * 0.25) * TAU;
	const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
	const spotAt = (corner: number[]): TVec3 => {
		const [x, y, z, w] = corner;
		const [a, d] = [x * cos - w * sin, x * sin + w * cos];
		const near = 1 / (2.6 - d);

		return [a * near * 0.92, y * near * 0.92, z * near * 0.92];
	};
	const pieces = Math.max(Math.round(lines), 1);
	const faces: IWireMesh[] = [];

	for (let one = 0; one < 4; one++) {
		for (let other = one + 1; other < 4; other++) {
			const [left, last] = [0, 1, 2, 3].filter((axis) => axis !== one && axis !== other);

			for (const [a, b] of [
				[-1, -1],
				[-1, 1],
				[1, -1],
				[1, 1],
			]) {
				faces.push(
					gridMesh(pieces, pieces, (row, place) => {
						const corner = [0, 0, 0, 0];
						corner[one] = (place / pieces) * 2 - 1;
						corner[other] = (row / pieces) * 2 - 1;
						corner[left] = a;
						corner[last] = b;

						return spotAt(corner);
					}),
				);
			}
		}
	}

	// It's a frame: faces that hid others would leave a plain box.
	return { ...weldedMesh(joinedMesh(faces)), faces: [] };
};

/** A sun of level bars, narrower the lower they are; `form` is how much of it is open. */
export const sun = ({ lines, form, flow }: IMadeBy): IWireMesh => {
	const many = Math.max(lines, 2);
	const into = flow - Math.floor(flow);
	const spots: TVec3[] = [];
	const ways: number[][] = [];
	const put = (points: TVec3[], isShut = false) => {
		const first = spots.length;
		spots.push(...points);
		ways.push([...points.map((_, i) => first + i), ...(isShut ? [first] : [])]);
	};

	for (let i = 0; i < many; i++) {
		const down = ((i + into) / many) ** lerp(1, 0.55, form) * 2 - 1;
		const half = Math.sqrt(Math.max(1 - down * down, 0));
		put([
			[-half, down, 0],
			[half, down, 0],
		]);
	}

	put(
		Array.from({ length: 96 }, (_, i): TVec3 => {
			const angle = (i / 96) * TAU;

			return [Math.cos(angle), Math.sin(angle), 0];
		}),
		true,
	);

	return { spots, ways, faces: [ways[ways.length - 1].slice(0, -1)], isClosed: false };
};
