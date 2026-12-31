import { STEP_NUMBERS } from "#/doc/gradients/gradientBends";
import { gazeAt, hasDepth, nearSizeOf, type TGaze } from "#/doc/gradients/gradientGaze";
import { gradientBetween, momentAt, stepsAt, type TMoment } from "#/doc/gradients/gradientLoop";
import { RAMP_LENGTH, rampOf } from "#/doc/gradients/gradientRamp";
import type { TGradient, TGradientShape } from "#/doc/gradients/gradientSchema";
import { unitsOf } from "#/doc/gradients/gradientUnits";
import { lerp, TAU } from "#/lib/math";
import type { ISize } from "#/lib/size";

import { BEND } from "./bendShader";
import { finishOf, finishPartsOf } from "./finishShader";
import { createLattice, LATTICE_SIDE } from "./lattice";
import { NEAR } from "./nearShader";
import { createPatternCells } from "./patternCells";
import { shaderOf } from "./shapes";
import { COVER } from "./shapes/common";
import { finishUniformsOf, needsBlur, shapeUniformsOf, type TUniforms } from "./uniforms";

interface IProgram {
	program: WebGLProgram;
	/** Null until it's been compiled, which goes on beside everything else. */
	places: Map<string, WebGLUniformLocation> | null;
	shaders: WebGLShader[];
}

export interface IGradientView {
	/** The picture's size in pixels. */
	width: number;
	height: number;
	/** How far round its loop it is, 0 to 1. */
	time?: number;
	/** How large the shape itself is drawn against the picture: less while it moves, more for a file. */
	fineness?: number;
	/**
	 * How many looks are taken at it, each a part of a pixel off, and averaged: more are smoother.
	 * A still picture can take them over many frames, by how many it has had.
	 */
	looks?: number;
	hasLooked?: number;
	/** Waits for the shader rather than drawing nothing. */
	waits?: boolean;
	/** How far it has gone from the picture `holdBefore()` kept to this one, 0 to 1. */
	arrived?: number;
	/** Where one with depth is looked at from; without it, from where its loop has gone round to. */
	gaze?: TGaze;
	/** How much of the way from the colors last drawn to these it goes, 0 to 1. */
	colorsBy?: number;
}

/** The most pixels a shape is drawn in at once, whatever the picture's size; more for a file. */
const MOST_SHAPE_PIXELS = 20_000_000;
const MOST_FILE_PIXELS = 48_000_000;
/** The most places the bends are worked out for: between those it's as good as straight. */
const MOST_BENT = 600_000;
const MOST_STILL_BENT = 4_000_000;
const MOST_FILE_BENT = 12_000_000;

/** How far off its place each look is, in pixels: the first not at all, and the rest spread evenly. */
const nudgeOf = (look: number): [x: number, y: number] => [
	((0.5 + look * 0.7549) % 1) - 0.5,
	((0.5 + look * 0.5698) % 1) - 0.5,
];

type TGl = WebGL2RenderingContext;

/** A finish by what it has in it (`finishPartsOf()`). */
type TFinish = `finish${"" | "+pattern"}${"" | "+depth"}`;

/** Whatever has a shader of its own: each shape, what bends it, and what finishes it. */
type TPart = TGradientShape | "bend" | "near" | TFinish;

/** A shape drawn as light, and how large. */
interface IPicture {
	texture: WebGLTexture;
	size: string;
}

const isFinish = (part: TPart): part is TFinish => part.startsWith("finish");

const finishFor = (gradient: TGradient): TFinish => {
	const { hasPattern, hasDepth } = finishPartsOf(gradient);

	return `finish${hasPattern ? "+pattern" : ""}${hasDepth ? "+depth" : ""}`;
};

const sourceOf = (part: TPart) => {
	if (isFinish(part)) {
		return finishOf({ hasPattern: part.includes("+pattern"), hasDepth: part.includes("+depth") });
	}

	return part === "bend" ? BEND : part === "near" ? NEAR : shaderOf(part);
};

