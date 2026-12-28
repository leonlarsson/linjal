import { dot3, unit3 } from "#/lib/vector3";

import type { IBlockImage } from "../block";
import { clamp, ditherAt, noiseAt } from "../field";
import { keepLately } from "../keep";
import { MATERIALS, type TMaterial } from "../ramps";
import { type ITexel, type ITexture, texelAt } from "../textures";
import { wayOf } from "../turnedBlock";

import {
	CUT,
	cast,
	type IPacked,
	type ISeen,
	type IView,
	isHidden,
	isHiddenAt,
	packed,
	viewFrom,
} from "./cast";
import type { IModelLamp, Model } from "./model";
import type { IFinish, IPlane, TSolid } from "./shapes";
import { add, type T3 } from "./vector";

/**
 * A model seen as a pixel picture. The camera looks down so that level edges run two pixels along for each
 * one down, the cleanest a slanted line gets. Every pixel is several looks drawn together, and what comes
 * out is no color: what it's of, how light it lies in its corner, and which way it faces, as every block's
 * is, so palettes and lights work on it as on anything painted.
 *
 * A model that's turned stays where it is, and the camera and the sun go round it. So its solids and what
 * each place sees of the sky are worked out once, and another angle costs two looks at it.
 */

/** Where a model is looked at from. */
interface ICamera {
	toward: T3;
	/** How many pixels a unit is, across the way it's looked. */
	scale: number;
	/** Where the shadows fall from: high up on the right, as blocks are lit in the browser. */
	sun: T3;
}

export const CAMERAS = {
	/** From above on its corner: down by 30 degrees, and a unit along a level edge is a pixel to the side. */
	corner: {
		toward: unit3([1, 1, Math.sqrt(2 / 3)]),
		scale: Math.SQRT2,
		sun: unit3([0.62, -0.42, 0.9]),
	},
	/**
	 * From the ground some way off, a little to the right: x runs to the right and what faces "-y" is in
	 * front. The sun is low, for a building in a landscape.
	 */
	front: { toward: unit3([0.42, -1, 0.17]), scale: 1.09, sun: unit3([0.8, -0.42, 0.5]) },
} satisfies Record<string, ICamera>;
export type TCameraId = keyof typeof CAMERAS;

/** What's seen, how large and from where. */
interface IShot {
	scale?: number;
	camera?: TCameraId;
	/** How far from above, in degrees; the camera's own unless given. */
	tilt?: number;
	/** How far the model is turned round, in degrees. */
	turn?: number;
	/** Drawn roughly, in a fraction of the time. */
	isQuick?: boolean;
}

/** A camera looking so far from above. At its own tilt it's exactly itself, whose level edges run cleanest. */
const tilted = (id: TCameraId, tilt?: number): ICamera => {
	const camera = CAMERAS[id];
	const [x, y, z] = camera.toward;

	if (tilt === undefined || Math.abs((Math.asin(z) * 180) / Math.PI - tilt) < 0.5) {
		return camera;
	}

	const up = (tilt * Math.PI) / 180;
	const out = Math.cos(up) / Math.hypot(x, y);

	return { ...camera, toward: [x * out, y * out, Math.max(Math.sin(up), 0.02)] };
};

/** A way in the picture as it is on a model that's turned. */
const onTurned = ([x, y, z]: T3, turn: number): T3 => {
	const [cos, sin] = wayOf(turn);

	return [x * cos + y * sin, y * cos - x * sin, z];
};

const cameraAt = (id: TCameraId, tilt?: number, turn = 0): ICamera => {
	const camera = tilted(id, tilt);

	return turn === 0
		? camera
		: {
				...camera,
				toward: onTurned(camera.toward, turn),
				sun: onTurned(camera.sun, turn),
			};
};

