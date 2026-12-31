import { MOST_STEPS, STEP_NUMBERS } from "#/doc/gradients/gradientBends";
import { gazeAt, hasDepth, isLit, nearSizeOf, type TGaze } from "#/doc/gradients/gradientGaze";
import { stepsAt, type TMoment } from "#/doc/gradients/gradientLoop";
import type { TGradient, TGradientShape } from "#/doc/gradients/gradientSchema";
import { lookedBack, trailOf } from "#/doc/gradients/gradientTrails";
import { unitsOf } from "#/doc/gradients/gradientUnits";
import { mod, TAU, type TVec } from "#/lib/math";
import type { ISize } from "#/lib/size";

import { createBendMap } from "./bendMap";
import { createColorRamp } from "./colorRamp";
import { drawingsAt } from "./drawings";
import { createLattice, LATTICE_SIDE } from "./lattice";
import { createPatternCells } from "./patternCells";
import { createPrograms, finishFor, type IReadyProgram, type TPart } from "./programs";
import { mixIn, takeProgram } from "./tell";
import { createTrails } from "./trails";
import { finishUniformsOf, needsBlur, shapeUniformsOf } from "./uniforms";

export interface IGradientView {
	/** The picture's size in pixels. */
	width: number;
	height: number;
	/** How far round its loop it is, 0 to 1. */
	time?: number;
	/** How large the shape itself is drawn against the picture: less while it moves. */
	fineness?: number;
	/**
	 * How many looks are taken at it, each a part of a pixel off, and averaged: more are smoother.
	 * A still picture can take them over many frames, by how many it has had.
	 */
	looks?: number;
	hasLooked?: number;
	/**
	 * How far round the loop it was the last time, for one that plays and leaves a trail.
	 * What's drawn goes on from the trail there is; without it that's made anew, each look from an earlier moment.
	 */
	since?: number;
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
/** How many looks at one with trails are taken at how it is now, and not only at what it left behind. */
const MOST_NOW_LOOKS = 12;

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

/** What a moment is added to: the picture as it is now, or the light it left. */
interface IAdded {
	part: "now" | "left";
	share: number;
	count: number;
}

const sizeOf = ({ size }: IPicture) => size.split("x").map(Number) as [wide: number, high: number];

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
	const ramp = createColorRamp(gl);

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
			bendMap: createBendMap(gl, textureOf),
			trails: createTrails(gl, textureOf),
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
		ramp.forget();
	};
	canvas.addEventListener("webglcontextlost", onLost);

	/** Where all of the picture was before it was bent; null while its shader is still being made. */
	const drawBent = (
		steps: Float32Array<ArrayBuffer>,
		{ width, height, fineness = 1, waits }: IGradientView,
		nudge: [x: number, y: number],
	): [wide: number, high: number] | null => {
		if (steps.length === 0) {
			return [0, 0];
		}

		const program = programOf("bend", !!waits);
		const { bendMap, buffer } = partsNow();

		return (
			program &&
			bendMap(steps, { width, height, fineness, isFile: !!waits, nudge }, buffer, program)
		);
	};
	/** Draws one shape as light into a picture of its own. */
	const drawShape = (
		into: IPicture,
		gradient: TGradient,
		moment: TMoment,
		{ width, height, time = 0, fineness = 1, colorsBy = 1, waits }: IGradientView,
		program: IReadyProgram,
		bentSize: [wide: number, high: number],
		nudge: [x: number, y: number],
		share: number,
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
		ramp.set(moment, colorsBy);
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
		takeProgram(gl, program, {
			...shapeUniformsOf(gradient),
			ramp: { by: "whole", values: [0] },
			lattice: { by: "whole", values: [1] },
			bent: { by: "whole", values: [5] },
			bentSize: { by: 2, values: bentSize },
			whole: { by: 2, values: [wide, high] },
			unit: { by: 1, values: [unitsOf(wide, high)] },
			turn: { by: 1, values: [time * TAU] },
			nudge: { by: 2, values: nudge },
			gone: { by: 1, values: [zoom.gone] },
			opened: { by: 1, values: [zoom.opened] },
		});

		if (share < 1) {
			mixIn(gl, share);
		}

		gl.drawArrays(gl.TRIANGLES, 0, 3);
		gl.disable(gl.BLEND);
	};
	/** Has the shape, and the one it comes out of, there to be looked up; blurred ones too where they're needed. */
	const bindPictures = (before: IPicture | null, blurs: boolean) => {
		for (const [unit, picture] of [
			[gl.TEXTURE3, before],
			[gl.TEXTURE2, partsNow().scene],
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
	};
	/** Works out how near each part of the picture is. */
	const drawNear = (
		gradient: TGradient,
		width: number,
		height: number,
		program: IReadyProgram,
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
		takeProgram(gl, program, {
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
		program: IReadyProgram,
		arrived: number,
	) => {
		const { scene, lit, buffer, format, kind } = partsNow();
		const [wide, high] = sizeOf(scene);
		gl.activeTexture(gl.TEXTURE7 + 1);
		gl.bindTexture(gl.TEXTURE_2D, lit.texture);

		if (lit.size !== scene.size) {
			gl.texImage2D(gl.TEXTURE_2D, 0, format, wide, high, 0, gl.RGBA, kind, null);
			lit.size = scene.size;
		}

		gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
		gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, lit.texture, 0);
		gl.viewport(0, 0, wide, high);
		const { lamps, lampPlaces, lampColors } = finishUniformsOf(gradient);
		takeProgram(gl, program, {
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
		program: IReadyProgram,
		near: IReadyProgram | null,
		lamps: IReadyProgram | null,
		before: IPicture | null,
		arrived: number,
	) => {
		bindPictures(before, needsBlur(gradient));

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
		takeProgram(gl, program, {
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

			const { time = 0, arrived = 1, hasLooked = 0, since } = view;
			const shown = drawingsAt(gradient, time);
			const { now } = shown;
			const { scene, leaving, before, format, trails } = partsNow();
			// Without light past white, colors are too coarse to be averaged.
			const canAverage = format === gl.RGBA16F;
			const trail = canAverage ? trailOf(now) : 0;
			const waits = !!view.waits;
			const finish = programOf(finishFor(gradient), waits);
			const near = hasDepth(now) ? programOf("near", waits) : null;
			const lamps = isLit(now) ? programOf("lamps", waits) : null;
			const added = trail > 0 ? programOf("trail", waits) : null;
			const trailed = trail > 0 ? programOf("trailed", waits) : null;

			if (
				!finish ||
				(hasDepth(now) && !near) ||
				(isLit(now) && !lamps) ||
				(trail > 0 && !(added && trailed)) ||
				shown.drawings.some((one) => !programOf(one.gradient.shape, waits))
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

			const looks = canAverage ? (view.looks ?? 1) : 1;
			const span = since === undefined ? 0 : mod(time - since, 1);

			const size = { ...view, width, height };
			/** Draws the shape as it is at a moment, and says how far it's come out of the one before. */
			const drawMoment = (at: number, nudge: TVec, share: number, isFirst: boolean) => {
				const one = at === time ? shown : drawingsAt(gradient, at);
				const steps = withSwells(stepsAt(gradient, at, one.moment), view.swells ?? []);
				const bentSize = drawBent(steps, size, nudge);

				if (!bentSize) {
					return null;
				}

				for (const { into, gradient: each, zoom } of one.drawings) {
					const program = programOf(each.shape, waits);

					if (!program) {
						return null;
					}

					// Only the first look of a picture takes its colors on toward new ones.
					const colorsBy = isFirst || one.moment.to ? size.colorsBy : 0;
					const asked = { ...size, time: at, colorsBy };
					const picture = into === "scene" ? scene : leaving;
					drawShape(picture, each, one.moment, asked, program, bentSize, nudge, share, zoom);
				}

				// A lot at once is taken for a card that hangs.
				gl.flush();

				return one;
			};
			/** The same, added to what a trail is made of. */
			const addMoment = (at: number, nudge: TVec, isFirst: boolean, to: IAdded[]) => {
				const one = drawMoment(at, nudge, 1, isFirst);

				if (!one || !added) {
					return false;
				}

				bindPictures(one.isBetween ? leaving : null, false);

				for (const { part, share, count } of to) {
					const arrivedBy = one.isBetween ? one.come : 1;
					trails.add(part, added, sizeOf(scene), { share, count, arrived: arrivedBy });
				}

				return true;
			};

			for (let i = 0; i < looks; i++) {
				const look = hasLooked + i;
				const share = 1 / (look + 1);

				if (trail === 0) {
					if (!drawMoment(time, nudgeOf(look), share, i === 0)) {
						return false;
					}
				} else if (since !== undefined) {
					const at = mod(since + (span * (i + 1)) / looks, 1);
					const faded = 1 - Math.exp(-span / looks / trail);
					const toLeft: IAdded = { part: "left", share: Math.max(share, faded), count: look };
					const toNow: IAdded = { part: "now", share: 1 / (i + 1), count: i };
					trails.seen = 0;

					// What's left is looked at straight on, and only the picture itself from beside its place too.
					if (
						looks === 1
							? !addMoment(at, [0, 0], true, [toLeft, toNow])
							: !addMoment(at, [0, 0], i === 0, [toLeft]) ||
								!addMoment(time, nudgeOf(i), false, [toNow])
					) {
						return false;
					}
				} else {
					// While a hand is on it, what was done to it needn't be worked out again for each look.
					const isRough = (view.fineness ?? 1) < 1;
					trails.seen = look === 0 ? 0 : trails.seen;
					const { seen } = trails;
					const toNow: IAdded = { part: "now", share: 1 / (seen + 1), count: seen };
					const past = mod(time - lookedBack(look, trail), 1);

					if (seen < (isRough ? 1 : MOST_NOW_LOOKS)) {
						if (!addMoment(time, nudgeOf(isRough ? 0 : seen), i === 0, [toNow])) {
							return false;
						}

						trails.seen++;
					}

					if (!addMoment(past, [0, 0], false, [{ part: "left", share, count: look }])) {
						return false;
					}
				}
			}

			if (trailed && looks > 0) {
				trails.putInto(trailed, scene.texture, finishUniformsOf(now));
			}

			// A trail has both of them in it already.
			const isBetween = shown.isBetween && trail === 0;
			const isLeaving = isBetween || (before !== null && arrived < 1);
			drawFinish(
				now,
				{ ...view, width, height },
				finish,
				near,
				lamps,
				isLeaving ? (isBetween ? leaving : before) : null,
				isLeaving ? (isBetween ? shown.come : arrived) : 1,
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
		isBlending: ramp.isBlending,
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
