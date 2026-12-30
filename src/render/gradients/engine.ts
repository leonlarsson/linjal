import {
	GRADIENT_EFFECTS,
	MOST_BENDS,
	MOST_COLORS,
	type TGradient,
	type TGradientShape,
} from "#/doc/gradients/gradientSchema";
import { RAMP_LENGTH, rampOf } from "#/doc/gradients/gradientRamp";
import { unitsOf } from "#/doc/gradients/gradientUnits";
import { degToRad, TAU } from "#/lib/math";

import { FINISH } from "./finishShader";
import { createLattice, LATTICE_SIDE } from "./lattice";
import { shaderOf } from "./shapes";
import { COVER } from "./shapes/common";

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
	/** Waits for the shader rather than drawing nothing. */
	waits?: boolean;
	/** How far it has gone from the picture `holdBefore()` kept to this one, 0 to 1. */
	arrived?: number;
	/** How much of the way from the colors last drawn to these it goes, 0 to 1. */
	colorsBy?: number;
}

/** The most pixels a shape is drawn in at once, whatever the picture's size. */
const MOST_SHAPE_PIXELS = 20_000_000;

type TGl = WebGL2RenderingContext;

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
	made.shaders.forEach((shader) => gl.deleteShader(shader));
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

	const lattice = createLattice();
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
			programs: new Map<TGradientShape | "finish", IProgram>(),
			ramp: textureOf(gl.LINEAR, gl.CLAMP_TO_EDGE),
			lattice: textureOf(gl.NEAREST, gl.REPEAT),
			scene: textureOf(gl.LINEAR, gl.MIRRORED_REPEAT),
			buffer: gl.createFramebuffer(),
			sceneSize: "",
			/** What was drawn before this, while one picture becomes another. */
			before: null as { texture: WebGLTexture; size: string } | null,
			hasLattice: false,
		};
	};
	const partsNow = () => {
		parts ??= makeParts();

		return parts;
	};
	const programOf = (name: TGradientShape | "finish", waits: boolean) => {
		const { programs, parallel } = partsNow();
		let made = programs.get(name);

		if (!made) {
			made = startProgram(gl, name === "finish" ? FINISH : shaderOf(name));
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

	const drawShape = (
		gradient: TGradient,
		{ width, height, time = 0, fineness = 1, colorsBy = 1 }: IGradientView,
		{ program, places }: { program: WebGLProgram; places: Map<string, WebGLUniformLocation> },
	) => {
		const held = partsNow();
		const by = Math.min(fineness, Math.sqrt(MOST_SHAPE_PIXELS / (width * height)));
		const [wide, high] = [width, height].map((side) => Math.max(Math.round(side * by), 1));
		const colors = gradient.colors.map(({ color, at }) => `${color}${at}`).join() + gradient.blend;

		gl.activeTexture(gl.TEXTURE0);
		gl.bindTexture(gl.TEXTURE_2D, held.ramp);

		if (colors !== rampMade) {
			const ramp = rampOf(gradient);
			const by = rampMade === "" ? 1 : colorsBy;
			let farthest = 0;

			for (let i = 0; i < ramp.length; i++) {
				const step = (ramp[i] - rampNow[i]) * by;
				rampNow[i] += step;
				farthest = Math.max(farthest, Math.abs(ramp[i] - rampNow[i]));
			}

			gl.texImage2D(
				gl.TEXTURE_2D,
				0,
				gl.RGBA16F,
				RAMP_LENGTH,
				1,
				0,
				gl.RGBA,
				gl.FLOAT,
				rampNow,
			);
			rampMade = farthest < 0.002 ? colors : "on its way";
		}

		gl.activeTexture(gl.TEXTURE1);
		gl.bindTexture(gl.TEXTURE_2D, held.lattice);

		if (lattice.update(gradient.seed, time * TAU, gradient.sway) || !held.hasLattice) {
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
		gl.bindTexture(gl.TEXTURE_2D, held.scene);

		if (held.sceneSize !== `${wide}x${high}`) {
			gl.texImage2D(gl.TEXTURE_2D, 0, held.format, wide, high, 0, gl.RGBA, held.kind, null);
			held.sceneSize = `${wide}x${high}`;
		}

		gl.bindFramebuffer(gl.FRAMEBUFFER, held.buffer);
		gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, held.scene, 0);
		gl.viewport(0, 0, wide, high);
		gl.useProgram(program);

		const put = (name: string, ...values: number[]) => {
			const place = places.get(name);

			if (place) {
				[gl.uniform1f, gl.uniform2f, gl.uniform3f, gl.uniform4f][values.length - 1].apply(gl, [
					place,
					...values,
				] as never);
			}
		};
		gl.uniform1i(places.get("ramp") ?? null, 0);
		gl.uniform1i(places.get("lattice") ?? null, 1);
		put("whole", wide, high);
		put("unit", unitsOf(wide, high));
		put("shift", gradient.shiftX, gradient.shiftY);
		put("size", gradient.size);
		const heading = degToRad(gradient.turn);
		put("heading", Math.cos(heading), Math.sin(heading));
		put("seed", gradient.seed);
		put("turn", time * TAU);
		put("sway", gradient.sway);
		put("softness", gradient.softness);
		put("folds", gradient.folds);
		put("detail", gradient.detail);
		put("light", gradient.light);
		put("film", gradient.film);
		const bends = gradient.bends.slice(0, MOST_BENDS);
		gl.uniform1i(places.get("bendCount") ?? null, bends.length);

		if (bends.length > 0) {
			gl.uniform4fv(
				places.get("bendPlaces") ?? null,
				bends.flatMap(({ x, y, toX, toY }) => [x, y, toX, toY]),
			);
			gl.uniform3fv(
				places.get("bendWays") ?? null,
				bends.flatMap(({ reach, turn, growth }) => [reach, degToRad(turn), Math.log(growth)]),
			);
		}

		if (places.has("stops")) {
			const stops = gradient.colors.slice(0, MOST_COLORS).map(({ at }) => at);
			gl.uniform1fv(places.get("stops") ?? null, stops);
			gl.uniform1i(places.get("stopCount") ?? null, stops.length);
		}

		gl.drawArrays(gl.TRIANGLES, 0, 3);
	};
	const drawFinish = (
		gradient: TGradient,
		{ width, height, arrived = 1 }: IGradientView,
		{ program, places }: { program: WebGLProgram; places: Map<string, WebGLUniformLocation> },
	) => {
		const { before } = partsNow();
		const effects = new Map(gradient.effects.map((effect) => [effect.kind, effect]));
		const isGlowing = (effects.get("halo")?.amount ?? 0) > 0;
		gl.activeTexture(gl.TEXTURE2);
		gl.texParameteri(
			gl.TEXTURE_2D,
			gl.TEXTURE_MIN_FILTER,
			isGlowing ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR,
		);

		if (isGlowing) {
			gl.generateMipmap(gl.TEXTURE_2D);
		}

		gl.bindFramebuffer(gl.FRAMEBUFFER, null);
		gl.viewport(0, 0, width, height);
		gl.useProgram(program);
		gl.uniform1i(places.get("scene") ?? null, 2);
		gl.uniform1i(places.get("ramp") ?? null, 0);
		gl.activeTexture(gl.TEXTURE3);
		gl.bindTexture(gl.TEXTURE_2D, before && arrived < 1 ? before.texture : null);
		gl.uniform1i(places.get("before") ?? null, 3);
		gl.uniform1f(places.get("arrived") ?? null, before ? arrived : 1);
		gl.uniform2f(places.get("whole") ?? null, width, height);
		gl.uniform1f(places.get("unit") ?? null, unitsOf(width, height));

		for (const kind of GRADIENT_EFFECTS) {
			const effect = effects.get(kind);
			const angle = degToRad(effect?.angle ?? 0);
			gl.uniform4f(
				places.get(kind) ?? null,
				effect?.amount ?? 0,
				effect?.size ?? 0,
				Math.cos(angle),
				Math.sin(angle),
			);
		}

		for (const name of ["grain", "exposure", "contrast", "saturation"] as const) {
			gl.uniform1f(places.get(name) ?? null, gradient[name]);
		}

		const hue = degToRad(gradient.hue);
		gl.uniform2f(places.get("hue") ?? null, Math.cos(hue), Math.sin(hue));
		gl.drawArrays(gl.TRIANGLES, 0, 3);
	};

	return {
		canvas,
		/** Draws it, and says whether it did: not while its shader is still being made. */
		draw: (gradient: TGradient, view: IGradientView) => {
			if (gl.isContextLost()) {
				return false;
			}

			const shape = programOf(gradient.shape, !!view.waits);
			const finish = programOf("finish", !!view.waits);

			if (!shape || !finish) {
				return false;
			}

			const [width, height] = [view.width, view.height].map((side) =>
				Math.max(Math.round(side), 1),
			);

			if (canvas.width !== width || canvas.height !== height) {
				canvas.width = width;
				canvas.height = height;
			}

			drawShape(gradient, { ...view, width, height }, shape);
			drawFinish(gradient, { ...view, width, height }, finish);

			return true;
		},
		/** Keeps the picture that was drawn last, for the next one to come out of. */
		holdBefore: () => {
			if (!parts?.sceneSize || gl.isContextLost()) {
				return;
			}

			const { scene, sceneSize, before } = parts;
			parts.scene = before?.texture ?? textureOf(gl.LINEAR, gl.MIRRORED_REPEAT);
			parts.sceneSize = before?.size ?? "";
			parts.before = { texture: scene, size: sceneSize };
		},
		/** Whether the colors last drawn are still on their way to the ones asked for. */
		isBlending: () => rampMade === "on its way",
		/** Has a shape's shader made while nothing waits for it. */
		prepare: (shape: TGradientShape) => {
			if (!gl.isContextLost()) {
				programOf(shape, false);
			}
		},
		isLost: () => gl.isContextLost(),
		/** Gives back what the card holds for it. */
		close: () => {
			canvas.removeEventListener("webglcontextlost", onLost);
			gl.getExtension("WEBGL_lose_context")?.loseContext();
			parts = null;
		},
	};
};

export type TGradientEngine = NonNullable<ReturnType<typeof createGradientEngine>>;
