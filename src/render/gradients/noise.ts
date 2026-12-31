import { createLattice, LATTICE_SIDE } from "./lattice";

/** The lattice one shape's noise is made from, on the card: a second shape has one of its own. */
export const createNoise = (
	gl: WebGL2RenderingContext,
	textureOf: (filter: number, wrap: number) => WebGLTexture,
) => {
	const lattice = createLattice(LATTICE_SIDE);
	const texture = textureOf(gl.NEAREST, gl.REPEAT);

	/** Has it in the texture unit 1 as it is at a moment, some of the way from one seed's to another's. */
	return (from: number, to: number, far: number, turn: number, sway: number) => {
		gl.activeTexture(gl.TEXTURE1);
		gl.bindTexture(gl.TEXTURE_2D, texture);

		if (lattice.update(from, turn, sway, to, far)) {
			const { TEXTURE_2D, RGBA16F, RGBA, FLOAT } = gl;
			const side = LATTICE_SIDE;
			gl.texImage2D(TEXTURE_2D, 0, RGBA16F, side, side, 0, RGBA, FLOAT, lattice.directions);
		}
	};
};