/** Under another name, or the linter takes it for a hook. */
const use = (gl: TGl, program: WebGLProgram) => gl["useProgram"](program);

const startProgram = (gl: TGl, source: string): IProgram => {
	const program = gl.createProgram();
	const shaders = (
		[
			[gl.VERTEX_SHADER, COVER],
			[gl.FRAGMENT_SHADER, source],
		] as const
	).map(([kind, text]) => {
		const shader = gl.createShader(kind);

		if (!shader) {
			throw new Error("no shader");
		}

		gl.shaderSource(shader, text);
		gl.compileShader(shader);
		gl.attachShader(program, shader);

		return shader;
	});
	gl.linkProgram(program);

	return { program, places: null, shaders };
};

const finishProgram = (gl: TGl, made: IProgram) => {
	if (!gl.getProgramParameter(made.program, gl.LINK_STATUS)) {
		if (gl.isContextLost()) {
			return null;
		}

		const why = made.shaders.map((shader) => gl.getShaderInfoLog(shader)).join("\n");
		throw new Error(`a gradient's shader: ${why || gl.getProgramInfoLog(made.program)}`);
	}

	const places = new Map<string, WebGLUniformLocation>();
	const count = gl.getProgramParameter(made.program, gl.ACTIVE_UNIFORMS) as number;

	for (let i = 0; i < count; i++) {
		const name = gl.getActiveUniform(made.program, i)?.name;
		const place = name && gl.getUniformLocation(made.program, name);

		if (place) {
			places.set(name.replace("[0]", ""), place);
		}
	}

	made.places = places;

	for (const shader of made.shaders) {
		gl.deleteShader(shader);
	}

	made.shaders = [];

	return places;
};

/**
 * Draws gradients on one canvas.
 * A shape goes into a picture of its own first, as light, and the finish is drawn from that.
 */
