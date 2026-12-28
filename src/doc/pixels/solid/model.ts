import { cross3, unit3 } from "#/lib/vector3";

import { seededRandom } from "../field";
import type { TMaterial } from "../ramps";
import { textureOf } from "../textureList";
import type { ITexture } from "../textures";

import { ball, type IFinish, loft, planeOf, type TLook, type TSolid } from "./shapes";
import { add, type T3 } from "./vector";

/** What something is made of, as a model says it. */
export interface IMade {
	of?: TMaterial;
	/** How light it is by itself, 0 to 7; 4 unless given. */
	shade?: number;
	/** A texture by its id, or one of one's own. */
	texture?: string | ITexture;
	look?: TLook;
	glows?: boolean;
	/** No snow lies on it. */
	isBare?: boolean;
	/** What its ends or its top are of, where that's something else. */
	ends?: Omit<IMade, "ends">;
}

export interface IStood extends IMade {
	/** Where the middle of its foot is. */
	at?: T3;
	/** How far it's turned round, in degrees. */
	turn?: number;
	/** What's cut out of it, made with the same model's `hole`. */
	cuts?: readonly TSolid[];
}

type TOutline = readonly (readonly [across: number, up: number])[];

/** The way something faces that stands against a wall: along x, along y, or back. */
export type TFacing = "x" | "y" | "-x" | "-y";
const TURNS: Record<TFacing, number> = { x: 0, y: 90, "-x": 180, "-y": 270 };

export interface IModelLamp {
	at: T3;
	reach: number;
	/** How far from there it is toward whoever looks, whichever way the model is turned. */
	before?: T3;
}

const finishOf = ({ of, shade = 4, texture, look, glows, isBare }: IMade): IFinish => {
	const laid = typeof texture === "string" ? textureOf(texture) : texture;

	return { of: of ?? laid?.of ?? "stone", shade, texture: laid, look, glows, isBare };
};

/** A pointed arch or a round one, its foot at 0: what windows and doors are cut with. */
export const archOf = (width: number, height: number, isPointed = true): TOutline => {
	const half = width / 2;
	const steps = 5;
	const rise = isPointed ? Math.min(width * 0.87, height) : Math.min(half, height);
	const right = Array.from({ length: steps }, (_, i): readonly [number, number] => {
		const t = i / (isPointed ? steps : steps - 0.5);

		if (isPointed) {
			// Each side is part of a circle round the foot of the other.
			const angle = (t * Math.PI) / 3;

			return [
				-half + width * Math.cos(angle),
				height - rise + (rise * Math.sin(angle)) / Math.sin(Math.PI / 3),
			];
		}

		return [half * Math.cos((t * Math.PI) / 2), height - rise + rise * Math.sin((t * Math.PI) / 2)];
	});

	return [
		[-half, 0],
		[half, 0],
		...right,
		...(isPointed ? [[0, height] as const] : []),
		...[...right].reverse().map(([x, y]) => [-x, y] as const),
	];
};

/**
 * What a model is built with. Everything stands on the middle of its foot, in units that are a pixel wide
 * on a level edge. `at` and `turned` move all that's built inside them, so a tower is said once.
 */
export class Model {
	readonly solids: TSolid[] = [];
	readonly lamps: IModelLamp[] = [];
	readonly random: () => number;
	/** How much snow lies on what faces up, 0 to 1, and what it's of. */
	snow: { much: number; of: TMaterial; shade: number } | null = null;
	private from: T3 = [0, 0, 0];
	private angle = 0;

	constructor(seed = 1) {
		this.random = seededRandom(seed);
	}

	/** A number between two. */
	between = (least: number, most: number) => least + (most - least) * this.random();

	private put = ([x, y, z]: T3): T3 => {
		const [c, s] = [Math.cos((this.angle * Math.PI) / 180), Math.sin((this.angle * Math.PI) / 180)];

		return add(this.from, [x * c - y * s, x * s + y * c, z]);
	};

