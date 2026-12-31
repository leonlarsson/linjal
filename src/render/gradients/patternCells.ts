import type { TGradient } from "#/doc/gradients/gradientSchema";
import { MOST_IN_LOOP } from "#/doc/gradients/gradientSchema";
import type { ISize } from "#/lib/size";

import { patternMapFor } from "./patternMaps";

interface IHeldMap {
	texture: WebGLTexture;
	size: ISize;
}

/** The maps of patterns the card holds: a loop's each, so going from one to the next waits for nothing. */
export const createPatternCells = (gl: WebGL2RenderingContext, newTexture: () => WebGLTexture) => {
	const held = new Map<string, IHeldMap>();
	let last: IHeldMap | null = null;

	const putThere = (name: string, map: ImageBitmap) => {
		const [oldest] = held;

		if (oldest && held.size >= MOST_IN_LOOP) {
			held.delete(oldest[0]);
			gl.deleteTexture(oldest[1].texture);
		}

		const made = { texture: newTexture(), size: { width: map.width, height: map.height / 2 } };
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, map);
		held.set(name, made);

		return made;
	};

	return {
		/** Binds the map of the pattern over a gradient, and gives its size; null for one without a pattern. */
		bind: (gradient: TGradient, size: ISize): ISize | null => {
			const wanted = patternMapFor(gradient, size);

			if (!wanted) {
				last = null;

				return null;
			}

			const { name, map } = wanted;
			const now = held.get(name) ?? (map && putThere(name, map));

			if (now) {
				// Last in line again, so it's not the next to go.
				held.delete(name);
				held.set(name, now);
				last = now;
			}

			// Until the one that's wanted is there, the one before it does.
			if (last) {
				gl.bindTexture(gl.TEXTURE_2D, last.texture);
			}

			return last?.size ?? null;
		},
	};
};