/** How many looks there are across a pixel, and how many of them must land for it to be there, and how fine the sun looks. */
const FULL = { fine: 3, least: 4, skies: 1, sun: 1.3 };
/** For one that's still being turned: a look a pixel, and one in so many of the sky's lights. */
const QUICK: typeof FULL = { fine: 1, least: 1, skies: 4, sun: 0.8 };
/** How much darker what the sun can't reach is, in shades. */
const SHADOW = 1.5;
const SKY_LIGHTS = 16;
/** The sky is so many small lights: how many of them a place sees is how deep it lies. */
const SKY = Array.from({ length: SKY_LIGHTS }, (_, i): T3 => {
	const z = Math.sqrt(1 - (i + 0.5) / SKY_LIGHTS);
	const angle = i * 2.399963;
	const out = Math.sqrt(1 - z * z);

	return [Math.cos(angle) * out, Math.sin(angle) * out, Math.max(z, 0.2)];
}).map(unit3);
/** How far a shade strays to dither into the next one. */
const DOTS = 0.85;
/** How much darker a place is that sees none of the sky. */
const HOLLOW = 3.6;
/** So little shadow on the ground is none, so it ends without an edge. */
const FAINT = 0.55;

const faceOf = (solid: TSolid, face: number): { plane?: IPlane; finish: IFinish } => {
	const cut = face >= CUT ? solid.cuts?.[Math.floor(face / CUT) - 1] : undefined;
	const one = cut ?? solid;
	const plane = one.kind === "loft" ? one.planes[face % CUT] : undefined;

	return {
		plane,
		finish: plane?.finish ?? (one.kind === "ball" ? one.finish : { of: "stone", shade: 4 }),
	};
};

/** Which way the last place that was asked of faces. */
const facing: [number, number, number] = [0, 0, 1];

const faces = (x: number, y: number, z: number, way: 1 | -1) => {
	const by = way / (Math.sqrt(x * x + y * y + z * z) || 1);
	facing[0] = x * by;
	facing[1] = y * by;
	facing[2] = z * by;
};

const findFacing = (solid: TSolid, face: number, x: number, y: number, z: number) => {
	const cut = face >= CUT ? solid.cuts?.[Math.floor(face / CUT) - 1] : undefined;
	const one = cut ?? solid;
	// The inside of a hole faces into it.
	const way = cut ? -1 : 1;

	if (one.kind === "ball") {
		const { at, size } = one;
		faces((x - at[0]) / size[0] ** 2, (y - at[1]) / size[1] ** 2, (z - at[2]) / size[2] ** 2, way);

		return;
	}

	const { n, round } = one.planes[face % CUT];

	if (!round) {
		faces(n[0], n[1], n[2], way);

		return;
	}

	const { from, axis } = round;
	const [a, b, c] = [x - from[0], y - from[1], z - from[2]];
	const along = a * axis[0] + b * axis[1] + c * axis[2];
	const [u, v, w] = [a - axis[0] * along, b - axis[1] * along, c - axis[2] * along];
	// As much up or down as the face itself, but turned smoothly round.
	const rise = dot3(n, axis);
	const by = Math.sqrt(1 - rise * rise) / (Math.sqrt(u * u + v * v + w * w) || 1);
	faces(u * by + axis[0] * rise, v * by + axis[1] * rise, w * by + axis[2] * rise, way);
};

const placeOf = new Map<TMaterial, number>(MATERIALS.map((material, i) => [material, i]));

/**
 * The pixels of the textures that walls and roofs had lately, by pieces so many a side: turned a little,
 * a model shows the same ones again.
 */
const PIECE = 64;
const texels = keepLately<string, (ITexel | undefined)[]>(400 * PIECE * PIECE);
const textureNames = new WeakMap<ITexture, number>();
let named = 0;

/** What gives the pixels of a texture that's of something, remembering the piece it was last asked in. */
const readerOf = (texture: ITexture, of: TMaterial) => {
	const name = textureNames.get(texture) ?? ++named;
	textureNames.set(texture, name);
	let [atX, atY] = [Number.NaN, Number.NaN];
	let piece: (ITexel | undefined)[] = [];

	return (x: number, y: number) => {
		const [i, j] = [Math.floor(x / PIECE), Math.floor(y / PIECE)];

		if (i !== atX || j !== atY) {
			const key = `${name} ${of} ${i} ${j}`;
			const known = texels.get(key);
			piece = known ?? new Array(PIECE * PIECE);

			if (!known) {
				texels.set(key, piece, PIECE * PIECE);
			}

			[atX, atY] = [i, j];
		}

		const at = (y - j * PIECE) * PIECE + x - i * PIECE;
		const texel = piece[at] ?? texelAt(texture, x, y, of);
		piece[at] = texel;

		return texel;
	};
};

