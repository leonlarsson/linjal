import type { ribbonPlaces, ribbonsDrawn } from "#/doc/gradients/gradientRibbons";
import type { TGradientRibbon } from "#/doc/gradients/gradientSchema";
import type { wovenOrder } from "#/doc/gradients/gradientWeave";

import type { TUniforms } from "./uniforms";

/** The ribbons over one of the gradients a page plays. */
export interface IPlayedRibbons {
	ways: Pick<TGradientRibbon, "path" | "isClosed" | "width">[];
	looks: TUniforms;
	/** Whether the next one of the loop has the very same. */
	areSameNext: boolean;
}

interface IPageTools {
	gl: WebGL2RenderingContext;
	use: (program: WebGLProgram) => void;
	tell: (program: WebGLProgram, uniforms: TUniforms) => void;
	blurs: boolean;
	/** How the light in a picture is held: what it's made of, and what's sent for it. */
	format: number;
	kind: number;
	rewind: number;
}

/** What it works its places out with, as a page has them. */
interface IRibbonParts {
	placesOf: typeof ribbonPlaces;
	orderOf: typeof wovenOrder;
	drawnOf: typeof ribbonsDrawn;
}

interface IPageMoment {
	all: { ribbons: IPlayedRibbons | null }[];
	/** Which of them it is, and how far that has become the next. */
	shown: { which: number; by: number };
	time: number;
}

interface IPagePictures {
	/** The picture under them, which is in unit 2, and what's in unit 3 besides. */
	scene: WebGLTexture;
	steps: WebGLTexture;
	size: [wide: number, high: number];
}

/**
 * Lays ribbons over the picture of a page that plays a gradient, and has the rest drawn from that.
 * It names nothing outside itself: a gradient saved as a web page holds this function as it is.
 */
export const pageRibbons = (
	{ gl, use, tell, blurs, format, kind, rewind }: IPageTools,
	program: WebGLProgram,
	{ placesOf, orderOf, drawnOf }: IRibbonParts,
) => {
	const most = 512;
	const laidOut = new Map<IPlayedRibbons, ReturnType<typeof placesOf>>();
	const [places, laid] = [gl.createTexture(), gl.createTexture()];
	let laidSize = "";
	let placesFor: IPlayedRibbons | null = null;
	const { TEXTURE_2D, NEAREST, LINEAR, LINEAR_MIPMAP_LINEAR, MIRRORED_REPEAT } = gl;
	const bindAs = (unit: number, texture: WebGLTexture) => {
		gl.activeTexture(gl.TEXTURE0 + unit);
		gl.bindTexture(TEXTURE_2D, texture);
	};
	const wrapped = (how: number, shrunk: number, grown: number) => {
		gl.texParameteri(TEXTURE_2D, gl.TEXTURE_WRAP_S, how);
		gl.texParameteri(TEXTURE_2D, gl.TEXTURE_WRAP_T, how);
		gl.texParameteri(TEXTURE_2D, gl.TEXTURE_MIN_FILTER, shrunk);
		gl.texParameteri(TEXTURE_2D, gl.TEXTURE_MAG_FILTER, grown);
	};

	return {
		/** Has the picture under them in its place again. */
		clear: (scene: WebGLTexture) => bindAs(2, scene),
		/** Says whether there are any just then. */
		lay: (
			{ all, shown: { which, by }, time }: IPageMoment,
			{ scene, steps, size: [wide, high] }: IPagePictures,
			told: TUniforms,
		) => {
			const { ribbons } = all[by >= 0.5 ? (which + 1) % all.length : which];
			const areSame = all[which].ribbons?.areSameNext ?? false;
			const seen = drawnOf(time, by, all.length > 1 ? 0 : rewind, areSame);

			if (!ribbons || seen <= 0) {
				return false;
			}

			const ways = laidOut.get(ribbons) ?? placesOf(ribbons.ways, most, orderOf);
			laidOut.set(ribbons, ways);
			bindAs(3, places);

			if (placesFor !== ribbons) {
				placesFor = ribbons;
				wrapped(gl.CLAMP_TO_EDGE, NEAREST, NEAREST);
				gl.texImage2D(TEXTURE_2D, 0, gl.RGBA32F, most, 3, 0, gl.RGBA, gl.FLOAT, ways.rows);
			}

			if (laidSize !== `${wide}x${high}`) {
				laidSize = `${wide}x${high}`;
				bindAs(2, laid);
				wrapped(MIRRORED_REPEAT, blurs ? LINEAR_MIPMAP_LINEAR : LINEAR, LINEAR);
				gl.texImage2D(TEXTURE_2D, 0, format, wide, high, 0, gl.RGBA, kind, null);
				bindAs(2, scene);
			}

			gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, TEXTURE_2D, laid, 0);
			gl.viewport(0, 0, wide, high);
			const { ribbonLooks } = ribbons.looks;
			use(program);
			tell(program, {
				...told,
				...ribbons.looks,
				ribbonLooks: {
					...ribbonLooks,
					values: ribbonLooks.values.map((value, i) => (i % 4 === 2 ? seen : value)),
				},
				ramp: { by: "whole", values: [0] },
				lattice: { by: "whole", values: [1] },
				scene: { by: "whole", values: [2] },
				places: { by: "whole", values: [3] },
				before: { by: "whole", values: [5] },
			});
			gl.enable(gl.BLEND);
			gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
			gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, ways.count + 1);
			gl.disable(gl.BLEND);
			bindAs(3, steps);
			bindAs(2, laid);

			if (blurs) {
				gl.generateMipmap(TEXTURE_2D);
			}

			return true;
		},
	};
};
