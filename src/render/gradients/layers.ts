import { carriedAlong } from "#/doc/gradients/gradientCarried";
import { nearSizeOf } from "#/doc/gradients/gradientGaze";
import {
	type IRibbonsNow,
	MOST_PLACES,
	PLACE_ROWS,
	ribbonPlaces,
} from "#/doc/gradients/gradientRibbons";
import type { TGradient } from "#/doc/gradients/gradientSchema";
import { unitsOf } from "#/doc/gradients/gradientUnits";
import { wovenOrder } from "#/doc/gradients/gradientWeave";
import { strokesOf } from "#/doc/gradients/gradientWords";
import { TAU } from "#/lib/math";
import type { ISize } from "#/lib/size";

import { smallSizeOf } from "./over";
import type { IReadyProgram } from "./programs";
import { takeProgram } from "./tell";
import {
	finishUniformsOf,
	needsBlur,
	ribbonUniformsOf,
	shapeUniformsOf,
	type TUniforms,
} from "./uniforms";

/** The units these are looked up in, which nothing else of the engine is. */
const NEAR_UNIT = 7;
const LIT_UNIT = 8;
const PLACES_UNIT = 11;
const LAID_UNIT = 12;
const OVER_UNITS = [13, 14];
const SMALL_UNIT = 15;

/** An effect with a go of its own: what draws it, and the small picture that needs, if any. */
export interface IOverPrograms {
	whole: IReadyProgram;
	small: IReadyProgram | null;
}

export interface ILayerPrograms {
	ribbons: IReadyProgram | null;
	near: IReadyProgram | null;
	lamps: IReadyProgram | null;
	/** Those of the effects with a go of their own, in the order they're drawn. */
	overs: IOverPrograms[];
}

interface ILayerAsked {
	gradient: TGradient;
	/** How large the picture they're over is. */
	size: ISize;
	/** How far round the loop it is. */
	time: number;
	/** How far it has come out of the one in unit 3. */
	arrived: number;
}