/** What a model is seen by from anywhere: its solids, and what each of the sky's lights sees of it. */
interface IReady {
	solids: IPacked;
	/** By how fine, and by how many of the lights. */
	skies: Map<string, readonly ISeen[]>;
}
const readied = new WeakMap<Model, IReady>();
/** It's never built on once it has been seen. */
const readyOf = (model: Model): IReady => {
	const known = readied.get(model);
	const ready = known ?? { solids: packed(model.solids), skies: new Map() };
	readied.set(model, ready);

	return ready;
};
/** How many sizes and finenesses of sky are kept of a model. */
const MOST_SKIES = 4;

const skiesOver = ({ solids, skies }: IReady, scale: number, every: number) => {
	const key = `${scale} ${every}`;
	const known = skies.get(key);

	if (known) {
		return known;
	}

	const made = SKY.filter((_, i) => i % every === 0).map((way) =>
		cast(solids, viewFrom(way, 0.5 * scale, solids)),
	);

	if (skies.size >= MOST_SKIES) {
		skies.clear();
	}

	skies.set(key, made);

	return made;
};

/** How deep a place lies, by how much of the sky it faces it can't see: from 0 in the open to 1. */
const depthOf = (skies: readonly ISeen[], [x, y, z]: T3, [a, b, c]: T3) => {
	let hidden = 0;
	let asked = 0;

	for (const { view, depth } of skies) {
		const { toward } = view;
		const by = a * toward[0] + b * toward[1] + c * toward[2];

		if (by > 0) {
			asked += by;
			hidden += isHiddenAt(view, depth, x, y, z, 1.2) ? by : 0;
		}
	}

	// A face that looks down sees none of the sky.
	return asked > 0 ? hidden / asked : 1;
};

interface IPlaceOnFace {
	point: T3;
	n: T3;
	/** Where it is on its face, along it and up it. */
	u: number;
	v: number;
	depth: number;
}

/** Whether snow lies there: on what faces up, in patches, less where something stands over it. */
const isSnowedOn = (much: number, { point, n, u, v, depth }: IPlaceOnFace) =>
	n[2] > 0.42 &&
	noiseAt(point[0] * 0.09, point[1] * 0.09, 91) * 0.6 + noiseAt(u * 0.4, v * 0.4, 92) * 0.4 >
		1 - much * (0.55 + n[2] * 0.6) + depth * 0.55;

/** How many shades lighter its lamps make a place that faces so, at night. */
const lampsOn = (lamps: readonly IModelLamp[], point: T3, n: T3) => {
	let sum = 0;

	for (const { at, reach } of lamps) {
		const [x, y, z] = [at[0] - point[0], at[1] - point[1], at[2] - point[2]];
		const far = Math.sqrt(x * x + y * y + z * z);

		if (far < reach) {
			const facing = (n[0] * x + n[1] * y + n[2] * z) / (far + 0.01);
			sum += Math.max(facing + 0.15, 0) * (1 - far / reach) * 6;
		}
	}

	return Math.min(sum, 5);
};

/** The pixels of the ground that lie in the model's shadow: how many shades darker, by the sun and the sky. */
const groundShadow = (sun: ISeen, skies: readonly ISeen[], point: T3) => {
	const lit = isHidden(sun, point, 0.5) ? SHADOW : 0;
	let hidden = 0;

	for (const { view, depth } of skies) {
		hidden += isHiddenAt(view, depth, point[0], point[1], point[2], 1) ? 1 : 0;
	}

	return Math.max(lit + (hidden / skies.length) * 2 - FAINT, 0);
};

