import { MOST_STEPS, STEP_NUMBERS } from "#/doc/gradients/gradientBends";
import { gazeAt, hasDepth, isLit, nearSizeOf, type TGaze } from "#/doc/gradients/gradientGaze";
import {
	gradientBetween,
	momentAt,
	stepsAt,
	type TMoment,
	zoomedAt,
	zooms,
} from "#/doc/gradients/gradientLoop";
import { RAMP_LENGTH, rampOf } from "#/doc/gradients/gradientRamp";
import type { TGradient, TGradientShape } from "#/doc/gradients/gradientSchema";
import { unitsOf } from "#/doc/gradients/gradientUnits";
import { lerp, TAU } from "#/lib/math";
import type { ISize } from "#/lib/size";

import { createLattice, LATTICE_SIDE } from "./lattice";
import { createPatternCells } from "./patternCells";
import { createPrograms, finishFor, type IReadyProgram, type TPart } from "./programs";
import { finishUniformsOf, needsBlur, shapeUniformsOf, type TUniforms } from "./uniforms";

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
	/** What a song does to it just now, after all that hands did, as `bendSteps()` has it. */
	swells?: number[];
	/** How much of the way from the colors last drawn to these it goes, 0 to 1. */
	colorsBy?: number;
}

/** The steps of what was done to a gradient, and those of a song after them. */
const withSwells = (steps: Float32Array<ArrayBuffer>, swells: number[]) =>
	swells.length === 0
		? steps
		: new Float32Array([...steps, ...swells].slice(-MOST_STEPS * STEP_NUMBERS));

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

/** A shape drawn as light, and how large. */
interface IPicture {
	texture: WebGLTexture;
	size: string;
}

/** One shape to draw: into which picture, how large, and how far it's opened inside another. */
interface IDrawing {
	into: IPicture;
	of: TGradient;
	size?: number;
	opened?: number;
}

/** Under another name, or the linter takes it for a hook. */
const use = (gl: TGl, program: WebGLProgram) => gl["useProgram"](program);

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
			format,
			kind,
			programs: createPrograms(gl),
			ramp: textureOf(gl.LINEAR, gl.CLAMP_TO_EDGE),
			cells: createPatternCells(gl, () => textureOf(gl.LINEAR, gl.CLAMP_TO_EDGE)),
			lattice: textureOf(gl.NEAREST, gl.REPEAT),
			scene: { texture: textureOf(gl.LINEAR, gl.MIRRORED_REPEAT), size: "" },
			/** The one a loop is leaving, while it goes from one gradient to the next. */
			leaving: { texture: textureOf(gl.LINEAR, gl.MIRRORED_REPEAT), size: "" },
			/** How near each part is, for one with depth. */
			near: { texture: textureOf(gl.LINEAR, gl.MIRRORED_REPEAT), size: "" },
			/** The shape as its lamps light it. */
			lit: { texture: textureOf(gl.LINEAR, gl.MIRRORED_REPEAT), size: "" },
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
	const programOf = (part: TPart, waits: boolean) => partsNow().programs(part, waits);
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
		{ program, places }: IReadyProgram,
		bentSize: [wide: number, high: number],
		look: number,
		zoom: { gone: number; opened: number },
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
			gone: { by: 1, values: [zoom.gone] },
			opened: { by: 1, values: [zoom.opened] },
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
		{ program, places }: IReadyProgram,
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
	/** Lights the shape with the gradient's lamps, and has the finish drawn from that. */
	const drawLamps = (
		gradient: TGradient,
		time: number,
		{ program, places }: IReadyProgram,
		arrived: number,
	) => {
		const { scene, lit, buffer, format, kind } = partsNow();
		const [wide, high] = scene.size.split("x").map(Number);
		gl.activeTexture(gl.TEXTURE7 + 1);
		gl.bindTexture(gl.TEXTURE_2D, lit.texture);

		if (lit.size !== scene.size) {
			gl.texImage2D(gl.TEXTURE_2D, 0, format, wide, high, 0, gl.RGBA, kind, null);
			lit.size = scene.size;
		}

		gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
		gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, lit.texture, 0);
		gl.viewport(0, 0, wide, high);
		use(gl, program);
		const { lamps, lampPlaces, lampColors } = finishUniformsOf(gradient);
		tell(places, {
			lamps,
			lampPlaces,
			lampColors,
			turn: { by: 1, values: [time * TAU] },
			scene: { by: "whole", values: [2] },
			before: { by: "whole", values: [3] },
			arrived: { by: 1, values: [arrived] },
			whole: { by: 2, values: [wide, high] },
			unit: { by: 1, values: [unitsOf(wide, high)] },
		});
		gl.drawArrays(gl.TRIANGLES, 0, 3);
		gl.activeTexture(gl.TEXTURE2);
		gl.bindTexture(gl.TEXTURE_2D, lit.texture);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
		gl.generateMipmap(gl.TEXTURE_2D);
	};
	const drawFinish = (
		gradient: TGradient,
		{ width, height, time = 0, gaze = gazeAt(time) }: IGradientView,
		{ program, places }: IReadyProgram,
		near: IReadyProgram | null,
		lamps: IReadyProgram | null,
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

		if (lamps) {
			drawLamps(gradient, time, lamps, arrived);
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
			// What lamps light has both of them in it already.
			arrived: { by: 1, values: [lamps ? 1 : arrived] },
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
			// Where its loop begins it's only itself.
			const zoomed =
				zooms(gradient) && time % 1 !== 0 ? zoomedAt(gradient.size, gradient.zoom, time) : null;
			const pictures: IDrawing[] = zoomed
				? [
						{ into: leaving, of: from, size: zoomed.outer },
						{ into: scene, of: from, size: zoomed.inner, opened: zoomed.opened },
					]
				: isOneShape
					? [{ into: scene, of: from }]
					: [
							{ into: leaving, of: from },
							{ into: scene, of: to },
						];
			const drawings = pictures.map(
				({ into, of: { shape, seed, colors, spots }, size = now.size, opened = -1 }) => ({
					into,
					gradient: { ...now, shape, seed, colors, spots, size },
					zoom: { gone: 1 - now.size / size, opened },
					program: programOf(shape, !!view.waits),
				}),
			);
			const finish = programOf(finishFor(gradient), !!view.waits);
			const near = hasDepth(now) ? programOf("near", !!view.waits) : null;
			const lamps = isLit(now) ? programOf("lamps", !!view.waits) : null;

			if (
				!finish ||
				(hasDepth(now) && !near) ||
				(isLit(now) && !lamps) ||
				drawings.some(({ program }) => !program)
			) {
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
			const steps = withSwells(stepsAt(gradient, time, moment), view.swells ?? []);

			for (let look = hasLooked; look < hasLooked + looks; look++) {
				const bentSize = drawBent(steps, { ...view, width, height }, look);

				if (!bentSize) {
					return false;
				}

				for (const { into, gradient: one, zoom, program } of drawings) {
					if (program) {
						const size = { ...view, width, height };
						drawShape(into, one, moment, size, program, bentSize, look, zoom);
					}
				}

				// A lot at once is taken for a card that hangs.
				gl.flush();
			}

			const isBetween = zoomed !== null || !isOneShape;
			const isLeaving = isBetween || (before !== null && arrived < 1);
			// One that zooms says for each place how much of it is there yet.
			const come = zoomed ? 1 : by;
			drawFinish(
				now,
				{ ...view, width, height },
				finish,
				near,
				lamps,
				isLeaving ? (isBetween ? leaving : before) : null,
				isLeaving ? (isBetween ? come : arrived) : 1,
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
