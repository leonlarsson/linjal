import { STEP_NUMBERS } from "#/doc/gradients/gradientBends";
import { unitsOf } from "#/doc/gradients/gradientUnits";

import type { IReadyProgram } from "./programs";
import { takeProgram } from "./tell";

/** The most places the bends are worked out for: between those it's as good as straight. */
const MOST_BENT = 1_600_000;
const MOST_STILL_BENT = 4_000_000;
const MOST_FILE_BENT = 12_000_000;

interface IBendMapAsked {
	width: number;
	height: number;
	/** How large the shape is drawn against the picture. */
	fineness: number;
	/** Whether it moves, so it may be worked out anew for every frame. */
	isQuick: boolean;
	isFile: boolean;
	/** How far off its place it's looked at, in pixels. */
	nudge: [x: number, y: number];
}

/** Where each place of the picture was before hands bent it, kept on the card until that changes. */
export const createBendMap = (
	gl: WebGL2RenderingContext,
	textureOf: (filter: number, wrap: number) => WebGLTexture,
) => {
	const steps = textureOf(gl.NEAREST, gl.CLAMP_TO_EDGE);
	const map = textureOf(gl.NEAREST, gl.CLAMP_TO_EDGE);
	/** What it was last worked out for. */
	let known = { steps: new Float32Array(), wide: 0, high: 0, asked: "" };

	/** Works it out in the texture unit 5, wherever it isn't known; hands back its size. */
	return (
		now: Float32Array<ArrayBuffer>,
		{ width, height, fineness, isQuick, isFile, nudge }: IBendMapAsked,
		buffer: WebGLFramebuffer,
		program: IReadyProgram,
	): [wide: number, high: number] => {
		const most = isFile ? MOST_FILE_BENT : isQuick ? MOST_BENT * fineness : MOST_STILL_BENT;
		const by = Math.min(fineness, Math.sqrt(most / (width * height)));
		const [wide, high] = [width, height].map((side) => Math.max(Math.round(side * by), 2));
		const asked = [wide, high, width / height, ...nudge].join();
		gl.activeTexture(gl.TEXTURE5);
		gl.bindTexture(gl.TEXTURE_2D, map);

		if (
			known.asked === asked &&
			known.steps.length === now.length &&
			now.every((value, i) => value === known.steps[i])
		) {
			return [wide, high];
		}

		if (known.wide !== wide || known.high !== high) {
			const { RG32UI, RG_INTEGER, UNSIGNED_INT } = gl;
			gl.texImage2D(gl.TEXTURE_2D, 0, RG32UI, wide, high, 0, RG_INTEGER, UNSIGNED_INT, null);
		}

		known = { steps: now, wide, high, asked };
		const count = now.length / STEP_NUMBERS;
		gl.activeTexture(gl.TEXTURE4);
		gl.bindTexture(gl.TEXTURE_2D, steps);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 2, count, 0, gl.RGBA, gl.FLOAT, now);
		gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
		gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, map, 0);
		gl.viewport(0, 0, wide, high);
		takeProgram(gl, program, {
			steps: { by: "whole", values: [4] },
			stepCount: { by: "whole", values: [count] },
			whole: { by: 2, values: [wide, high] },
			unit: { by: 1, values: [unitsOf(wide, high)] },
			nudge: { by: 2, values: nudge },
		});
		gl.drawArrays(gl.TRIANGLES, 0, 3);

		return [wide, high];
	};
};
