import { clamp, hashAt, modulo, noiseAt } from "./field";
import type { TMaterial } from "./ramps";

/**
 * A texture is a layout, which says where one brick or stone ends and the next begins, and a finish,
 * which says what each looks like. Both are a few settings, so a hundred textures weigh as much as one
 * small picture, and all of them take the light, any palette and any size of wall.
 */
export type TLayout =
	/** Rows of bricks. `widths` is a row's bricks in turn, a list of lists when rows differ. */
	| {
			kind: "rows";
			heights: readonly number[];
			widths: readonly (number | readonly number[])[];
			shift?: readonly number[];
			jitter?: number;
	  }
	/** Rectangles of many sizes fitted together. */
	| { kind: "fitted"; size: readonly [number, number]; smallest: readonly [number, number] }
	| { kind: "herringbone" | "basket" | "pinwheel"; unit: number }
	/** Stones grown round scattered middles: `jitter` 0 lays them in a honeycomb. */
	| { kind: "cells"; size: readonly [number, number]; jitter: number; roundness?: number }
	/** Rows of round ends that lap the row under. */
	| { kind: "scales"; size: readonly [number, number] }
	/** Layers of uneven thickness that wave. */
	| { kind: "layers"; thickness: readonly [number, number]; wave: number }
	/** One surface with no joints. */
	| { kind: "plain" };

export interface IFinish {
	/** How much darker the joints are, in shades, and how wide they are, in pixels. */
	joint?: number;
	gap?: number;
	/** What the joints are of, when it isn't what the stones are of. */
	jointOf?: TMaterial;
	jointGlows?: boolean;
	/** How much lighter all of it is than what it's of. */
	lift?: number;
	/** How much the stones differ from each other, in shades. */
	vary?: number;
	/** How far they stand out, which is how much their edges take the light. */
	relief?: number;
	/** Streaks: how long across, how long down, how strong. */
	grain?: readonly [number, number, number];
	/** The share of pixels that are a little darker or lighter. */
	specks?: number;
	/** Pale or dark veins, by how strong they are. */
	veins?: number;
	/** The share of stones with a crack across, and the share of edges chipped away. */
	cracks?: number;
	chips?: number;
	/** How much of it moss, snow or anything else has settled on, from above. */
	grown?: readonly [of: TMaterial, share: number, lift?: number];
	/** Some stones of another material or shade: which, how often (a share, or every other as -1), how much lighter. */
	second?: readonly [TMaterial | null, number, number];
	/** A bright pixel where each catches the light. */
	shine?: number;
}

export interface ITexture extends IFinish {
	id: string;
	name: string;
	/** What it's of unless told otherwise. */
	of: TMaterial;
	layout: TLayout;
	/** Laid on its side. */
	isTurned?: boolean;
	/** Words to find it by. */
	tags?: string;
}

interface IUnit {
	id: number;
	/** The unit's place in its rows, for textures that take every other. */
	parity: number;
	/** Pixels from each side: how far in from the left, the right, the top, the bottom. */
	left: number;
	right: number;
	top: number;
	bottom: number;
	/** Where the light would lean at this pixel, by the unit's roundness. */
	nx: number;
	ny: number;
	isJoint: boolean;
}

const inRect = (
	x: number,
	y: number,
	x0: number,
	y0: number,
	w: number,
	h: number,
	id: number,
	parity: number,
	gap: number,
): IUnit => {
	const left = x - x0;
	const top = y - y0;
	const right = w - gap - 1 - left;
	const bottom = h - gap - 1 - top;

	return {
		id,
		parity,
		left,
		right,
		top,
		bottom,
		nx: left === 0 ? -0.8 : right === 0 ? 0.8 : 0,
		ny: top === 0 ? -0.8 : bottom === 0 ? 0.8 : 0,
		isJoint: right < 0 || bottom < 0,
	};
};