	/** Builds what's inside from another place, turned so many degrees. */
	within = <T>(at: T3, turn: number, build: () => T): T => {
		const [from, angle] = [this.from, this.angle];
		this.from = this.put(at);
		this.angle += turn;
		const made = build();
		this.from = from;
		this.angle = angle;

		return made;
	};

	/** The same on each of the ways given, as a tower has its windows. */
	facing = (ways: readonly TFacing[], build: () => void) => {
		for (const way of ways) {
			this.within([0, 0, 0], TURNS[way], build);
		}
	};

	/** The shapes that are made inside, taken out of the model again: for `cuts`. */
	hole = (build: () => void): TSolid[] => {
		const count = this.solids.length;
		build();

		return this.solids.splice(count);
	};

	private stand = (
		{ at = [0, 0, 0], turn = 0, cuts, ...made }: IStood,
		bottom: readonly T3[],
		top: readonly T3[],
		isRound?: boolean,
	) => {
		const solid = this.within(at, turn, () =>
			loft(bottom.map(this.put), top.map(this.put), {
				sides: finishOf(made),
				ends: made.ends && finishOf({ ...made, texture: undefined, look: undefined, ...made.ends }),
				isRound,
			}),
		);
		this.solids.push({ ...solid, cuts });
	};

	/** A wall, a step, a beam: `top` is how much of its width and depth its top has, 0 for a pyramid. */
	box = ({
		size: [x, y, z],
		top = 1,
		...rest
	}: IStood & { size: T3; top?: number | readonly [number, number] }) => {
		const [byX, byY] = typeof top === "number" ? [top, top] : top;
		const at = (z: number, a: number, b: number): T3[] => [
			[(-x / 2) * a, (-y / 2) * b, z],
			[(x / 2) * a, (-y / 2) * b, z],
			[(x / 2) * a, (y / 2) * b, z],
			[(-x / 2) * a, (y / 2) * b, z],
		];
		this.stand(rest, at(0, 1, 1), at(z, byX, byY));
	};

	/** A post, a column, a spire: `radius` at its foot, `top` at its top, with so many sides; from 12 it's round. */
	post = ({
		radius,
		top = radius,
		height,
		sides = 16,
		...rest
	}: IStood & { radius: number; top?: number; height: number; sides?: number }) => {
		const at = (z: number, r: number) =>
			Array.from({ length: sides }, (_, i): T3 => {
				const angle = ((i + 0.5) / sides) * Math.PI * 2;
				// Its flat sides are as far out as asked, whatever their number.
				const out = r / Math.cos(Math.PI / sides);

				return [Math.cos(angle) * out, Math.sin(angle) * out, z];
			});
		this.stand(rest, at(0, radius), at(height, top), sides >= 12);
	};

	/**
	 * Raised ground with a level top, its middle at `at`: each step is how far out it is there, as a share
	 * of `size`, and how high. Longer than it's deep, with round corners and no straight side.
	 */
	mound = ({
		size: [x, y],
		steps,
		...rest
	}: Omit<IStood, "cuts"> & {
		size: readonly [number, number];
		steps: readonly (readonly [share: number, up: number])[];
	}) => {
		const sides = 30;
		const outline = Array.from({ length: sides }, (_, i): readonly [number, number] => {
			const angle = (i / sides) * Math.PI * 2;
			const [a, b] = [Math.cos(angle), Math.sin(angle)];
			// Fuller than an ellipse, so what stands on it has room in its corners.
			const out = (a ** 4 + b ** 4) ** -0.25 * this.between(0.97, 1.02);

			return [(a * out * x) / 2, (b * out * y) / 2];
		});
		const at = ([share, up]: readonly [number, number]) =>
			outline.map(([a, b]): T3 => [a * share, b * share, up]);

		for (let i = 1; i < steps.length; i++) {
			this.stand(rest, at(steps[i - 1]), at(steps[i]));
		}
	};

