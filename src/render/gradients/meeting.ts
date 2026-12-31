import type { TSecondShape } from "#/doc/gradients/gradientSchema";
import { unitsOf } from "#/doc/gradients/gradientUnits";

import { formSizeOf } from "./formSize";
import { FORM_WAY } from "./meetShader";
import type { IReadyProgram } from "./programs";
import { takeProgram } from "./tell";
import { TINT_LENGTH, tintsOf } from "./tints";
import { meetingUniformsOf, type TUniforms } from "./uniforms";

/** The units the two are looked up in, which nothing else of the engine is. */
const OWN_UNIT = 20;
const SECOND_UNIT = 21;
const TINTS_UNIT = 22;
const FORM_UNIT = 23;

/** A shape drawn as light, and how large. */
export interface IPicture {
	texture: WebGLTexture;
	size: string;
}

export const sizeOf = ({ size }: IPicture) =>
	size.split("x").map(Number) as [wide: number, high: number];

/** Makes one picture of two shapes, each of which was drawn into one of its own. */
export const createMeetings = (
	gl: WebGL2RenderingContext,
	textureOf: (filter: number, wrap: number) => WebGLTexture,
	ramp: Float32Array,
	makePicture: () => IPicture,
) => {
	const tints = textureOf(gl.LINEAR, gl.CLAMP_TO_EDGE);
	let known = new Float32Array();
	const setTints = (ramp: Float32Array) => {
		gl.activeTexture(gl.TEXTURE0 + TINTS_UNIT);
		gl.bindTexture(gl.TEXTURE_2D, tints);

		if (known.length === ramp.length && known.every((value, i) => value === ramp[i])) {
			return;
		}

		known = ramp.slice();
		const { TEXTURE_2D, RGBA16F, RGBA, FLOAT } = gl;
		const made = tintsOf(ramp, TINT_LENGTH);
		gl.texImage2D(TEXTURE_2D, 0, RGBA16F, TINT_LENGTH, 1, 0, RGBA, FLOAT, made);
	};
	const pairs = new Map<string, { own: IPicture; second: IPicture }>();
	let form: IPicture | null = null;
	/** Puts a picture where it's looked up, or nothing: none may be there while it's drawn in. */
	const bind = (unit: number, picture: IPicture | null) => {
		gl.activeTexture(gl.TEXTURE0 + unit);
		gl.bindTexture(gl.TEXTURE_2D, picture?.texture ?? null);
	};

	return {
		/** Gives back the room the two take, which is a lot for a large picture. */
		letGo: () => {
			for (const { own, second } of pairs.values()) {
				gl.deleteTexture(own.texture);
				gl.deleteTexture(second.texture);
			}

			pairs.clear();

			if (form) {
				gl.deleteTexture(form.texture);
				form = null;
			}
		},
		/** The two pictures that are to meet in another, by that one's name. */
		pairFor: (into: string) => {
			const pair = pairs.get(into) ?? { own: makePicture(), second: makePicture() };
			pairs.set(into, pair);

			return pair;
		},
		/** Draws what the two of a pair come to into a picture. */
		meet: (
			program: IReadyProgram,
			name: string,
			second: TSecondShape,
			into: IPicture,
			drawInto: (picture: IPicture, size: [wide: number, high: number]) => void,
		) => {
			const pair = pairs.get(name);

			if (!pair) {
				return;
			}

			const [wide, high] = sizeOf(pair.own);
			const unit = unitsOf(wide, high);
			const uniforms = meetingUniformsOf(second);
			const formSize = formSizeOf(uniforms.way.values[0], wide, high, unit);
			// Made before the others are bound, since that binds it in their place.
			form ??= makePicture();
			setTints(ramp);
			bind(OWN_UNIT, pair.own);
			bind(SECOND_UNIT, pair.second);
			// Without smaller ones of it made anew, nothing is seen of it by a filter that asks for them.
			const filter = formSize ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR;
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
			const told = {
				...uniforms,
				tints: { by: "whole", values: [TINTS_UNIT] },
				own: { by: "whole", values: [OWN_UNIT] },
				second: { by: "whole", values: [SECOND_UNIT] },
				form: { by: "whole", values: [FORM_UNIT] },
				whole: { by: 2, values: [wide, high] },
				unit: { by: 1, values: [unit] },
			} satisfies TUniforms;

			if (formSize) {
				gl.generateMipmap(gl.TEXTURE_2D);
				drawInto(form, [formSize.wide, formSize.high]);
				takeProgram(gl, program, {
					...told,
					way: { by: "whole", values: [FORM_WAY] },
					whole: { by: 2, values: [formSize.wide, formSize.high] },
					unit: { by: 1, values: [formSize.unit] },
				});
				gl.drawArrays(gl.TRIANGLES, 0, 3);
			}

			drawInto(into, [wide, high]);
			bind(FORM_UNIT, formSize ? form : null);
			takeProgram(gl, program, told);
			gl.drawArrays(gl.TRIANGLES, 0, 3);

			for (const unit of [OWN_UNIT, SECOND_UNIT, FORM_UNIT]) {
				bind(unit, null);
			}
		},
	};
};
