import { MOST_STEPS, STEP_NUMBERS } from "#/doc/gradients/gradientBends";
import { gazeAt, hasDepth, isLit, type TGaze } from "#/doc/gradients/gradientGaze";
import {
	speedsOf,
	staysOf,
	stepsAt,
	swayedAt,
	swaysOf,
	type TMoment,
} from "#/doc/gradients/gradientLoop";
import { type IRibbonsNow, ribbonsAt } from "#/doc/gradients/gradientRibbons";
import type { TGradient } from "#/doc/gradients/gradientSchema";
import { lookedBack, trailOf } from "#/doc/gradients/gradientTrails";
import { unitsOf } from "#/doc/gradients/gradientUnits";
import { mod, TAU, type TVec } from "#/lib/math";
import type { ISize } from "#/lib/size";

import { drawsWithoutCard } from "../drawsWithoutCard";

import { createBendMap } from "./bendMap";
import { createColorRamp } from "./colorRamp";
import { drawingsAt, type IDrawn } from "./drawings";
import { createLayers, type ILayerPrograms } from "./layers";
import { createMeetings, type IPicture, sizeOf } from "./meeting";
import { createNoise } from "./noise";
import { overOf, oversOf } from "./over";
import { createPatternCells } from "./patternCells";
import { createPrograms, finishFor, type IReadyProgram, partsFor, type TPart } from "./programs";
import { mixIn, takeProgram } from "./tell";
import { createTrails } from "./trails";
import { finishUniformsOf, needsBlur, shapeUniformsOf } from "./uniforms";
import { takeWide } from "./wideColor";

export interface IGradientView {
	/** The picture's size in pixels. */
	width: number;
	height: number;
	/** How far round its loop it is, 0 to 1. */
	time?: number;
	/**
	 * How far round everything sways, 0 to 1, for one that goes on for longer than its loop.
	 * The time then only says which of the loop it is at.
	 */
	swayed?: number;
	/**
	 * Which of two that become each other is drawn anew, the other staying as it was the last time.
	 * In turn, a frame between two then costs no more than any other.
	 */
	anew?: "leaving" | "scene";
	/** How large the shape itself is drawn against the picture: less while it moves. */
	fineness?: number;
	/** Whether it moves, and what's slow to work out needn't be as exact. */
	isQuick?: boolean;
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
	/** Whether what it's drawn for shows the stronger colors of a wide screen. */
	isWide?: boolean;
	/** Whether each of its loop is the one before with more done to it: what two have alike then stays. */
	buildsUp?: boolean;
	/** How much of the way from the colors last drawn to these it goes, 0 to 1. */
	colorsBy?: number;
	/** Whether it's only drawn for the card to have drawn it once, and the canvas stays as large as it is. */
	isTrial?: boolean;
}

/** The steps of what was done to a gradient, and those of a song after them. */
const withSwells = (steps: Float32Array<ArrayBuffer>, swells: number[]) =>
	swells.length === 0
		? steps
		: new Float32Array([...steps, ...swells].slice(-MOST_STEPS * STEP_NUMBERS));

/** The most pixels a shape is drawn in at once, whatever the picture's size; more for a file. */
const MOST_SHAPE_PIXELS = 20_000_000;
const MOST_FILE_PIXELS = 48_000_000;
/** After how many pixels what's asked for is sent on: a lot at once is taken for a card that hangs. */
const PIXELS_AT_ONCE = 16_000_000;
/** How many looks at one with trails are taken at how it is now, and not only at what it left behind. */
const MOST_NOW_LOOKS = 12;

/** How far off its place each look is, in pixels: the first not at all, and the rest spread evenly. */
const nudgeOf = (look: number): [x: number, y: number] => [
	((0.5 + look * 0.7549) % 1) - 0.5,
	((0.5 + look * 0.5698) % 1) - 0.5,
];

type TGl = WebGL2RenderingContext;

interface IShapeView extends IGradientView {
	/** How far everything has swayed, as an angle. */
	turn: number;
}