	/** A flat outline that bulges outward, so thick, standing along y and facing x: a gable, an arch, a flag. */
	slab = ({ points, thick, ...rest }: IStood & { points: TOutline; thick: number }) => {
		const at = (x: number) => points.map(([across, up]): T3 => [x, across, up]);
		this.stand(rest, at(-thick / 2), at(thick / 2));
	};

	/** A pitched roof over a house so long (along x) and so wide, on its eaves. Its slopes are its sides. */
	roof = ({ size: [x, y, z], thick = 2, ...rest }: IStood & { size: T3; thick?: number }) => {
		for (const side of [-1, 1]) {
			const at = (from: number): T3[] => [
				[from, side * (y / 2), 0],
				[from, 0, z],
				[from, 0, z + thick],
				[from, side * (y / 2), thick],
			];
			this.stand(rest, at(-x / 2), at(x / 2));
		}
	};

	/** A beam, a branch, a rope from one place to another, thinner at its end if asked. */
	beam = ({
		from,
		to,
		thick,
		thin = thick,
		sides = 4,
		...rest
	}: Omit<IStood, "at"> & { from: T3; to: T3; thick: number; thin?: number; sides?: number }) => {
		const way = unit3(add(to, from, -1));
		const across = Math.abs(way[2]) > 0.99 ? ([1, 0, 0] as const) : unit3(cross3([0, 0, 1], way));
		const up = cross3(way, across);
		const at = (middle: T3, size: number) =>
			Array.from({ length: sides }, (_, i): T3 => {
				const angle = ((i + 0.5) / sides) * Math.PI * 2;
				const out = size / 2 / Math.cos(Math.PI / sides);

				return add(add(middle, across, Math.cos(angle) * out), up, Math.sin(angle) * out);
			});
		this.stand(rest, at(from, thick), at(to, thin), sides >= 6);
	};

	/** A ball or an egg; `at` is its middle. */
	ball = ({ at = [0, 0, 0], size, ...made }: IMade & { at?: T3; size: number | T3 }) => {
		const reach: T3 = typeof size === "number" ? [size, size, size] : size;
		this.solids.push(ball(this.put(at), reach, finishOf(made)));
	};

	/** A rock with broken faces, its foot at `at`: more `faces` make it rounder. */
	boulder = ({
		at = [0, 0, 0],
		size: [x, y, z],
		faces = 16,
		...made
	}: IMade & { at?: T3; size: T3; faces?: number }) => {
		const finish = finishOf(made);
		const middle: T3 = this.put([at[0], at[1], at[2] + z * 0.35]);
		const planes = Array.from({ length: faces }, (_, i) => {
			const rise = 1 - (i / faces) * 1.3;
			const angle = i * 2.399963 + this.between(-0.5, 0.5);
			const out = Math.sqrt(Math.max(1 - rise * rise, 0));
			const n = unit3([Math.cos(angle) * out, Math.sin(angle) * out, rise]);
			const reach = Math.hypot(n[0] * x * 0.5, n[1] * y * 0.5, n[2] * z * 0.65);

			return planeOf(n, add(middle, n, reach * this.between(0.78, 1)), finish);
		});
		const points = [-1, 1].flatMap((a) =>
			[-1, 1].flatMap((b) =>
				[-1, 1].map(
					(c): T3 => [
						middle[0] + (a * Math.max(x, y)) / 2,
						middle[1] + (b * Math.max(x, y)) / 2,
						middle[2] + c * z * 0.65,
					],
				),
			),
		);
		// Its foot is in the ground.
		planes.push(planeOf([0, 0, -1], this.put(at), finish));
		this.solids.push({ kind: "loft", planes, points, isLoose: true });
	};

	/** Light the block gives the picture. */
	lamp = (at: T3, reach: number, before?: T3) => {
		this.lamps.push({ at: this.put(at), reach, before });
	};
}