export const createGradientEngine = (canvas: HTMLCanvasElement | OffscreenCanvas) => {
	const gl = canvas.getContext("webgl2", {
		alpha: false,
		antialias: false,
		depth: false,
		stencil: false,
		powerPreference: "high-performance",
	}) as TGl | null;

	if (!gl) {
		return null;
	}

	const lattice = createLattice(LATTICE_SIDE);
	let parts: ReturnType<typeof makeParts> | null = null;
	let rampMade = "";
	const rampNow = new Float32Array(RAMP_LENGTH * 4);

	const textureOf = (filter: number, wrap: number) => {
		const texture = gl.createTexture();
		gl.bindTexture(gl.TEXTURE_2D, texture);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);

		return texture;
	};
	/** Everything the card holds for this, made anew if it ever lost it. */
	const makeParts = () => {
		const canLight = !!gl.getExtension("EXT_color_buffer_float");
		// Without it, light past white is lost, and the picture is otherwise the same.
		const format = canLight ? gl.RGBA16F : gl.RGBA8;
		const kind = canLight ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
		gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);

		return {
			parallel: gl.getExtension("KHR_parallel_shader_compile"),
			format,
			kind,
			programs: new Map<TPart, IProgram>(),
			ramp: textureOf(gl.LINEAR, gl.CLAMP_TO_EDGE),
			cells: createPatternCells(gl, () => textureOf(gl.LINEAR, gl.CLAMP_TO_EDGE)),
			lattice: textureOf(gl.NEAREST, gl.REPEAT),
			scene: { texture: textureOf(gl.LINEAR, gl.MIRRORED_REPEAT), size: "" },
			/** The one a loop is leaving, while it goes from one gradient to the next. */
			leaving: { texture: textureOf(gl.LINEAR, gl.MIRRORED_REPEAT), size: "" },
			/** How near each part is, for one with depth. */
			near: { texture: textureOf(gl.LINEAR, gl.MIRRORED_REPEAT), size: "" },
			steps: textureOf(gl.NEAREST, gl.CLAMP_TO_EDGE),
			bent: textureOf(gl.NEAREST, gl.CLAMP_TO_EDGE),
			/** What the bends were last worked out for. */
			bentFor: { steps: new Float32Array(), wide: 0, high: 0, shape: 0, look: 0 },
			buffer: gl.createFramebuffer(),
			/** What was drawn before this, while one picture becomes another. */
			before: null as IPicture | null,
			hasLattice: false,
		};
	};
	const partsNow = () => {
		parts ??= makeParts();

		return parts;
	};
	const programOf = (name: TPart, waits: boolean) => {
		const { programs, parallel } = partsNow();
		let made = programs.get(name);

		if (!made) {
			made = startProgram(gl, sourceOf(name));
			programs.set(name, made);
		}

		if (!made.places) {
			const isDone =
				!parallel || gl.getProgramParameter(made.program, parallel.COMPLETION_STATUS_KHR);

			if (!isDone && !waits) {
				return null;
			}

			if (!finishProgram(gl, made)) {
				return null;
			}
		}

		return { program: made.program, places: made.places ?? new Map() };
	};
	const onLost = (event: Event) => {
		event.preventDefault();
		parts = null;
		rampMade = "";
	};
	canvas.addEventListener("webglcontextlost", onLost);

	const tell = (places: Map<string, WebGLUniformLocation>, uniforms: TUniforms) => {
		for (const [name, { by, values }] of Object.entries(uniforms)) {
			const place = places.get(name);

			if (!place) {
				continue;
			}

			if (by === "whole") {
				gl.uniform1i(place, values[0]);
			} else {
				[gl.uniform1fv, gl.uniform2fv, gl.uniform3fv, gl.uniform4fv][by - 1].call(
					gl,
					place,
					values,
				);
			}
		}
	};
	/** Works out where all of the picture was before it was bent; false while its shader is still being made. */
	const drawBent = (
		steps: Float32Array<ArrayBuffer>,
		{ width, height, fineness = 1, waits }: IGradientView,
		look: number,
	): [wide: number, high: number] | null => {
		if (steps.length === 0) {
			return [0, 0];
		}

		const program = programOf("bend", !!waits);

		if (!program) {
			return null;
		}

		const held = partsNow();
		const by = Math.min(
			fineness,
			Math.sqrt(
				(waits ? MOST_FILE_BENT : fineness < 1 ? MOST_BENT * fineness : MOST_STILL_BENT) /
					(width * height),
			),
		);
		const [wide, high] = [width, height].map((side) => Math.max(Math.round(side * by), 2));
		const { bentFor } = held;
		const isKnown =
			bentFor.wide === wide &&
			bentFor.high === high &&
			bentFor.shape === width / height &&
			bentFor.look === look &&
			bentFor.steps.length === steps.length &&
			steps.every((value, i) => value === bentFor.steps[i]);
		gl.activeTexture(gl.TEXTURE5);
		gl.bindTexture(gl.TEXTURE_2D, held.bent);

		if (isKnown) {
			return [wide, high];
		}

		if (bentFor.wide !== wide || bentFor.high !== high) {
			const { RG32UI, RG_INTEGER, UNSIGNED_INT } = gl;
			gl.texImage2D(gl.TEXTURE_2D, 0, RG32UI, wide, high, 0, RG_INTEGER, UNSIGNED_INT, null);
		}

		held.bentFor = { steps, wide, high, shape: width / height, look };
		const count = steps.length / STEP_NUMBERS;
		gl.activeTexture(gl.TEXTURE4);
		gl.bindTexture(gl.TEXTURE_2D, held.steps);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 2, count, 0, gl.RGBA, gl.FLOAT, steps);
		gl.bindFramebuffer(gl.FRAMEBUFFER, held.buffer);
		gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, held.bent, 0);
		gl.viewport(0, 0, wide, high);
		use(gl, program.program);
		tell(program.places, {
			steps: { by: "whole", values: [4] },
			stepCount: { by: "whole", values: [count] },
			whole: { by: 2, values: [wide, high] },
			unit: { by: 1, values: [unitsOf(wide, high)] },
			nudge: { by: 2, values: nudgeOf(look) },
		});
		gl.drawArrays(gl.TRIANGLES, 0, 3);

		return [wide, high];
	};
	/** The colors from dark to light, as light: what's drawn with goes there over a few frames. */
	const setRamp = ({ from, to, by }: TMoment, colorsBy: number) => {
		const nameOf = ({ colors, blend }: TGradient) =>
			colors.map(({ color, at }) => `${color}${at}`).join() + blend;
		const wanted = nameOf(from) + (to ? `${nameOf(to)}${by}` : "");

		if (wanted === rampMade) {
			return;
		}

		const ramp = rampOf(from);
		const next = to && rampOf(to);
		// A loop's own colors are on their way as it is.
		const share = rampMade === "" || to ? 1 : colorsBy;
		let farthest = 0;

		for (let i = 0; i < ramp.length; i++) {
			const goal = next ? lerp(ramp[i], next[i], by) : ramp[i];
			rampNow[i] += (goal - rampNow[i]) * share;
			farthest = Math.max(farthest, Math.abs(goal - rampNow[i]));
		}

		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, RAMP_LENGTH, 1, 0, gl.RGBA, gl.FLOAT, rampNow);
		rampMade = farthest < 0.002 ? wanted : "on its way";
	};
	/** Draws one shape as light into a picture of its own. */
	const drawShape = (
		into: IPicture,
		gradient: TGradient,
		moment: TMoment,
		{ width, height, time = 0, fineness = 1, colorsBy = 1, waits }: IGradientView,
		{ program, places }: { program: WebGLProgram; places: Map<string, WebGLUniformLocation> },
		bentSize: [wide: number, high: number],
		look: number,
	) => {
		const held = partsNow();
		const by = Math.min(
			fineness,
			Math.sqrt((waits ? MOST_FILE_PIXELS : MOST_SHAPE_PIXELS) / (width * height)),
		);
		const [wide, high] = [width, height].map((side) => Math.max(Math.round(side * by), 1));

		gl.activeTexture(gl.TEXTURE0);
		gl.bindTexture(gl.TEXTURE_2D, held.ramp);
		setRamp(moment, colorsBy);
		gl.activeTexture(gl.TEXTURE1);
		gl.bindTexture(gl.TEXTURE_2D, held.lattice);

		const { from, to, by: far } = moment;

		if (lattice.update(from.seed, time * TAU, gradient.sway, to?.seed, far) || !held.hasLattice) {
			gl.texImage2D(
				gl.TEXTURE_2D,
				0,
				gl.RG32F,
				LATTICE_SIDE,
				LATTICE_SIDE,
				0,
				gl.RG,
				gl.FLOAT,
				lattice.directions,
			);
			held.hasLattice = true;
		}

		gl.activeTexture(gl.TEXTURE2);
		gl.bindTexture(gl.TEXTURE_2D, into.texture);

		if (into.size !== `${wide}x${high}`) {
			gl.texImage2D(gl.TEXTURE_2D, 0, held.format, wide, high, 0, gl.RGBA, held.kind, null);
			into.size = `${wide}x${high}`;
		}

		gl.bindFramebuffer(gl.FRAMEBUFFER, held.buffer);
		gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, into.texture, 0);
		gl.viewport(0, 0, wide, high);
		use(gl, program);

		tell(places, {
			...shapeUniformsOf(gradient),
			ramp: { by: "whole", values: [0] },
			lattice: { by: "whole", values: [1] },
			bent: { by: "whole", values: [5] },
			bentSize: { by: 2, values: bentSize },
			whole: { by: 2, values: [wide, high] },
			unit: { by: 1, values: [unitsOf(wide, high)] },
			turn: { by: 1, values: [time * TAU] },
			nudge: { by: 2, values: nudgeOf(look) },
		});

		if (look > 0) {
			gl.enable(gl.BLEND);
			// By a color, not by its alpha: some drivers leave that out.
			const share = 1 / (look + 1);
			gl.blendColor(share, share, share, share);
			gl.blendFunc(gl.CONSTANT_COLOR, gl.ONE_MINUS_CONSTANT_COLOR);
		}

		gl.drawArrays(gl.TRIANGLES, 0, 3);
		gl.disable(gl.BLEND);
	};
	/** Works out how near each part of the picture is. */
	const drawNear = (
		gradient: TGradient,
		width: number,
		height: number,
		{ program, places }: { program: WebGLProgram; places: Map<string, WebGLUniformLocation> },
		arrived: number,
	) => {
		const { near, buffer, format, kind } = partsNow();
		const [wide, high] = nearSizeOf(width, height);
		gl.activeTexture(gl.TEXTURE7);
		gl.bindTexture(gl.TEXTURE_2D, near.texture);

		if (near.size !== `${wide}x${high}`) {
			gl.texImage2D(gl.TEXTURE_2D, 0, format, wide, high, 0, gl.RGBA, kind, null);
			near.size = `${wide}x${high}`;
		}

		gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
		gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, near.texture, 0);
		gl.viewport(0, 0, wide, high);
		use(gl, program);
		tell(places, {
			depth: finishUniformsOf(gradient).depth,
			scene: { by: "whole", values: [2] },
			before: { by: "whole", values: [3] },
			arrived: { by: 1, values: [arrived] },
			whole: { by: 2, values: [wide, high] },
			unit: { by: 1, values: [unitsOf(wide, high)] },
		});
		gl.drawArrays(gl.TRIANGLES, 0, 3);
	};
	const drawFinish = (
		gradient: TGradient,
		{ width, height, time = 0, gaze = gazeAt(time) }: IGradientView,
		{ program, places }: { program: WebGLProgram; places: Map<string, WebGLUniformLocation> },
		near: { program: WebGLProgram; places: Map<string, WebGLUniformLocation> } | null,
		before: IPicture | null,
		arrived: number,
	) => {
		const blurs = needsBlur(gradient);
		const { scene } = partsNow();

		for (const [unit, picture] of [
			[gl.TEXTURE3, before],
			[gl.TEXTURE2, scene],
		] as const) {
			gl.activeTexture(unit);
			gl.bindTexture(gl.TEXTURE_2D, picture?.texture ?? null);

			if (picture) {
				gl.texParameteri(
					gl.TEXTURE_2D,
					gl.TEXTURE_MIN_FILTER,
					blurs ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR,
				);
			}

			if (picture && blurs) {
				gl.generateMipmap(gl.TEXTURE_2D);
			}
		}

		if (near) {
			drawNear(gradient, width, height, near, arrived);
		}

		gl.activeTexture(gl.TEXTURE6);
		const cellsSize = partsNow().cells.bind(gradient, { width, height });
		gl.bindFramebuffer(gl.FRAMEBUFFER, null);
		gl.viewport(0, 0, width, height);
		use(gl, program);
		tell(places, {
			...finishUniformsOf(gradient),
			...(cellsSize
				? { cellsSize: { by: 2, values: [cellsSize.width, cellsSize.height] } }
				: { pattern: { by: 4, values: [0, 0, 1, 0] } }),
			cells: { by: "whole", values: [6] },
			near: { by: "whole", values: [7] },
			scene: { by: "whole", values: [2] },
			ramp: { by: "whole", values: [0] },
			before: { by: "whole", values: [3] },
			arrived: { by: 1, values: [arrived] },
			gaze: { by: 2, values: gaze },
			whole: { by: 2, values: [width, height] },
			unit: { by: 1, values: [unitsOf(width, height)] },
		});
		gl.drawArrays(gl.TRIANGLES, 0, 3);
	};

	return {
		canvas,
		/** Draws it, and says whether it did: not while its shader is still being made. */
		draw: (gradient: TGradient, view: IGradientView) => {
			if (gl.isContextLost()) {
				return false;
			}

			const { time = 0, arrived = 1 } = view;
			const moment = momentAt(gradient, time);
			const { from, to, by } = moment;
			const now = to ? gradientBetween(from, to, by) : from;
			const { scene, leaving, before, format } = partsNow();
			// Two of one shape and seed differ in nothing that isn't halfway already.
			const isOneShape =
				!to ||
				(to.shape === from.shape &&
					to.seed === from.seed &&
					(to.shape !== "mesh" || JSON.stringify(to.spots) === JSON.stringify(from.spots)));
			const pictures = (
				isOneShape
					? [{ into: scene, of: from }]
					: [
							{ into: leaving, of: from },
							{ into: scene, of: to },
						]
			).map(({ into, of: { shape, seed, colors, spots } }) => ({
				into,
				gradient: { ...now, shape, seed, colors, spots },
				program: programOf(shape, !!view.waits),
			}));
			const finish = programOf(finishFor(gradient), !!view.waits);
			const near = hasDepth(now) ? programOf("near", !!view.waits) : null;

			if (!finish || (hasDepth(now) && !near) || pictures.some(({ program }) => !program)) {
				return false;
			}

			const [width, height] = [view.width, view.height].map((side) =>
				Math.max(Math.round(side), 1),
			);

			if (canvas.width !== width || canvas.height !== height) {
				canvas.width = width;
				canvas.height = height;
			}

			// Asked for more than it can hold, a browser quietly hands over a smaller one.
			if (view.waits && gl.drawingBufferWidth * gl.drawingBufferHeight < width * height) {
				return false;
			}

			const { hasLooked = 0 } = view;
			// Without light past white, colors are too coarse to be averaged.
			const looks = format === gl.RGBA16F ? (view.looks ?? 1) : 1;
			const steps = stepsAt(gradient, time, moment);

			for (let look = hasLooked; look < hasLooked + looks; look++) {
				const bentSize = drawBent(steps, { ...view, width, height }, look);

				if (!bentSize) {
					return false;
				}

				for (const { into, gradient: one, program } of pictures) {
					if (program) {
						drawShape(into, one, moment, { ...view, width, height }, program, bentSize, look);
					}
				}

				// A lot at once is taken for a card that hangs.
				gl.flush();
			}

			const isLeaving = !isOneShape || (before !== null && arrived < 1);
			drawFinish(
				now,
				{ ...view, width, height },
				finish,
				near,
				isLeaving ? (isOneShape ? before : leaving) : null,
				isLeaving ? (isOneShape ? arrived : by) : 1,
			);

			return true;
		},
		/** Keeps the picture that was drawn last, for the next one to come out of. */
		holdBefore: () => {
			if (!parts?.scene.size || gl.isContextLost()) {
				return;
			}

			const { scene, before } = parts;
			parts.scene = before ?? { texture: textureOf(gl.LINEAR, gl.MIRRORED_REPEAT), size: "" };
			parts.before = scene;
		},
		/** Whether the colors last drawn are still on their way to the ones asked for. */
		isBlending: () => rampMade === "on its way",
		/** Has a shader made while nothing waits for it. */
		prepare: (part: TGradientShape | "bend") => {
			if (!gl.isContextLost()) {
				programOf(part, false);
			}
		},
		isLost: () => gl.isContextLost(),
		/** Puts the map of the pattern over a gradient on the card, so a film never waits for one. */
		holdPattern: (gradient: TGradient, size: ISize) => {
			if (!gl.isContextLost()) {
				partsNow().cells.bind(gradient, size);
			}
		},
		/** Gives back what the card holds for it. */
		close: () => {
			canvas.removeEventListener("webglcontextlost", onLost);
			gl.getExtension("WEBGL_lose_context")?.loseContext();
			parts = null;
		},
	};
};

export type TGradientEngine = NonNullable<ReturnType<typeof createGradientEngine>>;
