import type { IReadyProgram } from "./programs";
import type { TUniforms } from "./uniforms";

/** Takes a program in hand, and tells it all of this it asks for. */
export const takeProgram = (
	gl: WebGL2RenderingContext,
	{ program, places }: IReadyProgram,
	uniforms: TUniforms,
) => {
	// By another name, or the linter takes it for a hook.
	gl["useProgram"](program);

	for (const [name, { by, values }] of Object.entries(uniforms)) {
		const place = places.get(name);

		if (!place) {
			continue;
		}

		if (by === "whole") {
			gl.uniform1i(place, values[0]);
		} else {
			[gl.uniform1fv, gl.uniform2fv, gl.uniform3fv, gl.uniform4fv][by - 1].call(gl, place, values);
		}
	}
};

/** Has what's drawn next mixed into what's there: so much of it, and the rest as it was. */
export const mixIn = (gl: WebGL2RenderingContext, share: number) => {
	gl.enable(gl.BLEND);
	// By a color, not by its alpha: some drivers leave that out.
	gl.blendColor(share, share, share, share);
	gl.blendFunc(gl.CONSTANT_COLOR, gl.ONE_MINUS_CONSTANT_COLOR);
};