/** A box on the picture, in its pixels from the model's foot. */
interface IRoom {
	left: number;
	top: number;
	right: number;
	bottom: number;
}

/** What the model itself takes of the picture. */
const roomOfModel = ({ left, top, width, height }: IView, fine: number): IRoom => ({
	left: Math.floor(left / fine) - 1,
	top: Math.floor(top / fine) - 1,
	right: Math.ceil((left + width) / fine) + 1,
	bottom: Math.ceil((top + height) / fine) + 1,
});

/** That and the ground its shadow falls on. */
const roomWithShadow = (
	view: IView,
	solids: readonly TSolid[],
	scale: number,
	camera: ICamera,
	fine: number,
): IRoom => {
	const room = roomOfModel(view, fine);
	const soft = 16 * scale;

	for (const { points } of solids) {
		for (const point of points) {
			// The shadow of it on the ground.
			const by = point[2] / camera.sun[2];
			const [a, b] = [point[0] - camera.sun[0] * by, point[1] - camera.sun[1] * by];
			const x = (a * view.right[0] + b * view.right[1]) * camera.scale * scale;
			const y = -(a * view.up[0] + b * view.up[1]) * camera.scale * scale;
			room.left = Math.min(room.left, Math.floor(x - soft));
			room.right = Math.max(room.right, Math.ceil(x + soft));
			room.top = Math.min(room.top, Math.floor(y - soft));
			room.bottom = Math.max(room.bottom, Math.ceil(y + soft));
		}
	}

	return room;
};

/** How large a model is as a picture, without drawing it. */
export const sizeOfPhotograph = (
	model: Model,
	{ scale = 1, camera = "corner", tilt, turn }: IShot = {},
) => {
	const { toward, scale: unitSize } = cameraAt(camera, tilt, turn);
	const { left, top, right, bottom } = roomOfModel(
		viewFrom(toward, unitSize * FULL.fine * scale, readyOf(model).solids),
		FULL.fine,
	);

	return { width: right - left - 2, height: bottom - top - 2 };
};

/** An image without the empty rows and columns round it. */
const trimmed = (image: IBlockImage): IBlockImage => {
	const { width, height } = image;
	let [left, top, right, bottom] = [width, height, 0, 0];

	for (let i = 0; i < width * height; i++) {
		if ((image.of[i] ?? -1) >= 0 || (image.darkens?.[i] ?? 0) > 0) {
			const [x, y] = [i % width, Math.floor(i / width)];
			left = Math.min(left, x);
			right = Math.max(right, x + 1);
			top = Math.min(top, y);
			bottom = Math.max(bottom, y + 1);
		}
	}

	if (right <= left) {
		return image;
	}

	const cut = <T extends IBlockImage["of"] | Uint8Array | Float32Array>(from: T): T => {
		const to = from.slice(0, (right - left) * (bottom - top)) as T;

		for (let y = top; y < bottom; y++) {
			to.set(from.subarray(y * width + left, y * width + right), (y - top) * (right - left));
		}

		return to;
	};

	return {
		width: right - left,
		height: bottom - top,
		footX: image.footX - left,
		footY: image.footY - top,
		of: cut(image.of),
		shade: cut(image.shade),
		nx: cut(image.nx),
		ny: cut(image.ny),
		glows: cut(image.glows),
		darkens: image.darkens && cut(image.darkens),
		lit: image.lit && cut(image.lit),
		lamps: image.lamps.map((lamp) => ({ ...lamp, x: lamp.x - left, y: lamp.y - top })),
	};
};

/** What each pixel of an image has that its lines go by: how near it is, and how much it faces up. */
interface IRelief {
	near: Float32Array;
	upward: Float32Array;
}

