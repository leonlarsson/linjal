import type { IBlockImage } from "../block";
import { clamp, ditherAt, noiseAt } from "../field";
import { MATERIALS, type TMaterial } from "../ramps";
import { texelAt } from "../textures";

import { CUT, cast, type ISeen, type IView, isHidden, viewFrom } from "./cast";
import type { IModelLamp, Model } from "./model";
import type { IFinish, IPlane, TSolid } from "./shapes";
import { add, dot, type T3, unit } from "./vector";

/**
 * A model seen as a pixel picture. The camera looks down so that level edges run two pixels along for each
 * one down, the cleanest a slanted line gets. Every pixel is several looks drawn together, and what comes
 * out is no color: what it's of, how light it lies in its corner, and which way it faces, as every block's
 * is, so palettes and lights work on it as on anything painted.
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
		toward: unit([1, 1, Math.sqrt(2 / 3)]),
		scale: Math.SQRT2,
		sun: unit([0.62, -0.42, 0.9]),
	},
	/**
	 * From the ground some way off, a little to the right: x runs to the right and what faces "-y" is in
	 * front. The sun is low, for a building in a landscape.
	 */
	front: { toward: unit([0.42, -1, 0.17]), scale: 1.09, sun: unit([0.8, -0.42, 0.5]) },
} satisfies Record<string, ICamera>;
export type TCameraId = keyof typeof CAMERAS;

/** What's seen, how large and from where. */
interface IShot {
	scale?: number;
	camera?: TCameraId;
	/** How far from above, in degrees; the camera's own unless given. */
	tilt?: number;
	/** Drawn roughly, in a fraction of the time. */
	isQuick?: boolean;
}

/** A camera looking so far from above. At its own tilt it's exactly itself, whose level edges run cleanest. */
const cameraAt = (id: TCameraId, tilt?: number): ICamera => {
	const camera = CAMERAS[id];
	const [x, y, z] = camera.toward;
	if (tilt === undefined || Math.abs((Math.asin(z) * 180) / Math.PI - tilt) < 0.5) {
		return camera;
	}
	const up = (tilt * Math.PI) / 180;
	const out = Math.cos(up) / Math.hypot(x, y);
	return { ...camera, toward: [x * out, y * out, Math.max(Math.sin(up), 0.02)] };
};

/** How many looks there are across a pixel, and how many of them must land for it to be there. */
const FULL = { fine: 3, least: 4, skies: 1 };
/** For one that's still being turned: a look a pixel, and one in so many of the sky's lights. */
const QUICK: typeof FULL = { fine: 1, least: 1, skies: 4 };
/** How much darker what the sun can't reach is, in shades. */
const SHADOW = 1.5;
const SKY_LIGHTS = 16;
/** The sky is so many small lights: how many of them a place sees is how deep it lies. */
const SKY = Array.from({ length: SKY_LIGHTS }, (_, i): T3 => {
	const z = Math.sqrt(1 - (i + 0.5) / SKY_LIGHTS);
	const angle = i * 2.399963;
	const out = Math.sqrt(1 - z * z);
	return [Math.cos(angle) * out, Math.sin(angle) * out, Math.max(z, 0.2)];
}).map(unit);
/** How far a shade strays to dither into the next one. */
const DOTS = 0.85;
/** How much darker a place is that sees none of the sky. */
const HOLLOW = 3.6;
/** So little shadow on the ground is none, so it ends without an edge. */
const FAINT = 0.55;

const facesOf = (solid: TSolid, face: number): { plane?: IPlane; finish: IFinish; way: 1 | -1 } => {
	const cut = face >= CUT ? solid.cuts?.[Math.floor(face / CUT) - 1] : undefined;
	const one = cut ?? solid;
	const plane = one.kind === "loft" ? one.planes[face % CUT] : undefined;
	return {
		plane,
		finish: plane?.finish ?? (one.kind === "ball" ? one.finish : { of: "stone", shade: 4 }),
		// The inside of a hole faces into it.
		way: cut ? -1 : 1,
	};
};

