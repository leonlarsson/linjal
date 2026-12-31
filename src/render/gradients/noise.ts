import { createLattice, LATTICE_SIDE } from "./lattice";

/** The lattice one shape's noise is made from, on the card: a second shape has one of its own. */
export const createNoise = (
	gl: WebGL2RenderingContext,
	textureOf: (filter: number, wrap: number) => WebGLTexture,
	isWhole: boolean,
) => {
	const lattice = createLattice(LATTICE_SIDE, isWhole);
	const texture = textureOf(gl.NEAREST, gl.REPEAT);

	/** Has it in the texture unit 1 as it is at a moment, some of the way from one seed's to another's. */
	return (from: number, to: number, far: number, turn: number, sway: number) => {
		gl.activeTexture(gl.TEXTURE1);
		gl.bindTexture(gl.TEXTURE_2D, texture);

		if (lattice.update(from, turn, sway, to, far)) {
			const [format, kind] = isWhole ? [gl.RGBA32F, gl.FLOAT] : [gl.RGBA16F, gl.HALF_FLOAT];
			const side = LATTICE_SIDE;
			gl.texImage2D(gl.TEXTURE_2D, 0, format, side, side, 0, gl.RGBA, kind, lattice.directions);
		}
	};
};
