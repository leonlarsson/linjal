let screen: MediaQueryList | null = null;

/** Whether the screen the window is on shows stronger colors than most do. */
export const isScreenWide = () => {
	screen ??= window.matchMedia("(color-gamut: p3)");

	return screen.matches;
};

/** Has what's drawn next taken for the stronger colors, or for the usual ones; and whether it is. */
export const takeWide = (gl: WebGL2RenderingContext, wants: boolean) => {
	if (!("drawingBufferColorSpace" in gl)) {
		return false;
	}

	const wanted = wants ? "display-p3" : "srgb";

	if (gl.drawingBufferColorSpace !== wanted) {
		gl.drawingBufferColorSpace = wanted;
	}

	return gl.drawingBufferColorSpace === "display-p3";
};
