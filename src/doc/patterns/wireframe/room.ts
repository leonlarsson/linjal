import { clamp, degToRad, TAU } from "#/lib/math";
import { type TVec3, unit3 } from "#/lib/vector3";

import { throwAt, throwOfId } from "../shared/shares";

import type { IWireMesh } from "./mesh";
import { crystal, cube, dodecahedron, globe, icosahedron, octahedron, pyramid } from "./solids";
import {
	band,
	city,
	disc,
	funnel,
	hypercube,
	type IMadeBy,
	knot,
	land,
	ring,
	ripples,
	shell,
	spiral,
	sun,
	tunnel,
	vase,
} from "./surfaces";
import type { TWireframe, TWireShape, TWireThing } from "./wireframeSchema";

const pieces = (lines: number) => clamp(lines, 1, 24);

/** How each shape is made. */
const MADE: Record<TWireShape, (by: IMadeBy) => IWireMesh> = {
	cube: ({ lines }) => cube(pieces(lines)),
	pyramid: ({ lines }) => pyramid(Math.max(lines, 3)),
	octahedron: ({ lines }) => octahedron(pieces(lines)),
	dodecahedron: ({ lines }) => dodecahedron(pieces(lines)),
	icosahedron: ({ lines }) => icosahedron(pieces(lines)),
	crystal: ({ lines, form }) => crystal(Math.max(lines, 3), form),
	globe: ({ lines, form }) => globe(Math.max(lines, 3), form),
	ring: (by) => ring({ ...by, lines: Math.max(by.lines, 3) }),
	knot: (by) => knot({ ...by, lines: Math.max(by.lines, 4) }),
	band,
	vase,
	shell: (by) => shell({ ...by, lines: Math.max(by.lines, 5) }),
	disc,
	spiral,
	funnel,
	tunnel,
	land,
	ripples,
	city: (by) => city({ ...by, lines: Math.min(by.lines, 26) }),
	hypercube: (by) => hypercube({ ...by, lines: Math.min(by.lines, 12) }),
	sun,
};

/** What moves by itself as Flow does, and needn't be turned. */
export const RUNS: ReadonlySet<TWireShape> = new Set([
	"tunnel",
	"land",
	"ripples",
	"sun",
	"hypercube",
]);

/** What goes on past the picture's edges, so it can't be a ball or be wrung. */
export const GOES_ON: ReadonlySet<TWireShape> = new Set(["tunnel", "land"]);

/** A turn about one of the three ways, `[one, other]` the two that change. */
const turned = (spots: TVec3[], angle: number, [one, other]: [number, number]) => {
	const [cos, sin] = [Math.cos(angle), Math.sin(angle)];

	return angle === 0
		? spots
		: spots.map((spot): TVec3 => {
				const made: TVec3 = [...spot];
				made[one] = spot[one] * cos - spot[other] * sin;
				made[other] = spot[one] * sin + spot[other] * cos;

				return made;
			});
};

/** Bent out of shape by slow waves, which come back to where they were as the drift goes round once. */
const melted = ([x, y, z]: TVec3, by: number, drift: number): TVec3 => {
	const wave = (a: number, b: number, off: number) =>
		Math.sin(a * 2.3 + off + drift) * Math.cos(b * 1.9 - off * 1.7 + Math.sin(drift) * 0.8);

	return [
		x + wave(y, z, 0.4) * by * 0.55,
		y + wave(z, x, 2.1) * by * 0.55,
		z + wave(x, y, 4.2) * by * 0.55,
	];
};

const middleOf = (face: number[], spots: TVec3[]): TVec3 => {
	const sum = face.reduce<TVec3>(
		([x, y, z], i) => [x + spots[i][0], y + spots[i][1], z + spots[i][2]],
		[0, 0, 0],
	);

	return [sum[0] / face.length, sum[1] / face.length, sum[2] / face.length];
};

export const normalOf = (face: number[], spots: TVec3[]): TVec3 => {
	const made: TVec3 = [0, 0, 0];

	for (let i = 0; i < face.length; i++) {
		const [a, b] = [spots[face[i]], spots[face[(i + 1) % face.length]]];
		made[0] += (a[1] - b[1]) * (a[2] + b[2]);
		made[1] += (a[2] - b[2]) * (a[0] + b[0]);
		made[2] += (a[0] - b[0]) * (a[1] + b[1]);
	}

	return unit3(made);
};