/** As someone would by hand: a dark line behind what stands in front, a light one along an upper edge. */
const drawLines = (image: IBlockImage, { near, upward }: IRelief) => {
	const { width, height } = image;
	const shade = image.shade.slice();

	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			const to = y * width + x;

			if ((image.of[to] ?? -1) < 0 || image.glows[to]) {
				continue;
			}

			let line = 0;

			for (let side = 0; side < 4; side++) {
				const dy = side < 2 ? 0 : side * 2 - 5;
				const X = side < 2 ? x + side * 2 - 1 : x;
				const Y = y + dy;
				const from = Y * width + X;

				if (X < 0 || Y < 0 || X >= width || Y >= height || (image.of[from] ?? -1) < 0) {
					line = Math.min(line, -0.9);
					continue;
				}

				const step = (near[from] ?? 0) - (near[to] ?? 0);

				if (step > 3) {
					line = Math.min(line, -1.3);
				} else if (dy === 1 && step > -2) {
					const turn = (upward[to] ?? 0) - (upward[from] ?? 0);
					line = turn > 0.35 && line === 0 ? 0.9 : line;
				}
			}

			// Between two shades it's dots of both, wherever the light then takes it.
			const dots = (ditherAt(x, y) - 0.5) * DOTS;
			image.shade[to] = clamp((shade[to] ?? 0) + line, -2, 9) + dots;
		}
	}
};

