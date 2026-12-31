import type { formSizeOf } from "./formSize";
import type { createLattice } from "./lattice";
import type { tintsOf } from "./tints";
import type { TUniforms } from "./uniforms";

/** The second shape of one of the gradients a page plays. */
export interface IPlayedSecond {
	/** Which of the shapes' shaders it's drawn by. */
	shape: number;
	seed: number;
	/** How large it is and which way up, against the first. */
	size: number;
	heading: [cosine: number, sine: number];
	/** What's its own of what a shape is told. */
	own: TUniforms;
	/** How the two meet. */
	meets: TUniforms;
}

interface IPageTools {
	gl: WebGL2RenderingContext;
	use: (program: WebGLProgram) => void;
	tell: (program: WebGLProgram, uniforms: TUniforms) => void;
	/** How the light in a picture is held: what it's made of, and what's sent for it. */
	format: number;
	kind: number;
	/** How many places each way the noise is made of. */
	side: number;
}

interface IMeetingParts {
	latticeOf: typeof createLattice;
	tintsOf: typeof tintsOf;
	formSizeOf: typeof formSizeOf;
}

interface IPageMoment {
	/** The second shape of the one in hand and of the next, and how far it is on its way there. */
	from: IPlayedSecond | null;
	to: IPlayedSecond | null;
	by: number;
	turn: number;
	sway: number;
	/** The colors, and what they're known by. */
	ramp: Float32Array;
	rampName: string;
	size: [wide: number, high: number];
}

/**
 * Has two shapes meet in the picture of a page that plays a gradient.
 * It names nothing outside itself: a gradient saved as a web page holds this function as it is.
 */
export const pageMeetings = (
	{ gl, use, tell, format, kind, side }: IPageTools,
	shapes: WebGLProgram[],
	program: WebGLProgram,
	{ latticeOf, tintsOf, formSizeOf }: IMeetingParts,
) => {
	/** The units of the two, the colors by how light they are, the form of the second and its noise. */
	const units = { own: 20, second: 21, tints: 22, form: 23, noise: 24 };
	const { TEXTURE_2D, NEAREST, LINEAR, LINEAR_MIPMAP_LINEAR, MIRRORED_REPEAT } = gl;
	const textures = Object.fromEntries(
		Object.entries(units).map(([name, unit]) => {
			const texture = gl.createTexture();
			const isPicture = ["own", "second", "form"].includes(name);
			const wrap = isPicture ? MIRRORED_REPEAT : name === "noise" ? gl.REPEAT : gl.CLAMP_TO_EDGE;
			const filter = name === "noise" ? NEAREST : LINEAR;
			gl.activeTexture(gl.TEXTURE0 + unit);
			gl.bindTexture(TEXTURE_2D, texture);
			gl.texParameteri(TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
			gl.texParameteri(TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
			gl.texParameteri(TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
			gl.texParameteri(TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);

			return [name, texture];
		}),
	);
	const lattice = latticeOf(side);
	const steps = 64;
	let known = { size: "", ramp: "" };
	let formKnown = "";
	const bindForm = (texture: WebGLTexture | null) => {
		gl.activeTexture(gl.TEXTURE0 + units.form);
		gl.bindTexture(TEXTURE_2D, texture);
	};
	const drawInto = (texture: WebGLTexture) =>
		gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, TEXTURE_2D, texture, 0);

	return {
		/** Where the first of two that meet is drawn. */
		own: textures.own,
		/** Has everything there as it is at a moment. */
		goTo: ({ from, to, by, turn, sway, ramp, rampName, size: [wide, high] }: IPageMoment) => {
			const seed = (from ?? to)?.seed ?? 0;

			if (lattice.update(seed, turn, sway, (to ?? from)?.seed ?? seed, by)) {
				gl.activeTexture(gl.TEXTURE0 + units.noise);
				const { directions } = lattice;
				gl.texImage2D(TEXTURE_2D, 0, gl.RGBA16F, side, side, 0, gl.RGBA, gl.HALF_FLOAT, directions);
			}

			if (known.ramp !== rampName) {
				gl.activeTexture(gl.TEXTURE0 + units.tints);
				const tints = tintsOf(ramp, steps);
				gl.texImage2D(TEXTURE_2D, 0, gl.RGBA16F, steps, 1, 0, gl.RGBA, gl.FLOAT, tints);
			}

			if (known.size !== `${wide}x${high}`) {
				for (const unit of [units.own, units.second]) {
					gl.activeTexture(gl.TEXTURE0 + unit);
					gl.texImage2D(TEXTURE_2D, 0, format, wide, high, 0, gl.RGBA, kind, null);
				}
			}

			known = { size: `${wide}x${high}`, ramp: rampName };
		},
		/** Draws the second of two by what the first was told, and what they come to into a picture. */
		meet: (
			{ shape, size, heading: [cos, sin], own, meets }: IPlayedSecond,
			told: TUniforms,
			sizes: TUniforms,
			into: WebGLTexture,
		) => {
			const [c, s] = told.heading.values;
			const lattices = (unit: number): TUniforms => ({ lattice: { by: "whole", values: [unit] } });
			drawInto(textures.second);
			use(shapes[shape]);
			tell(shapes[shape], {
				...told,
				...sizes,
				...own,
				...lattices(units.noise),
				size: { by: 1, values: [told.size.values[0] * size] },
				heading: { by: 2, values: [c * cos - s * sin, s * cos + c * sin] },
				opened: { by: 1, values: [-2] },
			});
			gl.drawArrays(gl.TRIANGLES, 0, 3);
			// The first shape may be drawn by the same.
			tell(shapes[shape], lattices(1));
			const [wide, high] = sizes.whole.values;
			const form = formSizeOf(meets.way.values[0], wide, high, sizes.unit.values[0]);
			const all: TUniforms = {
				...sizes,
				...meets,
				own: { by: "whole", values: [units.own] },
				second: { by: "whole", values: [units.second] },
				tints: { by: "whole", values: [units.tints] },
				form: { by: "whole", values: [units.form] },
			};
			use(program);
			gl.activeTexture(gl.TEXTURE0 + units.second);
			const filter = form ? LINEAR_MIPMAP_LINEAR : LINEAR;
			gl.texParameteri(TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);

			if (form) {
				gl.generateMipmap(TEXTURE_2D);
				bindForm(textures.form);

				if (formKnown !== `${form.wide}x${form.high}`) {
					gl.texImage2D(TEXTURE_2D, 0, format, form.wide, form.high, 0, gl.RGBA, kind, null);
					formKnown = `${form.wide}x${form.high}`;
				}

				// It can't be looked up while it's drawn in.
				bindForm(null);
				drawInto(textures.form);
				gl.viewport(0, 0, form.wide, form.high);
				tell(program, {
					...all,
					// The one past the ways there are.
					way: { by: "whole", values: [4] },
					whole: { by: 2, values: [form.wide, form.high] },
					unit: { by: 1, values: [form.unit] },
				});
				gl.drawArrays(gl.TRIANGLES, 0, 3);
				gl.viewport(0, 0, wide, high);
				bindForm(textures.form);
			}

			drawInto(into);
			tell(program, all);
			gl.drawArrays(gl.TRIANGLES, 0, 3);
			bindForm(null);
		},
	};
};
