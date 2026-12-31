/** What browsers call drawing without a graphics card, when they don't own up to it. */
const SLOW_CARDS = /swiftshader|llvmpipe|basic render|software/i;

/** Whether a browser has no graphics card to draw with, and works everything out itself. */
export const drawsWithoutCard = (gl: WebGL2RenderingContext) => {
	const names = gl.getExtension("WEBGL_debug_renderer_info");

	return names ? SLOW_CARDS.test(String(gl.getParameter(names.UNMASKED_RENDERER_WEBGL))) : false;
};