/** What a moment is added to: the picture as it is now, or the light it left. */
interface IAdded {
	part: "now" | "left";
	share: number;
	count: number;
}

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

	const isWithoutCard = drawsWithoutCard(gl);
	let parts: ReturnType<typeof makeParts> | null = null;
	const ramp = createColorRamp(gl);
	/** How many pixels of shapes were drawn since that was last sent on. */
	let unsent = 0;
	/** Whether the picture drawn last has ribbons, and whether those of this one are other ones. */
	let hasLaid = false;
	let ribbonsCome = false;

	const textureOf = (filter: number, wrap: number) => {
		const texture = gl.createTexture();
		gl.bindTexture(gl.TEXTURE_2D, texture);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);

		return texture;
	};
	const makePicture = () => ({ texture: textureOf(gl.LINEAR, gl.MIRRORED_REPEAT), size: "" });
	/** What one gradient is drawn in on its way to the canvas. */
	const makePictures = (format: number, kind: number) => ({
		noise: createNoise(gl, textureOf, isWithoutCard),
		secondNoise: createNoise(gl, textureOf, isWithoutCard),
		scene: makePicture(),
		/** The one a loop is leaving, while it goes from one gradient to the next. */
		leaving: makePicture(),
		meetings: createMeetings(gl, textureOf, ramp.now, makePicture),
		layers: createLayers(gl, textureOf, { format, kind }),
	});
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
			...makePictures(format, kind),
			/** The same once more and tiny, for what's only tried out. */
			tiny: null as ReturnType<typeof makePictures> | null,
			/** What it was drawn with at least once, by trying it out. */
			triedOut: new Set<TPart>(),
			bendMap: createBendMap(gl, textureOf),
			trails: createTrails(gl, textureOf),
			buffer: gl.createFramebuffer(),
			/** What was drawn before this, while one picture becomes another. */
			before: null as IPicture | null,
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
		{ width, height, fineness = 1, isQuick = false, waits }: IGradientView,
		nudge: [x: number, y: number],
	): [wide: number, high: number] | null => {
		if (steps.length === 0) {
			return [0, 0];
		}

		const program = programOf("bend", !!waits);
		const { bendMap, buffer } = partsNow();

		return (
			program &&
			bendMap(
				steps,
				{ width, height, fineness, isQuick, isFile: !!waits, nudge: isQuick ? [0, 0] : nudge },
				buffer,
				program,
			)
		);
	};
	/** Has the colors there, and a shape's noise, as they are at a moment. */
	const goTo = (
		moment: TMoment,
		turn: number,
		sway: number,
		colorsBy: number,
		part: IDrawn["part"] = "whole",
	) => {
		const held = partsNow();
		gl.activeTexture(gl.TEXTURE0);
		gl.bindTexture(gl.TEXTURE_2D, held.ramp);
		ramp.set(moment, colorsBy);

		const { from, to, by: far } = moment;
		const isSecond = part === "second";
		const [a, b] = [from, to].map((one) => (isSecond ? one?.moreShapes[0] : one)?.seed);
		const seed = a ?? b ?? 0;
		(isSecond ? held.secondNoise : held.noise)(seed, b ?? seed, far, turn, sway);
	};
	/** Has what's drawn next go into a picture, of a size. */
	const drawInto = (picture: IPicture, [wide, high]: [wide: number, high: number]) => {
		const { format, kind, buffer } = partsNow();
		gl.activeTexture(gl.TEXTURE2);
		gl.bindTexture(gl.TEXTURE_2D, picture.texture);

		if (picture.size !== `${wide}x${high}`) {
			gl.texImage2D(gl.TEXTURE_2D, 0, format, wide, high, 0, gl.RGBA, kind, null);
			picture.size = `${wide}x${high}`;
		}

		const { FRAMEBUFFER, COLOR_ATTACHMENT0, TEXTURE_2D } = gl;
		gl.bindFramebuffer(FRAMEBUFFER, buffer);
		gl.framebufferTexture2D(FRAMEBUFFER, COLOR_ATTACHMENT0, TEXTURE_2D, picture.texture, 0);
		gl.viewport(0, 0, wide, high);
	};
	/** Draws one shape as light into a picture of its own. */
	const drawShape = (
		into: IPicture,
		{ gradient, zoom, part, melts, fineness: ownFineness }: IDrawn,
		moment: TMoment,
		{ width, height, turn, fineness = 1, isQuick, colorsBy = 1, waits }: IShapeView,
		program: IReadyProgram,
		bentSize: [wide: number, high: number],
		nudge: [x: number, y: number],
		share: number,
	) => {
		const by = Math.min(
			fineness * ownFineness,
			// Two that meet take the room of two.
			Math.sqrt(
				(waits ? MOST_FILE_PIXELS : MOST_SHAPE_PIXELS) /
					(width * height * (part === "whole" ? 1 : 2)),
			),
		);
		const [wide, high] = [width, height].map((side) => Math.max(Math.round(side * by), 1));

		goTo(moment, turn, gradient.sway, colorsBy, part);
		drawInto(into, [wide, high]);
		takeProgram(gl, program, {
			...shapeUniformsOf(gradient),
			...melts,
			ramp: { by: "whole", values: [0] },
			lattice: { by: "whole", values: [1] },
			bent: { by: "whole", values: [5] },
			bentSize: { by: 2, values: bentSize },
			whole: { by: 2, values: [wide, high] },
			unit: { by: 1, values: [unitsOf(wide, high)] },
			turn: { by: 1, values: [turn] },
			// Otherwise the map of what was bent is off its place already.
			nudge: { by: 2, values: bentSize[0] === 0 || isQuick ? nudge : [0, 0] },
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
	const drawFinish = (
		gradient: TGradient,
		{
			width,
			height,
			time = 0,
			gaze = gazeAt(time),
			isWide = false,
			buildsUp = false,
		}: IGradientView,
		program: IReadyProgram,
		{ ribbons, near, lamps, overs }: ILayerPrograms,
		laid: IRibbonsNow,
		steps: Float32Array<ArrayBuffer>,
		before: IPicture | null,
		come: number,
	) => {
		const { layers, buffer, scene } = partsNow();
		const [wide, high] = sizeOf(scene);
		const size = { width: wide, height: high };
		// What has ribbons over it, is lit or has an effect of its own drawn has both of them in it already.
		let arrived = come;
		bindPictures(before, needsBlur(gradient));

		hasLaid = ribbons !== null;

		if (ribbons) {
			layers.layRibbons(ribbons, buffer, laid, steps, { gradient, size, time, arrived });
			arrived = 1;
		}

		if (near) {
			layers.drawNear(near, buffer, { gradient, size: { width, height }, time, arrived });
		}

		if (lamps) {
			layers.lightUp(lamps, buffer, { gradient, size, time, arrived });
			arrived = 1;
		}

		if (overs.length > 0) {
			// While a film shows how it was made, nothing moves but what's done to it.
			const at = buildsUp ? 0 : time;
			layers.layOver(overs, buffer, { gradient, size: { width, height }, time: at, arrived });
			arrived = 1;
		}

		gl.activeTexture(gl.TEXTURE6);
		const cellsSize = partsNow().cells.bind(gradient, { width, height });
		gl.bindFramebuffer(gl.FRAMEBUFFER, null);
		gl.viewport(0, 0, width, height);
		takeProgram(gl, program, {
			...finishUniformsOf(gradient),
			wide: { by: 1, values: [takeWide(gl, isWide && gradient.vividness > 0) ? 1 : 0] },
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
			turn: { by: 1, values: [time * TAU] },
			whole: { by: 2, values: [width, height] },
			unit: { by: 1, values: [unitsOf(width, height)] },
		});
		gl.drawArrays(gl.TRIANGLES, 0, 3);
	};

	const engine = {
		canvas,
		isWithoutCard,
		/** Draws it, and says whether it did: not while its shader is still being made. */
		draw: (gradient: TGradient, view: IGradientView) => {
			if (gl.isContextLost()) {
				return false;
			}

			const { time = 0, arrived = 1, hasLooked = 0, since } = view;
			const shown = drawingsAt(gradient, time);
			const { now } = shown;
			const { scene, leaving, before, format, trails, meetings } = partsNow();
			// Without light past white, colors are too coarse to be averaged.
			const canAverage = format === gl.RGBA16F;
			const trail = canAverage ? trailOf(now) : 0;
			const waits = !!view.waits;
			// Until the one for all of a loop is made, the one for how it is now will do.
			const finish =
				programOf(finishFor(gradient), waits) ??
				programOf(finishFor({ ...now, others: [] }), false);
			const near = hasDepth(now) ? programOf("near", waits) : null;
			const lamps = isLit(now) ? programOf("lamps", waits) : null;
			const overs = oversOf(now).flatMap((over) => {
				const whole = programOf(`over+${over}`, waits);
				const small = overOf(over).small ? programOf(`small+${over}`, waits) : null;

				return whole && (small || !overOf(over).small) ? [{ whole, small }] : [];
			});
			const laid = ribbonsAt(gradient, time, ribbonsCome ? arrived : 1, view.buildsUp);
			const ribbons = laid.ribbons.length > 0 ? programOf("ribbons", waits) : null;
			const added = trail > 0 ? programOf("trail", waits) : null;
			const trailed = trail > 0 ? programOf("trailed", waits) : null;
			const hasMet = shown.meetings.length > 0;
			const meet = hasMet ? programOf("meet", waits) : null;

			if (!partsFor(gradient).includes("meet")) {
				meetings.letGo();
			}

			if (
				!finish ||
				(hasDepth(now) && !near) ||
				(isLit(now) && !lamps) ||
				overs.length < oversOf(now).length ||
				(laid.ribbons.length > 0 && !ribbons) ||
				(trail > 0 && !(added && trailed)) ||
				(hasMet && !meet) ||
				shown.drawings.some((one) => !programOf(one.gradient.shape, waits))
			) {
				return false;
			}

			const [width, height] = [view.width, view.height].map((side) =>
				Math.max(Math.round(side), 1),
			);

			if (!view.isTrial && (canvas.width !== width || canvas.height !== height)) {
				canvas.width = width;
				canvas.height = height;
			}

			// Asked for more than it can hold, a browser quietly hands over a smaller one.
			if (view.waits && gl.drawingBufferWidth * gl.drawingBufferHeight < width * height) {
				return false;
			}

			const looks = canAverage ? (view.looks ?? 1) : 1;
			const sways = swaysOf(gradient);
			const speeds = speedsOf(gradient);
			const stays = staysOf(gradient);
			const turnAt = (at: number) => (view.swayed ?? swayedAt(at, speeds, sways, stays)) * TAU;
			const span = since === undefined ? 0 : mod(time - since, 1);
			const stepsOf = (at: number, moment: TMoment) =>
				withSwells(stepsAt(gradient, at, moment, view.buildsUp), view.swells ?? []);
			const size = { ...view, width, height };
			/** Whether one of two that become each other stays as it was the last time. */
			const rests = (one: typeof shown, into: IDrawn["into"]) =>
				one.isBetween && view.anew !== undefined && view.anew !== into;
			/** Draws the shape as it is at a moment, and says how far it's come out of the one before. */
			const drawMoment = (at: number, nudge: TVec, share: number, isFirst: boolean) => {
				const one = at === time ? shown : drawingsAt(gradient, at);
				const bentSize = drawBent(stepsOf(at, one.moment), size, nudge);

				if (!bentSize) {
					return null;
				}

				for (const drawing of one.drawings) {
					const { into, part, gradient: each } = drawing;

					if (rests(one, into)) {
						continue;
					}

					const program = programOf(each.shape, waits);

					if (!program) {
						return null;
					}

					// Only the first look of a picture takes its colors on toward new ones, and only once.
					const isColored = part !== "second" && (isFirst || one.moment.to);
					const asked = {
						...size,
						turn: turnAt(at),
						colorsBy: isColored ? size.colorsBy : 0,
					};
					const whole = into === "scene" ? scene : leaving;
					const picture = part === "whole" ? whole : meetings.pairFor(into)[part];
					drawShape(picture, drawing, one.moment, asked, program, bentSize, nudge, share);
					const [wide, high] = sizeOf(picture);
					unsent += wide * high;
				}

				if (unsent > PIXELS_AT_ONCE) {
					gl.flush();
					unsent = 0;
				}

				return one;
			};
			/** Has two shapes meet in each picture that has a second one. */
			const drawMeetings = (one: typeof shown) => {
				if (!meet) {
					return;
				}

				for (const { into, second } of one.meetings.filter((each) => !rests(one, each.into))) {
					meetings.meet(meet, into, second, into === "scene" ? scene : leaving, drawInto);
				}

				// What lies over it is made from the noise of its own shape.
				goTo(shown.moment, turnAt(time), now.sway, 1);
			};
			/** The same, added to what a trail is made of. */
			const addMoment = (at: number, nudge: TVec, isFirst: boolean, to: IAdded[]) => {
				const one = drawMoment(at, nudge, 1, isFirst);

				if (!one || !added) {
					return false;
				}

				drawMeetings(one);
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
					const isRough = !!view.isQuick;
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

			if (trail === 0 && looks > 0) {
				drawMeetings(shown);
			}

			if (trailed && looks > 0) {
				trails.putInto(trailed, scene.texture, finishUniformsOf(now));
				// The last look was at an earlier moment.
				goTo(shown.moment, turnAt(time), now.sway, 1);
			}

			// A trail has both of them in it already.
			const isBetween = shown.isBetween && trail === 0;
			const isLeaving = isBetween || (before !== null && arrived < 1);
			drawFinish(
				now,
				{ ...view, width, height, time: view.swayed ?? time },
				finish,
				{ ribbons, near, lamps, overs },
				laid,
				ribbons ? stepsOf(time, shown.moment) : new Float32Array(),
				isLeaving ? (isBetween ? leaving : before) : null,
				isLeaving ? (isBetween ? shown.come : arrived) : 1,
			);

			return true;
		},
		/** Keeps the picture that was drawn last, for the next one to come out of; its ribbons too if they go. */
		holdBefore: (ribbonsGo: boolean) => {
			if (!parts?.scene.size || gl.isContextLost()) {
				return;
			}

			const { scene, before, layers } = parts;
			ribbonsCome = ribbonsGo;

			if (ribbonsGo && hasLaid) {
				parts.before = layers.takeLaid(before);

				return;
			}

			parts.scene = before ?? makePicture();
			parts.before = scene;
		},
		/** Whether the colors last drawn are still on their way to the ones asked for. */
		isBlending: ramp.isBlending,
		/** Has the shaders all of a loop needs made while nothing waits for them, and says whether they're there. */
		prepareFor: (gradient: TGradient) =>
			!gl.isContextLost() &&
			partsFor(gradient)
				.map((part) => programOf(part, false))
				.every(Boolean),
		/** The same for one that plays meanwhile: a single thing each time it's called, one after another. */
		prepareBit: (gradient: TGradient) =>
			!gl.isContextLost() &&
			partsFor(gradient).every((part) => partsNow().programs(part, false, true)),
		/** Whether nothing of a gradient still has to be made or tried out. */
		knows: (gradient: TGradient) =>
			!gl.isContextLost() && partsFor(gradient).every((part) => partsNow().triedOut.has(part)),
		/**
		 * Draws one as small as can be under the picture that's drawn next, and says whether it did.
		 * A card is held up as a shader is first drawn with, and by making room for a whole picture:
		 * this has tiny ones of its own, so all that's there keeps its room.
		 */
		tryOut: (gradient: TGradient, view: IGradientView): boolean => {
			if (gl.isContextLost()) {
				return false;
			}

			const held = partsNow();
			const { noise, secondNoise, scene, leaving, meetings, layers } = held;
			held.tiny ??= makePictures(held.format, held.kind);
			Object.assign(held, held.tiny);
			const isDrawn = engine.draw(gradient, { ...view, isTrial: true });
			Object.assign(held, { noise, secondNoise, scene, leaving, meetings, layers });

			if (isDrawn) {
				for (const part of partsFor(gradient)) {
					held.triedOut.add(part);
				}
			}

			return isDrawn;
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

	return engine;
};

export type TGradientEngine = NonNullable<ReturnType<typeof createGradientEngine>>;