/** Its faces by themselves, each a little smaller and a little further out. */
const burst = (mesh: IWireMesh, by: number): IWireMesh => {
	const spots: TVec3[] = [];
	const [small, out] = [1 - Math.min(by, 1) * 0.35, by * 0.45];
	const loops = mesh.faces.map((face) => {
		const [middle, normal] = [middleOf(face, mesh.spots), normalOf(face, mesh.spots)];
		const first = spots.length;

		for (const i of face) {
			const spot = mesh.spots[i];
			spots.push([
				middle[0] + (spot[0] - middle[0]) * small + normal[0] * out,
				middle[1] + (spot[1] - middle[1]) * small + normal[1] * out,
				middle[2] + (spot[2] - middle[2]) * small + normal[2] * out,
			]);
		}

		return face.map((_, i) => first + i);
	});

	return {
		spots,
		ways: loops.map((loop) => [...loop, loop[0]]),
		faces: loops,
		isClosed: false,
		...(mesh.rolls && { rolls: { ...mesh.rolls, isByFace: true } }),
	};
};

/** Faces turned so the outside is out, in what has an inside. */
const facingOut = (mesh: IWireMesh): IWireMesh => {
	if (!mesh.isClosed) {
		return mesh;
	}

	const inside = mesh.faces.reduce((sum, face) => {
		const [middle, normal] = [middleOf(face, mesh.spots), normalOf(face, mesh.spots)];

		return sum + middle[0] * normal[0] + middle[1] * normal[1] + middle[2] * normal[2];
	}, 0);

	return inside < 0 ? { ...mesh, faces: mesh.faces.map((face) => [...face].reverse()) } : mesh;
};

interface IRoom {
	seed: number;
	flow: number;
	drift: number;
	/** Next to how many lines each asks for, so there are never too many. */
	fineness: number;
	/** Every thing turned so much further, as echoes are. */
	further?: number;
}

/** A thing as it stands, about its own middle: one is half its size. */
export const standing = (thing: TWireThing, own: TWireframe, room: IRoom): IWireMesh => {
	const { shape, form, tallness, twist, spin, id } = thing;
	const lines = Math.max(Math.round(thing.lineCount * room.fineness), 1);
	const mine = room.seed + throwOfId(id) * 7;
	const whole = room.flow - Math.floor(room.flow);
	const runs = RUNS.has(shape);
	const made = MADE[shape]({ lines, form, flow: runs ? whole * spin : 0, seed: mine });
	const goesOn = GOES_ON.has(shape);
	let { spots } = made;

	if (own.roundness > 0 && !goesOn && shape !== "sun") {
		spots = spots.map((spot): TVec3 => {
			const by = 1 + (1 / (Math.hypot(...spot) || 1) - 1) * own.roundness;

			return [spot[0] * by, spot[1] * by, spot[2] * by];
		});
	}

	if (tallness !== 1) {
		spots = spots.map(([x, y, z]): TVec3 => [x, y * tallness, z]);
	}

	if (twist !== 0) {
		// The tunnel is wrung along the way through it, everything else about its axis.
		spots = spots.map((spot): TVec3 => {
			const [one, other] = shape === "tunnel" ? [0, 1] : [0, 2];
			const far = shape === "tunnel" ? spot[2] / 8 : shape === "sun" ? 0 : spot[1] / 2;
			const angle = far * twist * TAU;
			const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
			const wrung: TVec3 = [...spot];
			wrung[one] = spot[one] * cos - spot[other] * sin;
			wrung[other] = spot[one] * sin + spot[other] * cos;

			return wrung;
		});
	}

	if (own.melt > 0) {
		spots = spots.map((spot) => melted(spot, own.melt, room.drift * TAU));
	}

	let mesh = facingOut({ ...made, spots });

	if (own.burst > 0 && mesh.faces.length > 0) {
		mesh = burst(mesh, own.burst);
	}

	const further = room.further ?? 0;
	const angle = thing.turn + own.turn + further + (runs ? 0 : whole * spin * 360);
	const isFlat = shape === "sun" || shape === "tunnel";
	spots = turned(mesh.spots, degToRad(angle), isFlat ? [0, 1] : [0, 2]);
	spots = turned(spots, degToRad(-(thing.tilt + own.tilt)), [1, 2]);
	spots = turned(spots, degToRad(thing.roll), [0, 1]);

	return { ...mesh, spots };
};

/** Whether a line of a thing is one of those that are gone. */
export const isGone = (way: number, place: number, seed: number, loss: number) =>
	loss > 0 && throwAt(way, place, seed) < loss;