/** What comes between the shape and the finish: each is made from the picture in unit 2. */
export const createLayers = (
	gl: WebGL2RenderingContext,
	textureOf: (filter: number, wrap: number) => WebGLTexture,
	{ format, kind }: { format: number; kind: number },
) => {
	const pictureOf = () => ({ texture: textureOf(gl.LINEAR, gl.MIRRORED_REPEAT), size: "" });
	const near = pictureOf();
	const lit = pictureOf();
	let laid = pictureOf();
	/** Each effect is drawn from the one before it, so they take turns with two. */
	const overs = OVER_UNITS.map(pictureOf);
	const small = { texture: textureOf(gl.LINEAR, gl.CLAMP_TO_EDGE), size: "" };
	const places = textureOf(gl.NEAREST, gl.CLAMP_TO_EDGE);
	/** The ribbons whose places the card has, what had been done to the picture then, and how they lie. */
	let known: {
		ribbons: TGradient["ribbons"];
		/** The same before anything was done to it. */
		drawn: ReturnType<typeof ribbonPlaces>;
		steps: Float32Array<ArrayBuffer>;
		count: number;
		lengths: number[];
	} | null = null;

	const drawInto = (
		picture: ReturnType<typeof pictureOf>,
		unit: number,
		{ width, height }: ISize,
		buffer: WebGLFramebuffer,
	) => {
		gl.activeTexture(gl.TEXTURE0 + unit);
		gl.bindTexture(gl.TEXTURE_2D, picture.texture);

		if (picture.size !== `${width}x${height}`) {
			gl.texImage2D(gl.TEXTURE_2D, 0, format, width, height, 0, gl.RGBA, kind, null);
			picture.size = `${width}x${height}`;
		}

		gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
		const { FRAMEBUFFER, COLOR_ATTACHMENT0, TEXTURE_2D } = gl;
		gl.framebufferTexture2D(FRAMEBUFFER, COLOR_ATTACHMENT0, TEXTURE_2D, picture.texture, 0);
		gl.viewport(0, 0, width, height);
	};
	/** Has the rest drawn from this one, in place of the picture it was made from. */
	const goOnFrom = ({ texture }: ReturnType<typeof pictureOf>, blurs: boolean) => {
		gl.activeTexture(gl.TEXTURE2);
		gl.bindTexture(gl.TEXTURE_2D, texture);
		const filter = blurs ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR;
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);

		if (blurs) {
			gl.generateMipmap(gl.TEXTURE_2D);
		}
	};
	const toldOf = ({ size: { width, height }, time, arrived }: ILayerAsked): TUniforms => ({
		scene: { by: "whole", values: [2] },
		before: { by: "whole", values: [3] },
		arrived: { by: 1, values: [arrived] },
		whole: { by: 2, values: [width, height] },
		unit: { by: 1, values: [unitsOf(width, height)] },
		turn: { by: 1, values: [time * TAU] },
	});
	const placed = (ribbons: TGradient["ribbons"], steps: Float32Array<ArrayBuffer>) => {
		gl.activeTexture(gl.TEXTURE0 + PLACES_UNIT);
		gl.bindTexture(gl.TEXTURE_2D, places);

		const isSame =
			known?.ribbons === ribbons &&
			known.steps.length === steps.length &&
			known.steps.every((value, i) => value === steps[i]);

		if (!known || !isSame) {
			const drawn =
				known?.ribbons === ribbons
					? known.drawn
					: ribbonPlaces(strokesOf(ribbons), MOST_PLACES, wovenOrder);
			const { rows, count, lengths } =
				steps.length > 0
					? ribbonPlaces(strokesOf(ribbons), MOST_PLACES, wovenOrder, {
							steps,
							along: carriedAlong,
							laid: drawn.laid,
						})
					: drawn;
			const { TEXTURE_2D, RGBA32F, RGBA, FLOAT } = gl;
			gl.texImage2D(TEXTURE_2D, 0, RGBA32F, MOST_PLACES, PLACE_ROWS, 0, RGBA, FLOAT, rows);
			known = { ribbons, drawn, steps, count, lengths };
		}

		return known;
	};

	return {
		/** Hands over the picture that has the ribbons over it, for another to lay the next ones in. */
		takeLaid: (other: ReturnType<typeof pictureOf> | null) => {
			const taken = laid;
			laid = other ?? pictureOf();

			return taken;
		},
		/** Lays the ribbons over the picture, gone along with all that was done to it. */
		layRibbons: (
			program: IReadyProgram,
			buffer: WebGLFramebuffer,
			{ ribbons, seen, kept }: IRibbonsNow,
			steps: Float32Array<ArrayBuffer>,
			asked: ILayerAsked,
		) => {
			const { gradient, size } = asked;
			const { count, lengths } = placed(ribbons, steps);
			drawInto(laid, LAID_UNIT, size, buffer);
			takeProgram(gl, program, {
				...shapeUniformsOf(gradient),
				...ribbonUniformsOf(ribbons, lengths, seen, kept),
				...toldOf(asked),
				ramp: { by: "whole", values: [0] },
				lattice: { by: "whole", values: [1] },
				places: { by: "whole", values: [PLACES_UNIT] },
			});
			gl.enable(gl.BLEND);
			gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
			gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count + 1);
			gl.disable(gl.BLEND);
			goOnFrom(laid, needsBlur(gradient));
		},
		/** Works out how near each part of the picture is. */
		drawNear: (program: IReadyProgram, buffer: WebGLFramebuffer, asked: ILayerAsked) => {
			const { gradient, size } = asked;
			const [width, height] = nearSizeOf(size.width, size.height);
			drawInto(near, NEAR_UNIT, { width, height }, buffer);
			takeProgram(gl, program, {
				...toldOf({ ...asked, size: { width, height } }),
				depth: finishUniformsOf(gradient).depth,
			});
			gl.drawArrays(gl.TRIANGLES, 0, 3);
		},
		/** Lights the picture with the gradient's lamps. */
		lightUp: (program: IReadyProgram, buffer: WebGLFramebuffer, asked: ILayerAsked) => {
			const { lamps, lampPlaces, lampColors } = finishUniformsOf(asked.gradient);
			drawInto(lit, LIT_UNIT, asked.size, buffer);
			takeProgram(gl, program, { ...toldOf(asked), lamps, lampPlaces, lampColors });
			gl.drawArrays(gl.TRIANGLES, 0, 3);
			goOnFrom(lit, true);
		},
		/** Draws what lies over the picture, each effect from what the last one made of it. */
		layOver: (all: IOverPrograms[], buffer: WebGLFramebuffer, asked: ILayerAsked) => {
			const uniforms = finishUniformsOf(asked.gradient);
			const [width, height] = smallSizeOf(asked.size.width, asked.size.height);

			for (const [i, over] of all.entries()) {
				const into = i % 2;
				const now = { ...asked, arrived: i === 0 ? asked.arrived : 1 };
				const own = { ...uniforms, ramp: { by: "whole" as const, values: [0] } };

				if (over.small) {
					drawInto(small, SMALL_UNIT, { width, height }, buffer);
					takeProgram(gl, over.small, { ...own, ...toldOf({ ...now, size: { width, height } }) });
					gl.drawArrays(gl.TRIANGLES, 0, 3);
				}

				drawInto(overs[into], OVER_UNITS[into], asked.size, buffer);
				takeProgram(gl, over.whole, {
					...own,
					...toldOf(now),
					small: { by: "whole", values: [SMALL_UNIT] },
				});
				gl.drawArrays(gl.TRIANGLES, 0, 3);
				goOnFrom(overs[into], true);
			}
		},
	};
};
