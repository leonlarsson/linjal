import type { createLattice } from "./lattice";
import type { TUniforms } from "./uniforms";

export interface IPlayedGradient {
	cover: string;
	/** What bends it, and all that was done to it, by `bendSteps()`; no steps where nothing was. */
	bend: string;
	steps: number[];
	shape: string;
	finish: string;
	ramp: number[];
	side: number;
	seed: number;
	sway: number;
	loopSeconds: number;
	shapeUniforms: TUniforms;
	finishUniforms: TUniforms;
	glows: boolean;
}

/**
 * Plays a gradient over the whole of a canvas, on a page with nothing of the app on it.
 * It names nothing outside itself: a gradient saved as a web page holds this function as it is.
 */
export const playPage = (
	canvas: HTMLCanvasElement,
	played: IPlayedGradient,
	latticeOf: typeof createLattice,
) => {
	const gl = canvas.getContext("webgl2", { alpha: false, antialias: false });

	if (!gl) {
		return;
	}

	// Said once under a name that isn't a hook's, which `useProgram` looks like to the linter.
	const use = (program: WebGLProgram) => gl["useProgram"](program);
	const canLight = gl.getExtension("EXT_color_buffer_float") !== null;
	const lattice = latticeOf(played.side);
	const programs = [played.shape, played.finish, played.bend].map((source) => {
		const program = gl.createProgram();

		for (const [kind, text] of [
			[gl.VERTEX_SHADER, played.cover],
			[gl.FRAGMENT_SHADER, source],
		] as const) {
			const shader = gl.createShader(kind);

			if (shader) {
				gl.shaderSource(shader, text);
				gl.compileShader(shader);
				gl.attachShader(program, shader);
			}
		}

		gl.linkProgram(program);

		return program;
	});
	const textures = [0, 1, 2, 3, 4].map((unit) => {
		const texture = gl.createTexture();
		const filter = unit === 0 || unit === 2 ? gl.LINEAR : gl.NEAREST;
		const wrap = unit === 1 ? gl.REPEAT : unit === 2 ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE;
		gl.activeTexture(gl.TEXTURE0 + unit);
		gl.bindTexture(gl.TEXTURE_2D, texture);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
		gl.texParameteri(
			gl.TEXTURE_2D,
			gl.TEXTURE_MIN_FILTER,
			unit === 2 && played.glows ? gl.LINEAR_MIPMAP_LINEAR : filter,
		);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);

		return texture;
	});
	const tell = (program: WebGLProgram, uniforms: TUniforms) => {
		for (const [name, { by, values }] of Object.entries(uniforms)) {
			const place = gl.getUniformLocation(program, name);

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
	const [shape, finish, bend] = programs;
	const ramp = new Float32Array(played.ramp);
	gl.activeTexture(gl.TEXTURE0);
	gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, ramp.length / 4, 1, 0, gl.RGBA, gl.FLOAT, ramp);
	use(shape);
	tell(shape, {
		...played.shapeUniforms,
		ramp: { by: "whole", values: [0] },
		lattice: { by: "whole", values: [1] },
		bent: { by: "whole", values: [4] },
	});
	use(finish);
	tell(finish, {
		...played.finishUniforms,
		ramp: { by: "whole", values: [0] },
		scene: { by: "whole", values: [2] },
		before: { by: "whole", values: [2] },
		arrived: { by: 1, values: [1] },
	});
	const buffer = gl.createFramebuffer();
	const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
	let size = "";
	const sizeOf = (w: number, h: number): TUniforms => ({
		whole: { by: 2, values: [w, h] },
		unit: { by: 1, values: [Math.sqrt(w * h) / 2.6] },
	});
	/** Where all of the picture was before it was bent, which only another size of page changes. */
	const drawBent = (width: number, height: number) => {
		const [wide, high] = [width, height].map((side) => Math.max(Math.round(side / 2), 2));
		const count = played.steps.length / 8;
		const steps = new Float32Array(played.steps);
		gl.activeTexture(gl.TEXTURE3);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 2, count, 0, gl.RGBA, gl.FLOAT, steps);
		gl.activeTexture(gl.TEXTURE4);
		const { RG32UI, RG_INTEGER, UNSIGNED_INT } = gl;
		gl.texImage2D(gl.TEXTURE_2D, 0, RG32UI, wide, high, 0, RG_INTEGER, UNSIGNED_INT, null);
		gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
		gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, textures[4], 0);
		gl.viewport(0, 0, wide, high);
		use(bend);
		tell(bend, {
			...sizeOf(wide, high),
			steps: { by: "whole", values: [3] },
			stepCount: { by: "whole", values: [count] },
		});
		gl.drawArrays(gl.TRIANGLES, 0, 3);
		use(shape);
		tell(shape, { bentSize: { by: 2, values: [wide, high] } });
	};
	const draw = (now: number) => {
		const sharp = Math.min(window.devicePixelRatio, 1.5);
		const width = Math.max(Math.round(canvas.clientWidth * sharp), 1);
		const height = Math.max(Math.round(canvas.clientHeight * sharp), 1);
		const [wide, high] = [width, height].map((side) => Math.max(Math.round(side * 0.7), 1));

		if (size !== `${width}x${height}`) {
			size = `${width}x${height}`;
			canvas.width = width;
			canvas.height = height;
			gl.activeTexture(gl.TEXTURE2);
			gl.texImage2D(
				gl.TEXTURE_2D,
				0,
				canLight ? gl.RGBA16F : gl.RGBA8,
				wide,
				high,
				0,
				gl.RGBA,
				canLight ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE,
				null,
			);

			if (played.steps.length > 0) {
				drawBent(width, height);
			}
		}

		const time = calm.matches ? 0 : (now / 1000 / played.loopSeconds) % 1;
		const turn = time * Math.PI * 2;

		if (lattice.update(played.seed, turn, played.sway)) {
			gl.activeTexture(gl.TEXTURE1);
			const { directions } = lattice;
			const { side } = played;
			gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, side, side, 0, gl.RG, gl.FLOAT, directions);
		}

		gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
		gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, textures[2], 0);
		gl.viewport(0, 0, wide, high);
		use(shape);
		tell(shape, { ...sizeOf(wide, high), turn: { by: 1, values: [turn] } });
		gl.drawArrays(gl.TRIANGLES, 0, 3);

		if (played.glows) {
			gl.activeTexture(gl.TEXTURE2);
			gl.generateMipmap(gl.TEXTURE_2D);
		}

		gl.bindFramebuffer(gl.FRAMEBUFFER, null);
		gl.viewport(0, 0, width, height);
		use(finish);
		tell(finish, sizeOf(width, height));
		gl.drawArrays(gl.TRIANGLES, 0, 3);
		requestAnimationFrame(draw);
	};
	requestAnimationFrame(draw);
};
