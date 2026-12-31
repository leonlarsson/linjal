import type { stepsUpTo } from "#/doc/gradients/gradientBends";
import type { gazeAt, gazeOfTilt } from "#/doc/gradients/gradientGaze";
import type { alongLoop, zoomedAt } from "#/doc/gradients/gradientLoop";

import type { createLattice } from "./lattice";
import type { IPackedMap } from "./patternMaps";
import type { TUniforms } from "./uniforms";

/** One gradient of those a page plays. */
interface IPlayedOne {
	/** Which of the shapes' shaders it's drawn by. */
	shape: number;
	seed: number;
	/** The map of the pattern it's seen through. */
	map: IPackedMap | null;
	/** Its colors from dark to light, three numbers each. */
	ramp: number[];
	/** All that was done to it, by `bendSteps()`; none where nothing was. */
	steps: number[];
	shapeUniforms: TUniforms;
	finishUniforms: TUniforms;
	/** What changes on its way to the next, at so many moments an even step apart. */
	way: { shape: Record<string, number[]>; finish: Record<string, number[]> }[];
}

export interface IPlayedGradient {
	cover: string;
	bend: string;
	rewind: number;
	/** How far it goes into itself, or out; 0 where a loop goes on to another. */
	zoom: number;
	/** How far a visitor's cursor stirs it, in the picture's own units; 0 for not at all. */
	stirReach: number;
	shapes: string[];
	finish: string;
	side: number;
	loopSeconds: number;
	/** Whether the picture is needed blurred. */
	blurs: boolean;
	/** What works out how near each part is, for one with depth. */
	near: string | null;
	/** What lights it, for one with lamps. */
	lamps: string | null;
	/** All the loop goes through, in turn. */
	all: IPlayedOne[];
}

/**
 * Plays a gradient over the whole of a canvas, on a page with nothing of the app on it.
 * It names nothing outside itself: a gradient saved as a web page holds this function as it is.
 */