const facingAt = (solid: TSolid, face: number, point: T3): T3 => {
	const { plane, way } = facesOf(solid, face);
	let n: T3 = plane?.n ?? [0, 0, 1];
	if (plane?.round) {
		const { from, axis } = plane.round;
		const off = add(point, from, -1);
		const out = unit(add(off, axis, -dot(off, axis)));
		// As much up or down as the face itself, but turned smoothly round.
		const rise = dot(plane.n, axis);
		n = unit(add(add([0, 0, 0], out, Math.sqrt(1 - rise * rise)), axis, rise));
	} else if (!plane) {
		const cut = face >= CUT ? solid.cuts?.[Math.floor(face / CUT) - 1] : undefined;
		const one = cut ?? solid;
		if (one.kind === "ball") {
			n = unit([
				(point[0] - one.at[0]) / one.size[0] ** 2,
				(point[1] - one.at[1]) / one.size[1] ** 2,
				(point[2] - one.at[2]) / one.size[2] ** 2,
			]);
		}
	}
	return way === 1 ? n : [-n[0], -n[1], -n[2]];
};

const placeOf = new Map<TMaterial, number>(MATERIALS.map((material, i) => [material, i]));

/** How deep a place lies, by how much of the sky it faces it can't see: from 0 in the open to 1. */
const depthOf = (skies: readonly ISeen[], lights: readonly T3[], point: T3, n: T3) => {
	let hidden = 0;
	let asked = 0;
	for (const [i, sky] of skies.entries()) {
		const by = dot(n, lights[i] as T3);
		if (by > 0) {
			asked += by;
			hidden += isHidden(sky, point, 1.2) ? by : 0;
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
		const way = add(at, point, -1);
		const far = Math.hypot(...way);
		if (far < reach) {
			const facing = dot(n, way) / (far + 0.01);
			sum += Math.max(facing + 0.15, 0) * (1 - far / reach) * 6;
		}
	}
	return Math.min(sum, 5);
};

/** The pixels of the ground that lie in the model's shadow: how many shades darker, by the sun and the sky. */
const groundShadow = (sun: ISeen, skies: readonly ISeen[], point: T3) => {
	const lit = isHidden(sun, point, 0.5) ? SHADOW : 0;
	let hidden = 0;
	for (const sky of skies) {
		hidden += isHidden(sky, point, 1) ? 1 : 0;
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
			const onGround = add(point, camera.sun, -point[2] / camera.sun[2]);
			const x = dot(onGround, view.right) * camera.scale * scale;
			const y = -dot(onGround, view.up) * camera.scale * scale;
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
	{ solids }: Model,
	{ scale = 1, camera = "corner", tilt }: IShot = {},
) => {
	const { toward, scale: unitSize } = cameraAt(camera, tilt);
	const { left, top, right, bottom } = roomOfModel(
		viewFrom(toward, unitSize * FULL.fine * scale, solids),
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

/** What each pixel of an image has that its lines go by: how near it is, and which way it faces. */
interface IRelief {
	near: Float32Array;
	facing: Float32Array;
}

/** As someone would by hand: a dark line behind what stands in front, a light one along an upper edge. */
const drawLines = (image: IBlockImage, { near, facing }: IRelief) => {
	const { width, height } = image;
	const shade = image.shade.slice();
	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			const to = y * width + x;
			if ((image.of[to] ?? -1) < 0 || image.glows[to]) {
				continue;
			}
			let line = 0;
			for (const [dx, dy] of [
				[-1, 0],
				[1, 0],
				[0, -1],
				[0, 1],
			] as const) {
				const [X, Y] = [x + dx, y + dy];
				const from = Y * width + X;
				if (X < 0 || Y < 0 || X >= width || Y >= height || (image.of[from] ?? -1) < 0) {
					line = Math.min(line, -0.9);
					continue;
				}
				const step = (near[from] ?? 0) - (near[to] ?? 0);
				if (step > 3) {
					line = Math.min(line, -1.3);
				} else if (dy === 1 && step > -2) {
					const turn = (facing[to * 3 + 2] ?? 0) - (facing[from * 3 + 2] ?? 0);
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
		isQuick = false,
	}: IShot & { floats?: boolean } = {},
): IBlockImage => {
	const camera = cameraAt(cameraId, tilt);
	const { solids, snow } = model;
	const { fine, least, skies: every } = isQuick ? QUICK : FULL;
	const lights = SKY.filter((_, i) => i % every === 0);
	const seen = cast(solids, viewFrom(camera.toward, camera.scale * fine * scale, solids));
	const sun = cast(solids, viewFrom(camera.sun, 1.3 * scale, solids));
	const skies = lights.map((way) => cast(solids, viewFrom(way, 0.5 * scale, solids)));
	const { view } = seen;
	const { left, top, right, bottom } = floats
		? roomOfModel(view, fine)
		: roomWithShadow(view, solids, scale, camera, fine);
	const width = right - left;
	const height = bottom - top;
	const lamps = model.lamps.filter(({ at }) => !isHidden(seen, at, 2));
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
		lit: model.lamps.length > 0 ? new Float32Array(size) : undefined,
		lamps: lamps.map(({ at, reach }) => ({
			x: Math.round(dot(at, view.right) * camera.scale * scale) - left,
			y: Math.round(-dot(at, view.up) * camera.scale * scale) - top,
			reach: reach * scale,
		})),
	};
	const placeSeen = (i: number, j: number, depth: number): T3 =>
		add(
			add(
				add([0, 0, 0], view.right, (view.left + i + 0.5) / view.scale),
				view.up,
				-(view.top + j + 0.5) / view.scale,
			),
			view.toward,
			depth,
		);
	/** Which look of a pixel is its middle one, each way. */
	const middle = Math.floor(fine / 2);
	const near = new Float32Array(size).fill(-1e9);
	const facing = new Float32Array(size * 3);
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
				const at = seen.solid[from] ?? -1;
				const solid = solids[at];
				if (!solid) {
					continue;
				}
				count++;
				const depth = seen.depth[from] ?? 0;
				nearest = Math.max(nearest, depth);
				const n = facingAt(solid, seen.face[from] ?? 0, placeSeen(i, j, depth));
				nx += n[0];
				ny += n[1];
				nz += n[2];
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
			const { plane, finish } = facesOf(solid, face);
			const n = facingAt(solid, face, point);
			const soft = unit([nx, ny, nz]);
			const off = plane ? add(point, plane.from, -1) : point;
			const u = plane
				? dot(off, plane.along) * scale
				: (Math.atan2(point[1], point[0]) * 20) / Math.PI;
			const v = plane ? dot(off, plane.up) * scale : point[2];
			let { of, shade } = finish;
			let glows = finish.glows === true;
			let [tx, ty] = [0, 0];
			if (finish.texture) {
				const texel = texelAt(finish.texture, Math.floor(u) + 512, 512 - Math.floor(v), finish.of);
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
			const depth = depthOf(skies, lights, clear, n);
			if (snow && !finish.isBare && !glows && isSnowedOn(snow.much, { point, n, u, v, depth })) {
				of = snow.of;
				shade = snow.shade + (noiseAt(u * 0.25, v * 0.25, 93) - 0.5) * 0.8;
			}
			image.of[to] = placeOf.get(of) ?? 0;
			near[to] = nearest;
			facing.set(soft, to * 3);
			if (glows) {
				image.glows[to] = 1;
				image.shade[to] = shade;
				continue;
			}
			const isShadowed = dot(n, camera.sun) <= 0 || isHidden(sun, clear, 1);
			image.shade[to] = shade - depth * HOLLOW - (isShadowed ? SHADOW : 0) + 0.8;
			if (image.lit) {
				image.lit[to] = lampsOn(model.lamps, point, soft) * (1 - depth * 0.5);
			}
			image.nx[to] = dot(soft, view.right) + tx;
			image.ny[to] = -dot(soft, view.up) + ty;
		}
	}
	drawLines(image, { near, facing });
	return trimmed(image);
};
