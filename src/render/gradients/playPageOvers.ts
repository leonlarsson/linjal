import type { smallSizeOf } from "./over";
import type { TUniforms } from "./uniforms";

/** An effect with a go of its own, as a page has it. */
export interface IPlayedOver {
	kind: string;
	whole: string;
	/** What draws the small picture it needs first, if any. */
	small: string | null;
}

interface IPageTools {
	gl: WebGL2RenderingContext;
	use: (program: WebGLProgram) => void;
	tell: (program: WebGLProgram, uniforms: TUniforms) => void;
	programOf: (source: string) => WebGLProgram;
	/** How the light in a picture is held: what it's made of, and what's sent for it. */
	format: number;
	kind: number;
}

/**
 * Lays the effects that have a go of their own over the picture of a page that plays a gradient.
 * It names nothing outside itself: a gradient saved as a web page holds this function as it is.
 */
export const pageOvers = (
	{ gl, use, tell, programOf, format, kind }: IPageTools,
	played: IPlayedOver[],
	sizeOfSmall: typeof smallSizeOf,
) => {
	const all = played.map((over) => ({
		kind: over.kind,
		whole: programOf(over.whole),
		small: over.small === null ? null : programOf(over.small),
	}));
	const { TEXTURE_2D, LINEAR, LINEAR_MIPMAP_LINEAR, MIRRORED_REPEAT, CLAMP_TO_EDGE } = gl;
	/** The two they take turns with, and the small one: past the units that patterns may be in. */
	const pictures = [16, 17, 18].map((unit) => {
		const texture = gl.createTexture();
		const isSmall = unit === 18;
		gl.activeTexture(gl.TEXTURE0 + unit);
		gl.bindTexture(TEXTURE_2D, texture);
		gl.texParameteri(TEXTURE_2D, gl.TEXTURE_MIN_FILTER, isSmall ? LINEAR : LINEAR_MIPMAP_LINEAR);
		gl.texParameteri(TEXTURE_2D, gl.TEXTURE_WRAP_S, isSmall ? CLAMP_TO_EDGE : MIRRORED_REPEAT);
		gl.texParameteri(TEXTURE_2D, gl.TEXTURE_WRAP_T, isSmall ? CLAMP_TO_EDGE : MIRRORED_REPEAT);

		return { texture, unit, size: "" };
	});

	/** Draws them, and tells which unit the picture is in then. */
	const lay = (
		scene: number,
		told: TUniforms,
		[wide, high]: [number, number],
		sizeOf: (wide: number, high: number) => TUniforms,
	) => {
		let from = scene;
		const drawInto = (
			picture: (typeof pictures)[number],
			program: WebGLProgram,
			[w, h]: [number, number],
		) => {
			if (picture.size !== `${w}x${h}`) {
				picture.size = `${w}x${h}`;
				gl.activeTexture(gl.TEXTURE0 + picture.unit);
				gl.texImage2D(TEXTURE_2D, 0, format, w, h, 0, gl.RGBA, kind, null);
			}

			const { FRAMEBUFFER, COLOR_ATTACHMENT0 } = gl;
			gl.framebufferTexture2D(FRAMEBUFFER, COLOR_ATTACHMENT0, TEXTURE_2D, picture.texture, 0);
			gl.viewport(0, 0, w, h);
			use(program);
			tell(program, {
				...told,
				...sizeOf(w, h),
				ramp: { by: "whole", values: [0] },
				scene: { by: "whole", values: [from] },
				before: { by: "whole", values: [5] },
				small: { by: "whole", values: [18] },
				// The first of them has both in it already.
				...(from === scene ? {} : { arrived: { by: 1, values: [1] } }),
			});
			gl.drawArrays(gl.TRIANGLES, 0, 3);
		};

		// One that only the next of the loop has takes no time till then.
		for (const over of all.filter((one) => told[one.kind].values[0] > 0)) {
			const into = pictures[from === 16 ? 1 : 0];

			if (over.small) {
				drawInto(pictures[2], over.small, sizeOfSmall(wide, high));
			}

			drawInto(into, over.whole, [wide, high]);
			gl.activeTexture(gl.TEXTURE0 + into.unit);
			gl.generateMipmap(TEXTURE_2D);
			from = into.unit;
		}

		return from;
	};

	return { lay };
};