export const photograph = (
	model: Model,
	{
		scale = 1,
		floats = false,
		camera: cameraId = "corner",
		tilt,
		turn = 0,
		isQuick = false,
	}: IShot & { floats?: boolean } = {},
): IBlockImage => {
	const camera = cameraAt(cameraId, tilt, turn);
	const { solids, snow } = model;
	const { fine, least, skies: every, sun: sunFine } = isQuick ? QUICK : FULL;
	const ready = readyOf(model);
	const seen = cast(
		ready.solids,
		viewFrom(camera.toward, camera.scale * fine * scale, ready.solids),
	);
	const sun = cast(ready.solids, viewFrom(camera.sun, sunFine * scale, ready.solids));
	const skies = skiesOver(ready, scale, every);
	const { view } = seen;
	const { left, top, right, bottom } = floats
		? roomOfModel(view, fine)
		: roomWithShadow(view, solids, scale, camera, fine);
	const width = right - left;
	const height = bottom - top;
	const allLamps = model.lamps.map(({ at, reach, before }) => ({
		at: before ? add(at, onTurned(before, turn)) : at,
		reach,
	}));
	const lamps = allLamps.filter(({ at }) => !isHidden(seen, at, 2));
	const size = width * height;
	const image: IBlockImage = {
		width,
		height,
		footX: -left,
		footY: -top,
		of: new Int8Array(size).fill(-1),
		shade: new Float32Array(size),
		nx: new Float32Array(size),
		ny: new Float32Array(size),
		glows: new Uint8Array(size),
		darkens: floats ? undefined : new Float32Array(size),
		lit: allLamps.length > 0 ? new Float32Array(size) : undefined,
		lamps: lamps.map(({ at, reach }) => ({
			x: Math.round(dot3(at, view.right) * camera.scale * scale) - left,
			y: Math.round(-dot3(at, view.up) * camera.scale * scale) - top,
			reach: reach * scale,
		})),
	};
	const { right: r, up: h, toward: w } = view;
	const placeSeen = (i: number, j: number, depth: number): T3 => {
		const across = (view.left + i + 0.5) / view.scale;
		const up = -(view.top + j + 0.5) / view.scale;

		return [
			r[0] * across + h[0] * up + w[0] * depth,
			r[1] * across + h[1] * up + w[1] * depth,
			r[2] * across + h[2] * up + w[2] * depth,
		];
	};
	const readers = new Map<IFinish, ReturnType<typeof readerOf>>();
	const readerFor = (finish: IFinish) => {
		const known = readers.get(finish);
		const reader = known ?? readerOf(finish.texture as ITexture, finish.of);

		if (!known) {
			readers.set(finish, reader);
		}

		return reader;
	};
	/** Which look of a pixel is its middle one, each way. */
	const middle = Math.floor(fine / 2);
	const near = new Float32Array(size).fill(-1e9);
	const upward = new Float32Array(size);

	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			const to = y * width + x;
			let count = 0;
			let nearest = -1e9;
			let best = -1;
			let bestAway = 99;
			let [nx, ny, nz] = [0, 0, 0];

			for (let k = 0; k < fine * fine; k++) {
				const i = (left + x) * fine + (k % fine) - view.left;
				const j = (top + y) * fine + Math.floor(k / fine) - view.top;

				if (i < 0 || j < 0 || i >= view.width || j >= view.height) {
					continue;
				}

				const from = j * view.width + i;
				const at = seen.solid[from];

				if (at < 0) {
					continue;
				}

				const solid = solids[at];
				count++;
				const depth = seen.depth[from];
				nearest = Math.max(nearest, depth);
				const across = (view.left + i + 0.5) / view.scale;
				const up = -(view.top + j + 0.5) / view.scale;
				findFacing(
					solid,
					seen.face[from],
					r[0] * across + h[0] * up + w[0] * depth,
					r[1] * across + h[1] * up + w[1] * depth,
					r[2] * across + h[2] * up + w[2] * depth,
				);
				nx += facing[0];
				ny += facing[1];
				nz += facing[2];
				const away = Math.abs((k % fine) - middle) + Math.abs(Math.floor(k / fine) - middle);

				if (away < bestAway) {
					bestAway = away;
					best = from;
				}
			}

			if (count < least) {
				if (image.darkens && count === 0) {
					// Where the look through this pixel meets the ground.
					const p = placeSeen(
						(left + x) * fine + middle - view.left,
						(top + y) * fine + middle - view.top,
						0,
					);
					const ground = add(p, view.toward, -p[2] / view.toward[2]);
					image.darkens[to] = groundShadow(sun, skies, add(ground, [0, 0, 0.3]));
				}

				continue;
			}

			const solid = solids[seen.solid[best] ?? 0] as TSolid;
			const face = seen.face[best] ?? 0;
			const point = placeSeen(
				best % view.width,
				Math.floor(best / view.width),
				seen.depth[best] ?? 0,
			);
			const { plane, finish } = faceOf(solid, face);
			findFacing(solid, face, point[0], point[1], point[2]);
			const n: T3 = [facing[0], facing[1], facing[2]];
			const soft = unit3([nx, ny, nz]);
			const off = plane ? add(point, plane.from, -1) : point;
			const u = plane
				? dot3(off, plane.along) * scale
				: (Math.atan2(point[1], point[0]) * 20) / Math.PI;
			const v = plane ? dot3(off, plane.up) * scale : point[2];
			let { of, shade } = finish;
			let glows = finish.glows === true;
			let [tx, ty] = [0, 0];

			if (finish.texture) {
				const texel = readerFor(finish)(Math.floor(u) + 512, 512 - Math.floor(v));
				of = texel.of;
				shade += texel.shade;
				glows ||= texel.glows;
				[tx, ty] = [texel.nx * 0.4, texel.ny * 0.4];
			}

			const own = finish.look?.(u, v);

			if (own) {
				of = own.of ?? of;
				shade = own.shade ?? shade;
				glows = own.glows ?? glows;
			}

			const clear = add(point, n, 0.9);
			const depth = depthOf(skies, clear, n);

			if (snow && !finish.isBare && !glows && isSnowedOn(snow.much, { point, n, u, v, depth })) {
				of = snow.of;
				shade = snow.shade + (noiseAt(u * 0.25, v * 0.25, 93) - 0.5) * 0.8;
			}

			image.of[to] = placeOf.get(of) ?? 0;
			near[to] = nearest;
			upward[to] = soft[2];

			if (glows) {
				image.glows[to] = 1;
				image.shade[to] = shade;
				continue;
			}

			const isShadowed = dot3(n, camera.sun) <= 0 || isHidden(sun, clear, 1);
			image.shade[to] = shade - depth * HOLLOW - (isShadowed ? SHADOW : 0) + 0.8;

			if (image.lit) {
				image.lit[to] = lampsOn(allLamps, point, soft) * (1 - depth * 0.5);
			}

			image.nx[to] = dot3(soft, view.right) + tx;
			image.ny[to] = -dot3(soft, view.up) + ty;
		}
	}

	drawLines(image, { near, upward });

	return trimmed(image);
};