const inRows = (
	layout: Extract<TLayout, { kind: "rows" }>,
	x: number,
	y: number,
	gap: number,
): IUnit => {
	const { heights, widths, shift = [0, 0.5], jitter = 0 } = layout;
	const period = heights.reduce((sum, h) => sum + h, 0);
	const turn = Math.floor(y / period);
	let row = turn * heights.length;
	let y0 = turn * period;

	for (const h of heights) {
		if (y < y0 + h) {
			break;
		}

		y0 += h;
		row++;
	}

	const h = heights[modulo(row, heights.length)] ?? 4;
	const own = widths[modulo(row, widths.length)] ?? 8;
	const bricks = typeof own === "number" ? [own] : own;
	const round = bricks.reduce((sum, w) => sum + w, 0);
	const from =
		Math.round((shift[modulo(row, shift.length)] ?? 0) * (bricks[0] ?? 8)) +
		(jitter ? Math.floor(hashAt(row, 3, 5) * round) : 0);
	const place = Math.floor((x - from) / round);
	let x0 = from + place * round;
	let index = place * bricks.length;
	const cut = (i: number) => (jitter ? Math.round((hashAt(i, row, 8) - 0.5) * jitter) : 0);

	for (const w of bricks) {
		const end = x0 + w;

		if (x < end + cut(index + 1) || w === bricks.at(-1)) {
			// With a jitter every joint is moved, the ones at a round's ends alike.
			if (x >= end + cut(index + 1)) {
				return inRect(
					x,
					y,
					end + cut(index + 1),
					y0,
					w - cut(index + 1) + cut(index + 2),
					h,
					hashAt(index + 1, row, 1),
					index + 1 + row,
					gap,
				);
			}

			if (x < x0 + cut(index)) {
				const before = bricks[modulo(index - 1, bricks.length)] ?? w;

				return inRect(
					x,
					y,
					x0 - before + cut(index - 1),
					y0,
					before - cut(index - 1) + cut(index),
					h,
					hashAt(index - 1, row, 1),
					index - 1 + row,
					gap,
				);
			}

			return inRect(
				x,
				y,
				x0 + cut(index),
				y0,
				w - cut(index) + cut(index + 1),
				h,
				hashAt(index, row, 1),
				index + row,
				gap,
			);
		}

		x0 = end;
		index++;
	}

	return inRect(x, y, x0, y0, 8, h, 0, 0, gap);
};

const inFitted = (
	{ size: [W, H], smallest: [w, h] }: Extract<TLayout, { kind: "fitted" }>,
	x: number,
	y: number,
	gap: number,
): IUnit => {
	const j = Math.floor(y / H);
	const lean = Math.round(hashAt(j, 0, 21) * W);
	const i = Math.floor((x - lean) / W);
	let x0 = i * W + lean;
	let y0 = j * H;
	let width = W;
	let height = H;

	// Halved again and again, each time where chance says, until the pieces are small enough.
	for (let k = 1; k < 7; k++) {
		const chance = hashAt(x0 * 7 + k, y0 * 5 + width, 22);
		const canCut = width >= w * 2;
		const canPart = height >= h * 2;

		if ((!canCut && !canPart) || (k > 2 && chance > 0.72)) {
			break;
		}

		if (canCut && (!canPart || width * h > height * w * (0.6 + chance * 0.8))) {
			const at = w + Math.floor(hashAt(x0, y0 + k, 23) * (width - w * 2 + 1));

			if (x < x0 + at) {
				width = at;
			} else {
				x0 += at;
				width -= at;
			}
		} else {
			const at = h + Math.floor(hashAt(x0 + k, y0, 24) * (height - h * 2 + 1));

			if (y < y0 + at) {
				height = at;
			} else {
				y0 += at;
				height -= at;
			}
		}
	}

	return inRect(x, y, x0, y0, width, height, hashAt(x0, y0, 25), x0 + y0, gap);
};

const inPieces = (
	kind: "herringbone" | "basket" | "pinwheel",
	s: number,
	x: number,
	y: number,
	gap: number,
): IUnit => {
	const i = Math.floor(x / s);
	const j = Math.floor(y / s);
	const piece = (u: number, v: number, w: number, h: number) =>
		inRect(x, y, u * s, v * s, w * s, h * s, hashAt(u, v, 31), w > h ? 0 : 1, gap);

	if (kind === "herringbone") {
		const k = modulo(i - j, 4);

		return k < 2 ? piece(i - k, j, 2, 1) : piece(i, j - (3 - k), 1, 2);
	}

	if (kind === "basket") {
		const u = Math.floor(i / 2);
		const v = Math.floor(j / 2);

		return modulo(u + v, 2) === 0 ? piece(u * 2, j, 2, 1) : piece(i, v * 2, 1, 2);
	}

	const u = Math.floor(i / 3) * 3;
	const v = Math.floor(j / 3) * 3;
	const a = i - u;
	const b = j - v;

	if (a === 1 && b === 1) {
		return piece(u + 1, v + 1, 1, 1);
	}

	if (b === 0 && a < 2) {
		return piece(u, v, 2, 1);
	}

	if (a === 2 && b < 2) {
		return piece(u + 2, v, 1, 2);
	}

	return b === 2 && a > 0 ? piece(u + 1, v + 2, 2, 1) : piece(u, v + 1, 1, 2);
};