export const playPage = (
	canvas: HTMLCanvasElement,
	played: IPlayedGradient,
	latticeOf: typeof createLattice,
	stepsOf: typeof stepsUpTo,
	alongOf: typeof alongLoop,
	gazeOf: typeof gazeAt,
	tiltedTo: typeof gazeOfTilt,
	zoomOf: typeof zoomedAt,
	playAgain: () => void,
) => {
	const gl = canvas.getContext("webgl2", { alpha: false, antialias: false });

	if (!gl) {
		return;
	}

	// A phone may take the card from a page that isn't looked at: it's then all made anew.
	const over = new AbortController();
	const { signal } = over;
	canvas.addEventListener("webglcontextlost", (event) => event.preventDefault(), { signal });
	canvas.addEventListener(
		"webglcontextrestored",
		() => {
			over.abort();
			playAgain();
		},
		{ signal },
	);
	// Said once under a name that isn't a hook's, which `useProgram` looks like to the linter.
	const use = (program: WebGLProgram) => gl["useProgram"](program);
	const canLight = gl.getExtension("EXT_color_buffer_float") !== null;
	const lattice = latticeOf(played.side);
	const programs = [
		played.finish,
		played.bend,
		...played.shapes,
		...(played.near ? [played.near] : []),
		...(played.lamps ? [played.lamps] : []),
	].map((source) => {
		const program = gl.createProgram();

		for (const [kind, text] of [
			[gl.VERTEX_SHADER, played.cover],
			[gl.FRAGMENT_SHADER, source],
		] as const) {
			const shader = gl.createShader(kind);

			if (shader) {
				gl.shaderSource(shader, text);
				gl.compileShader(shader);
				gl.attachShader(program, shader);
			}
		}

		gl.linkProgram(program);

		return program;
	});
	// First the colors, the noise, the picture, the bends and what they come to.
	// Then the picture that's leaving, what's near, and the picture as it's lit.
	const textures = [0, 1, 2, 3, 4, 5, 6, 7].map((unit) => {
		const texture = gl.createTexture();
		const isPicture = unit === 2 || unit === 5 || unit === 7;
		const filter = unit === 0 || unit === 6 || isPicture ? gl.LINEAR : gl.NEAREST;
		const wrap =
			unit === 1 ? gl.REPEAT : isPicture || unit === 6 ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE;
		gl.activeTexture(gl.TEXTURE0 + unit);
		gl.bindTexture(gl.TEXTURE_2D, texture);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
		gl.texParameteri(
			gl.TEXTURE_2D,
			gl.TEXTURE_MIN_FILTER,
			isPicture && played.blurs ? gl.LINEAR_MIPMAP_LINEAR : filter,
		);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);

		return texture;
	});
	const tell = (program: WebGLProgram, uniforms: TUniforms) => {
		for (const [name, { by, values }] of Object.entries(uniforms)) {
			const place = gl.getUniformLocation(program, name);

			// Most shapes ask for only some of it, and a browser warns of whatever is empty.
			if (!place) {
				continue;
			}

			if (by === "whole") {
				gl.uniform1i(place, values[0]);
			} else {
				[gl.uniform1fv, gl.uniform2fv, gl.uniform3fv, gl.uniform4fv][by - 1].call(
					gl,
					place,
					values,
				);
			}
		}
	};
	const [finish, bend] = programs;
	const shapes = programs.slice(2, 2 + played.shapes.length);
	const near = played.near ? programs[2 + shapes.length] : null;
	const lamps = played.lamps ? programs[programs.length - 1] : null;
	/** The size of each one's pattern, once it's there. */
	const mapSizes = played.all.map(() => [0, 0]);
	/** From which texture on the patterns are. */
	const firstMap = 8;
	/** The texture of how near each part is, and that map's size. */
	const nearMap = 6;
	/** The texture of the picture as it's lit. */
	const litPicture = 7;
	let nearSize = [2, 2];

	played.all.forEach(async ({ map }, i) => {
		if (!map) {
			return;
		}

		const { packed, width, height } = map;
		const small = new Blob([Uint8Array.from(atob(packed), (letter) => letter.charCodeAt(0))]);
		const whole = small.stream().pipeThrough(new DecompressionStream("deflate"));
		const colors = new Uint8Array(await new Response(whole).arrayBuffer());
		gl.activeTexture(gl.TEXTURE0 + firstMap + i);
		gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
		gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, width, height, 0, gl.RGB, gl.UNSIGNED_BYTE, colors);
		mapSizes[i] = [width, height / 2];
	});

	for (const shape of shapes) {
		use(shape);
		tell(shape, {
			ramp: { by: "whole", values: [0] },
			lattice: { by: "whole", values: [1] },
			bent: { by: "whole", values: [4] },
		});
	}

	use(finish);
	tell(finish, {
		ramp: { by: "whole", values: [0] },
		scene: { by: "whole", values: [lamps ? litPicture : 2] },
		before: { by: "whole", values: [5] },
		near: { by: "whole", values: [nearMap] },
	});

	for (const one of [near, lamps]) {
		if (one) {
			use(one);
			tell(one, { scene: { by: "whole", values: [2] }, before: { by: "whole", values: [5] } });
		}
	}

	/** Where it's to be looked at from, by the cursor or how a phone is tilted, and where it is so far. */
	let wanted = [0, 0];
	let gaze = [0, 0];
	/** How a phone was held first, which is straight on. */
	let level: number[] | null = null;
	const within = (value: number) => Math.min(Math.max(value, -1), 1);

	if (near) {
		const lookFrom = ({ clientX, clientY }: PointerEvent) => {
			const { left, top, width, height } = canvas.getBoundingClientRect();
			wanted = [
				within(((clientX - left) / width) * 2 - 1),
				within(1 - ((clientY - top) / height) * 2),
			];
		};
		const lookStraight = () => {
			wanted = [0, 0];
		};
		const tilt = ({ beta, gamma }: DeviceOrientationEvent) => {
			if (beta !== null && gamma !== null) {
				level ??= [gamma, beta];
				const [across, along] = level;
				// Slowly "straight on" becomes how it's held now.
				level = [between(across, gamma, 0.004), between(along, beta, 0.004)];
				wanted = tiltedTo(gamma - across, beta - along, screen.orientation?.angle ?? 0);
			}
		};
		// An iPhone gives its tilt only once it's asked for after a press.
		const askForTilt = () => {
			const asked = window.DeviceOrientationEvent as
				| { requestPermission?: () => Promise<string> }
				| undefined;
			asked?.requestPermission?.().catch(() => {});
		};
		window.addEventListener("pointermove", lookFrom, { signal });
		document.documentElement.addEventListener("pointerleave", lookStraight, { signal });
		window.addEventListener("deviceorientation", tilt, { signal });
		window.addEventListener("click", askForTilt, { signal, once: true });
	}

	const { all } = played;
	const between = (from: number, to: number, by: number) => from + (to - from) * by;
	/** What the shaders are told some of the way from one to the next. */
	const toldOf = (which: number, by: number, part: "shape" | "finish"): TUniforms => {
		const one = all[which];
		const told = { ...(part === "shape" ? one.shapeUniforms : one.finishUniforms) };

		if (by > 0) {
			const along = by * (one.way.length - 1);
			const at = Math.min(Math.floor(along), one.way.length - 2);
			const [before, after] = [one.way[at][part], one.way[at + 1][part]];

			for (const name of Object.keys(before)) {
				told[name] = {
					...told[name],
					values: before[name].map((value, i) => between(value, after[name][i], along - at)),
				};
			}
		}

		return told;
	};
	let rampFor = "";
	const setRamp = (which: number, by: number) => {
		if (rampFor === `${which}:${by}`) {
			return;
		}

		rampFor = `${which}:${by}`;
		const [from, to] = [all[which].ramp, all[(which + 1) % all.length].ramp];
		const count = from.length / 3;
		const ramp = new Float32Array(count * 4).fill(1);

		for (let i = 0; i < from.length; i++) {
			ramp[Math.floor(i / 3) * 4 + (i % 3)] = between(from[i], to[i], by);
		}

		gl.activeTexture(gl.TEXTURE0);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, count, 1, 0, gl.RGBA, gl.FLOAT, ramp);
	};
	const buffer = gl.createFramebuffer();
	const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
	let size = "";
	const sizeOf = (w: number, h: number): TUniforms => ({
		whole: { by: 2, values: [w, h] },
		unit: { by: 1, values: [Math.sqrt(w * h) / 2.6] },
	});
	const ownSteps = all.map(({ steps }) => new Float32Array(steps));
	const isBent = ownSteps.some(({ length }) => length > 0);
	/** Whether what was done to it changes as it plays. */
	const isBending = isBent && (all.length > 1 || played.rewind > 0);
	/** What the visitor's cursor did lately: from where to where, and when. */
	let stirs: { from: number[]; to: number[]; born: number }[] = [];
	let cursor: number[] | null = null;
	/** How long most of a stir takes to settle, in ms, and how much of one is too little to see. */
	const settles = 1800;
	const least = 0.02;
	const stirBy = ({ clientX, clientY, timeStamp }: PointerEvent) => {
		const { left, top, width, height } = canvas.getBoundingClientRect();
		const unit = Math.sqrt(width * height) / 2.6;
		const place = [(clientX - left - width / 2) / unit, (top + height / 2 - clientY) / unit];
		const from = cursor ?? place;
		const [x, y] = [place[0] - from[0], place[1] - from[1]];
		const count = Math.floor(Math.hypot(x, y) / (played.stirReach * 0.3));
		cursor ??= place;

		// In short steps, however far it went at once; what's left over is the start of the next.
		if (count > 0) {
			const at = (i: number) => [from[0] + (x * i) / count, from[1] + (y * i) / count];

			for (let i = 0; i < count; i++) {
				stirs.push({ from: at(i), to: at(i + 1), born: timeStamp });
			}

			cursor = place;
			stirs = stirs.slice(-300);
		}
	};

	if (played.stirReach > 0) {
		const letGo = () => {
			cursor = null;
		};
		window.addEventListener("pointermove", stirBy, { signal });
		document.documentElement.addEventListener("pointerleave", letGo, { signal });
	}

	const stepsAt = (time: number, which: number, by: number, now: number) => {
		const next = by > 0 ? stepsOf(ownSteps[(which + 1) % all.length], by) : [];
		const rewound =
			all.length > 1 ? by : played.rewind * (0.5 - 0.5 * Math.cos(time * Math.PI * 2));
		const own = [...stepsOf(ownSteps[which], 1 - rewound), ...next];
		stirs = stirs.filter(({ born }) => Math.exp((born - now) / settles) > least);
		const stirred = stirs.flatMap(({ from, to, born }) => {
			const share = Math.min(Math.exp((born - now) / settles), 1);
			const ends = to.map((value, i) => from[i] + (value - from[i]) * share);

			return [...from, ...ends, played.stirReach, 0, 0, 1];
		});
		const steps = new Float32Array(own.length + stirred.length);
		steps.set(own);
		steps.set(stirred, own.length);

		return steps;
	};
	let bentFor: Float32Array | null = null;
	/** How fine the map of the bends is while it changes: less where frames take long, in ms. */
	let fineness = 1;
	let pace = 16;
	let last = 0;
	/** Works out where all of the picture was before it was bent, wherever that has changed. */
	const drawBent = (steps: Float32Array, width: number, height: number) => {
		const known = bentFor;

		if (known?.length === steps.length && steps.every((value, i) => value === known[i])) {
			return;
		}

		bentFor = steps;
		// Where nothing changes it it's worked out once, which any card has time for.
		const by = stirs.length > 0 || isBending ? fineness : 1;
		const [wide, high] = [width, height].map((side) => Math.max(Math.round(side * by), 2));
		const count = steps.length / 8;
		gl.activeTexture(gl.TEXTURE3);

		if (count > 0) {
			gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 2, count, 0, gl.RGBA, gl.FLOAT, steps);
		}

		gl.activeTexture(gl.TEXTURE4);
		const { RG32UI, RG_INTEGER, UNSIGNED_INT } = gl;
		gl.texImage2D(gl.TEXTURE_2D, 0, RG32UI, wide, high, 0, RG_INTEGER, UNSIGNED_INT, null);
		gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
		gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, textures[4], 0);
		gl.viewport(0, 0, wide, high);
		use(bend);
		tell(bend, {
			...sizeOf(wide, high),
			steps: { by: "whole", values: [3] },
			stepCount: { by: "whole", values: [count] },
		});
		gl.drawArrays(gl.TRIANGLES, 0, 3);

		for (const shape of shapes) {
			use(shape);
			tell(shape, { bentSize: { by: 2, values: [wide, high] } });
		}
	};
	let isSeen = true;
	new IntersectionObserver(([entry]) => {
		isSeen = entry.isIntersecting;
	}).observe(canvas);
	const draw = (now: number) => {
		if (signal.aborted) {
			return;
		}

		requestAnimationFrame(draw);

		if (!isSeen) {
			return;
		}

		pace += (Math.min(now - last, 60) - pace) * 0.1;
		gaze = gaze.map((value, i) =>
			between(value, calm.matches ? 0 : wanted[i], 1 - Math.exp((last - now) / 130)),
		);
		last = now;

		if (pace > 21 && fineness > 0.4) {
			fineness *= 0.85;
			pace = 16;
		}

		const sharp = Math.min(window.devicePixelRatio, 1.5);
		const width = Math.max(Math.round(canvas.clientWidth * sharp), 1);
		const height = Math.max(Math.round(canvas.clientHeight * sharp), 1);
		// Threads and drops have edges, which the soft shapes don't.
		const by = isBent ? 0.9 : 0.7;
		const [wide, high] = [width, height].map((side) => Math.max(Math.round(side * by), 1));

		if (size !== `${width}x${height}`) {
			size = `${width}x${height}`;
			canvas.width = width;
			canvas.height = height;

			for (const unit of [
				2,
				...(all.length > 1 || played.zoom !== 0 ? [5] : []),
				...(lamps ? [litPicture] : []),
			]) {
				gl.activeTexture(gl.TEXTURE0 + unit);
				gl.texImage2D(
					gl.TEXTURE_2D,
					0,
					canLight ? gl.RGBA16F : gl.RGBA8,
					wide,
					high,
					0,
					gl.RGBA,
					canLight ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE,
					null,
				);
			}

			bentFor = null;

			if (near) {
				const most = Math.max(width, height);
				nearSize = [width, height].map((side) => Math.max(Math.round((side * 320) / most), 2));
				gl.activeTexture(gl.TEXTURE0 + nearMap);
				const [format, kind] = canLight
					? ([gl.RGBA16F, gl.HALF_FLOAT] as const)
					: ([gl.RGBA8, gl.UNSIGNED_BYTE] as const);
				gl.texImage2D(gl.TEXTURE_2D, 0, format, nearSize[0], nearSize[1], 0, gl.RGBA, kind, null);
			}
		}

		const time = calm.matches ? 0 : (now / 1000 / played.loopSeconds) % 1;
		const turn = time * Math.PI * 2;
		const { which, by: far } = alongOf(time, all.length);
		const next = (which + 1) % all.length;
		drawBent(stepsAt(time, which, far, now), width, height);
		setRamp(which, far);
		const told = toldOf(which, far, "shape");
		const [from, to] = [all[which], all[next]];

		if (lattice.update(from.seed, turn, told.sway.values[0], to.seed, far)) {
			gl.activeTexture(gl.TEXTURE1);
			const { directions } = lattice;
			const { side } = played;
			gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, side, side, 0, gl.RG, gl.FLOAT, directions);
		}

		gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
		gl.viewport(0, 0, wide, high);

		const [own] = told.size.values;
		const { outer, inner, opened } = zoomOf(own, played.zoom, time);

		// On its way to the next there are two to draw, each with what's its own.
		// One that zooms is drawn twice too, the second as it opens up inside the first.
		for (const [unit, one, scale, open] of far > 0 || played.zoom !== 0
			? ([
					[5, from, outer, -1],
					[2, to, inner, played.zoom === 0 ? -1 : opened],
				] as const)
			: ([[2, from, own, -1]] as const)) {
			const { seed, stops, stopCount, spots, spotWays, spotCount } = one.shapeUniforms;
			const shape = shapes[one.shape];
			const into = textures[unit];
			gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, into, 0);
			use(shape);
			tell(shape, {
				...told,
				seed,
				stops,
				stopCount,
				spots,
				spotWays,
				spotCount,
				size: { by: 1, values: [scale] },
				gone: { by: 1, values: [1 - own / scale] },
				opened: { by: 1, values: [open] },
				...sizeOf(wide, high),
				turn: { by: 1, values: [turn] },
			});
			gl.drawArrays(gl.TRIANGLES, 0, 3);

			if (played.blurs) {
				gl.activeTexture(gl.TEXTURE0 + unit);
				gl.generateMipmap(gl.TEXTURE_2D);
			}
		}

		const finishTold = toldOf(which, far, "finish");
		const arrived = { by: 1 as const, values: [far > 0 ? far : 1] };

		if (near) {
			const map = textures[nearMap];
			gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, map, 0);
			gl.viewport(0, 0, nearSize[0], nearSize[1]);
			use(near);
			tell(near, { depth: finishTold.depth, arrived, ...sizeOf(nearSize[0], nearSize[1]) });
			gl.drawArrays(gl.TRIANGLES, 0, 3);
		}

		if (lamps) {
			const lit = textures[litPicture];
			gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, lit, 0);
			gl.viewport(0, 0, wide, high);
			use(lamps);
			tell(lamps, {
				...finishTold,
				arrived,
				turn: { by: 1, values: [turn] },
				...sizeOf(wide, high),
			});
			gl.drawArrays(gl.TRIANGLES, 0, 3);
			gl.activeTexture(gl.TEXTURE0 + litPicture);
			gl.generateMipmap(gl.TEXTURE_2D);
		}

		gl.bindFramebuffer(gl.FRAMEBUFFER, null);
		gl.viewport(0, 0, width, height);
		use(finish);
		// The one that's leaving has its own till halfway, where the next one's comes.
		const mapOf = !all[next].map || (far < 0.5 && all[which].map) ? which : next;
		const isThere = mapSizes[mapOf][0] > 0;
		tell(finish, {
			...finishTold,
			...(isThere ? {} : { pattern: { by: 4 as const, values: [0, 0, 1, 0] } }),
			cells: { by: "whole", values: [firstMap + mapOf] },
			cellsSize: { by: 2, values: mapSizes[mapOf] },
			...sizeOf(width, height),
			// What lamps light has both of them in it already.
			arrived: lamps ? { by: 1, values: [1] } : arrived,
			gaze: { by: 2, values: gazeOf(time).map((value, i) => within(value + gaze[i])) },
		});
		gl.drawArrays(gl.TRIANGLES, 0, 3);
	};
	requestAnimationFrame(draw);
};
