import type { IReadyProgram } from "./programs";
import { mixIn, takeProgram } from "./tell";
import type { TUniforms } from "./uniforms";

/** The units the two are looked up in, which nothing else of the engine is. */
const NOW_UNIT = 9;
const LEFT_UNIT = 10;

type TSize = [wide: number, high: number];

interface IGathered {
	texture: WebGLTexture;
	size: TSize;
}

/** What a gradient with trails is drawn from: itself as it is now, and the light it left. */
export const createTrails = (
	gl: WebGL2RenderingContext,
	textureOf: (filter: number, wrap: number) => WebGLTexture,
) => {
	const gathered: { now: IGathered | null; left: IGathered | null } = { now: null, left: null };
	const buffer = gl.createFramebuffer();
	const drawInto = (texture: WebGLTexture, target: number = gl.FRAMEBUFFER) => {
		gl.bindFramebuffer(target, buffer);
		gl.framebufferTexture2D(target, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
	};
	/** One of this size, with what the last one held stretched over it. */
	const makeRoom = (part: keyof typeof gathered, size: TSize) => {
		const last = gathered[part];

		if (last?.size.join() === size.join()) {
			return last.texture;
		}

		const [wide, high] = size;
		gl.activeTexture(gl.TEXTURE0 + LEFT_UNIT);
		const texture = textureOf(gl.NEAREST, gl.CLAMP_TO_EDGE);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, wide, high, 0, gl.RGBA, gl.HALF_FLOAT, null);
		gl.bindTexture(gl.TEXTURE_2D, null);

		if (last) {
			const target = gl.createFramebuffer();
			gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, target);
			const { DRAW_FRAMEBUFFER, COLOR_ATTACHMENT0, TEXTURE_2D } = gl;
			gl.framebufferTexture2D(DRAW_FRAMEBUFFER, COLOR_ATTACHMENT0, TEXTURE_2D, texture, 0);
			drawInto(last.texture, gl.READ_FRAMEBUFFER);
			gl.blitFramebuffer(0, 0, ...last.size, 0, 0, wide, high, gl.COLOR_BUFFER_BIT, gl.LINEAR);
			gl.deleteFramebuffer(target);
			gl.deleteTexture(last.texture);
		}

		gathered[part] = { texture, size };

		return texture;
	};

	return {
		/** How many looks were taken at the picture as it is now, since it came to rest. */
		seen: 0,
		/** Adds the shape in unit 2, or that on its way out of the one in unit 3, to one of the two. */
		add: (
			part: keyof typeof gathered,
			program: IReadyProgram,
			size: TSize,
			{ share, count, arrived }: { share: number; count: number; arrived: number },
		) => {
			drawInto(makeRoom(part, size));
			gl.viewport(0, 0, ...size);
			takeProgram(gl, program, {
				scene: { by: "whole", values: [2] },
				before: { by: "whole", values: [3] },
				arrived: { by: 1, values: [arrived] },
				whole: { by: 2, values: size },
				isLight: { by: 1, values: [part === "left" ? 1 : 0] },
				share: { by: 1, values: [share] },
				count: { by: 1, values: [count % 64] },
			});

			if (share < 1) {
				mixIn(gl, share);
			}

			// How light it is stays as its first look had it, which is straight on.
			gl.colorMask(true, true, true, part === "left" || count === 0);
			gl.drawArrays(gl.TRIANGLES, 0, 3);
			gl.colorMask(true, true, true, true);
			gl.disable(gl.BLEND);
		},
		/** Puts the two together into a picture, as if that were the shape. */
		putInto: (program: IReadyProgram, picture: WebGLTexture, { trails }: TUniforms) => {
			const { now, left } = gathered;

			if (!now || !left) {
				return;
			}

			gl.activeTexture(gl.TEXTURE0 + NOW_UNIT);
			gl.bindTexture(gl.TEXTURE_2D, now.texture);
			gl.activeTexture(gl.TEXTURE0 + LEFT_UNIT);
			gl.bindTexture(gl.TEXTURE_2D, left.texture);
			drawInto(picture);
			gl.viewport(0, 0, ...now.size);
			takeProgram(gl, program, {
				trails,
				now: { by: "whole", values: [NOW_UNIT] },
				left: { by: "whole", values: [LEFT_UNIT] },
			});
			gl.drawArrays(gl.TRIANGLES, 0, 3);

			// Neither may be there to be looked up while it's added to.
			for (const unit of [NOW_UNIT, LEFT_UNIT]) {
				gl.activeTexture(gl.TEXTURE0 + unit);
				gl.bindTexture(gl.TEXTURE_2D, null);
			}
		},
	};
};