const inCells = (
	{ size: [w, h], jitter, roundness = 0 }: Extract<TLayout, { kind: "cells" }>,
	x: number,
	y: number,
	gap: number,
): IUnit => {
	let nearest = Number.POSITIVE_INFINITY;
	let next = Number.POSITIVE_INFINITY;
	let id = 0;
	let parity = 0;
	let dx = 0;
	let dy = 0;
	const row = Math.floor(y / h);

	for (let j = row - 2; j <= row + 2; j++) {
		const lean = modulo(j, 2) * 0.5;
		const column = Math.floor(x / w - lean);

		for (let i = column - 2; i <= column + 2; i++) {
			const u = (x + 0.5) / w - (i + lean + 0.5 + (hashAt(i, j, 41) - 0.5) * jitter);
			const v = (y + 0.5) / h - (j + 0.5 + (hashAt(i, j, 42) - 0.5) * jitter);
			const d = Math.hypot(u, v);

			if (d < nearest) {
				next = nearest;
				nearest = d;
				id = hashAt(i, j, 43);
				parity = i + j;
				dx = u;
				dy = v;
			} else if (d < next) {
				next = d;
			}
		}
	}

	const edge = ((next - nearest) * Math.min(w, h)) / 1.5;
	const isJoint = edge < gap * 0.62 || (roundness > 0 && nearest > 0.78 - roundness * 0.26);
	const lean = clamp(1.5 - edge * 0.6, 0.12, 1);

	return {
		id,
		parity,
		left: edge,
		right: edge,
		top: dy < 0 ? edge : 9,
		bottom: dy > 0 ? edge : 9,
		nx: clamp(dx * 2.2, -1, 1) * lean,
		ny: clamp(dy * 2.2, -1, 1) * lean,
		isJoint,
	};
};

const inScales = (
	{ size: [w, h] }: Extract<TLayout, { kind: "scales" }>,
	x: number,
	y: number,
): IUnit => {
	// The upper rows lap those under them, so the first whose round end reaches here is on top.
	const from = Math.floor(y / h);

	for (let j = from - 1; j <= from + 1; j++) {
		const lean = modulo(j, 2) * (w / 2);
		const i = Math.floor((x - lean) / w);
		const u = (x + 0.5 - lean - i * w) / w - 0.5;
		const v = (y + 0.5 - j * h) / h;
		const end = 0.9 + 1.05 * Math.sqrt(Math.max(0, 0.25 - u * u)) * 1.2;

		if (v >= 0 && v <= end) {
			const edge = (end - v) * h;

			return {
				id: hashAt(i, j, 51),
				parity: i + j,
				left: 9,
				right: 9,
				top: 9,
				bottom: edge,
				nx: u * 1.1,
				ny: edge < 1.6 ? 0.7 : -0.25,
				isJoint: edge < 0.9,
			};
		}
	}

	return { id: 0, parity: 0, left: 9, right: 9, top: 9, bottom: 0, nx: 0, ny: 0, isJoint: true };
};

const inLayers = (
	{ thickness: [least, most], wave }: Extract<TLayout, { kind: "layers" }>,
	x: number,
	y: number,
	gap: number,
): IUnit => {
	const Y = Math.floor(
		y +
			(noiseAt(x * 0.06, y * 0.02, 61) - 0.5) * wave * 2 +
			(noiseAt(x * 0.21, 0, 62) - 0.5) * wave * 0.5,
	);
	const period = 48;
	const turn = Math.floor(Y / period);
	let y0 = turn * period;

	for (let k = 0; y0 < (turn + 1) * period; k++) {
		const h = Math.min(
			Math.round(least + hashAt(turn, k, 63) * (most - least)),
			(turn + 1) * period - y0,
		);

		if (Y < y0 + h || h <= 0) {
			return inRect(0, Y, -9, y0, 99, h, hashAt(turn, k, 64), k, gap);
		}

		y0 += h;
	}

	return inRect(0, Y, -9, y0, 99, 4, 0, 0, gap);
};

const unitAt = (layout: TLayout, x: number, y: number, gap: number): IUnit => {
	switch (layout.kind) {
		case "rows":
			return inRows(layout, x, y, gap);
		case "fitted":
			return inFitted(layout, x, y, gap);
		case "cells":
			return inCells(layout, x, y, gap);
		case "scales":
			return inScales(layout, x, y);
		case "layers":
			return inLayers(layout, x, y, gap);
		case "plain":
			return {
				id: 0.5,
				parity: 0,
				left: 9,
				right: 9,
				top: 9,
				bottom: 9,
				nx: 0,
				ny: 0,
				isJoint: false,
			};
		default:
			return inPieces(layout.kind, layout.unit, x, y, gap);
	}
};

export interface ITexel {
	/** Shades lighter or darker than the surface it's on. */
	shade: number;
	nx: number;
	ny: number;
	of: TMaterial;
	glows: boolean;
}

/** What a texture is at one pixel, y growing downward. */
export const texelAt = (
	texture: ITexture,
	px: number,
	py: number,
	of: TMaterial = texture.of,
): ITexel => {
	const {
		isTurned,
		lift = 0,
		joint = 2,
		gap = 1,
		vary = 1,
		relief = 1,
		grain,
		specks = 0,
		veins = 0,
		cracks = 0,
		chips = 0,
		second,
		grown,
		shine = 0,
	} = texture;
	const x = isTurned ? py : px;
	const y = isTurned ? px : py;
	const unit = unitAt(texture.layout, x, y, gap);
	const texel: ITexel = {
		shade: lift,
		nx: (isTurned ? unit.ny : unit.nx) * relief,
		ny: (isTurned ? unit.nx : unit.ny) * relief,
		of,
		glows: false,
	};
	const isOther =
		second &&
		(second[1] < 0
			? modulo(unit.parity, 2) === 1
			: hashAt(Math.floor(unit.id * 1e6), 7, 71) < second[1]);

	if (isOther && second) {
		texel.of = second[0] ?? of;
		texel.shade += second[2];
	}

	const salt = Math.floor(unit.id * 997);
	const isChipped =
		chips > 0 &&
		Math.min(unit.left, unit.right) + Math.min(unit.top, unit.bottom) < 1.5 &&
		hashAt(px, py, 72) < chips;

	if (unit.isJoint || isChipped) {
		texel.shade = lift - joint;
		texel.nx = 0;
		texel.ny = 0;
		texel.of = texture.jointOf ?? of;
		texel.glows = texture.jointGlows === true;

		if (texel.glows) {
			texel.shade = joint + (noiseAt(px * 0.2, py * 0.2, 73) - 0.5) * 3;
		}
	} else {
		texel.shade += (unit.id - 0.5) * 2 * vary;

		if (grain) {
			texel.shade += (noiseAt(x / grain[0] + salt, y / grain[1] + salt, 74) - 0.5) * 2 * grain[2];
		}

		const speck = hashAt(px, py, 75);

		if (speck < specks) {
			texel.shade += speck < specks * 0.6 ? -1 : 1;
		}

		if (veins) {
			const bend = noiseAt(px * 0.09, py * 0.09, 76) * 5;
			const vein = Math.abs(Math.sin(px * 0.11 + py * 0.16 + bend));
			texel.shade += vein < 0.1 ? veins * 1.6 : vein < 0.24 ? veins * 0.8 : 0;
		}

		if (cracks > 0 && hashAt(salt, 1, 77) < cracks) {
			const line = Math.abs(noiseAt(x * 0.17 + salt, y * 0.17, 78) - 0.5);
			texel.shade -= line < 0.035 ? 1.8 : 0;
		}

		if (shine && unit.top === 1 && unit.left === 1) {
			texel.shade += shine;
		}
	}

	if (grown) {
		// It settles first in the joints and on what faces up.
		const need = 1 - grown[1] * 0.95 + (unit.isJoint ? -0.16 : unit.top < 1.5 ? -0.12 : 0.03);

		if (noiseAt(px * 0.13, py * 0.13, 79) * 0.7 + noiseAt(px * 0.33, py * 0.33, 80) * 0.3 > need) {
			return {
				shade: (hashAt(px, py >> 1, 81) - 0.5) * 1.5 + (grown[2] ?? 0),
				nx: 0,
				ny: -0.35,
				of: grown[0],
				glows: false,
			};
		}
	}

	return texel;
};
