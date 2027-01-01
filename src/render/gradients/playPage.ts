import type { IPackedMap } from "./patternMaps";
import type { IPlayedSecond } from "./playPageMeets";
import type { IPlayedOver } from "./playPageOvers";
import type { TPlayPageParts } from "./playPageParts";
import type { IPlayedRibbons } from "./playPageRibbons";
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
	/** The ribbons over it; none on a page without any. */
	ribbons: IPlayedRibbons | null;
	/** The second shape in it, where there is one. */
	second: IPlayedSecond | null;
	/** What changes on its way to the next, at so many moments an even step apart. */
	way: { shape: Record<string, number[]>; finish: Record<string, number[]> }[];
}

export interface IPlayedGradient {
	/** The colors at some hours of the day, for one that has those of the hour in place of its own. */
	day: { hour: number; ramp: number[] }[] | null;
	cover: string;
	bend: string;
	rewind: number;
	/** Whether any of it has stronger colors for a screen that has those. */
	isVivid: boolean;
	/** How far it goes into itself, or out; 0 where a loop goes on to another. */
	zoom: number;
	/** How far a visitor's cursor stirs it, in the picture's own units; 0 for not at all. */
	stirReach: number;
	/** Whether it does so only while it's pressed. */
	needsPress: boolean;
	/** What a visitor's scrolling makes larger or smaller. */
	scrolls: "picture" | "stir" | null;
	shapes: string[];
	finish: string;
	side: number;
	loopSeconds: number;
	/** How often everything sways there and back in that. */
	sways: number;
	/** How fast each one of it moves. */
	speeds: number[];
	/** How long each one of it has, beside the others. */
	stays: number[];
	/** Whether the picture is needed blurred. */
	blurs: boolean;
	/** What works out how near each part is, for one with depth. */
	near: string | null;
	/** What lights it, for one with lamps. */
	lamps: string | null;
	/** What gathers the light it leaves, and what puts that over it, for one with trails. */
	trails: [string, string] | null;
	/** What makes one picture of two shapes, for one with a second. */
	meet: string | null;
	/** What lays out the pieces of ribbons, and their cloth, for one with those. */
	ribbons: [string, string] | null;
	/** The effects with a go of their own, in the order they're drawn. */
	overs: IPlayedOver[];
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
	parts: TPlayPageParts,
	playAgain: () => void,
) => {
	const {
		latticeOf,
		stepsOf,
		alongOf,
		swayedOf,
		gazeOf,
		tiltedTo,
		zoomOf,
		trailOf,
		backOf,
		handsOf,
	} = parts;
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
	const isWide =
		played.isVivid &&
		"drawingBufferColorSpace" in gl &&
		window.matchMedia("(color-gamut: p3)").matches;

	if (isWide) {
		gl.drawingBufferColorSpace = "display-p3";
	}

	const lattice = latticeOf(played.side);
	const programOf = (source: string, corners = played.cover) => {
		const program = gl.createProgram();

		for (const [kind, text] of [
			[gl.VERTEX_SHADER, corners],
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
	};
	const [finish, bend] = [programOf(played.finish), programOf(played.bend)];
	const shapes = played.shapes.map((source) => programOf(source));
	const near = played.near && programOf(played.near);
	const lamps = played.lamps && programOf(played.lamps);
	// Without light past white, what's added to a trail at a time is too little to count.
	const [gather, together] = (canLight && played.trails ? played.trails : []).map((source) =>
		programOf(source),
	);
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
	/** The light it left, and the picture as it is under that. */
	const trails = [gl.createTexture(), gl.createTexture()];
	/** How many times something was added to those since they were begun. */
	let gathered = 0;
	/** Has the two there to work with, in units whose own aren't needed just then, and puts those back. */
	const withTrails = (run: () => void) => {
		for (const held of [trails, [textures[3], textures[4]]]) {
			held.forEach((texture, i) => {
				gl.activeTexture(gl.TEXTURE3 + i);
				gl.bindTexture(gl.TEXTURE_2D, texture);
			});

			if (held === trails) {
				run();
			}
		}
	};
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
		before: { by: "whole", values: [5] },
		near: { by: "whole", values: [nearMap] },
		wide: { by: 1, values: [isWide ? 1 : 0] },
	});

	for (const one of [near, lamps]) {
		if (one) {
			use(one);
			tell(one, { scene: { by: "whole", values: [2] }, before: { by: "whole", values: [5] } });
		}
	}

	const hands = handsOf(
		canvas,
		{
			looks: near !== null,
			reach: played.stirReach,
			needsPress: played.needsPress,
			scrolls: played.scrolls,
		},
		tiltedTo,
		signal,
	);
	/** Where it's looked at from so far, on the way to where the visitor's hands have it. */
	let gaze = [0, 0];
	const within = (value: number) => Math.min(Math.max(value, -1), 1);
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
	/** The colors at the hour on the visitor's clock, on their way from those before to those after. */
	const rampOfDay = (day: { hour: number; ramp: number[] }[], minute: number) => {
		const next = day.findIndex(({ hour }) => hour * 60 > minute);
		const [from, to] = [day[(next < 0 ? day.length : next) - 1], day[Math.max(next, 0)]];
		const span = (to.hour - from.hour + 24) % 24;
		const by = (minute / 60 - from.hour) / span;

		return from.ramp.map((value, i) => between(value, to.ramp[i], by));
	};
	let rampFor = "";
	let rampNow = new Float32Array();
	const setRamp = (which: number, by: number) => {
		const clock = new Date();
		const minute = played.day ? clock.getHours() * 60 + clock.getMinutes() : 0;
		const wanted = played.day ? `at ${minute}` : `${which}:${by}`;

		if (rampFor === wanted) {
			return;
		}

		rampFor = wanted;
		const own = [all[which].ramp, all[(which + 1) % all.length].ramp];
		const ofDay = played.day && rampOfDay(played.day, minute);
		const [from, to] = ofDay ? [ofDay, ofDay] : own;
		const count = from.length / 3;
		const ramp = new Float32Array(count * 4).fill(1);

		for (let i = 0; i < from.length; i++) {
			ramp[Math.floor(i / 3) * 4 + (i % 3)] = between(from[i], to[i], by);
		}

		rampNow = ramp;
		gl.activeTexture(gl.TEXTURE0);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, count, 1, 0, gl.RGBA, gl.FLOAT, ramp);
	};
	const buffer = gl.createFramebuffer();
	/** How the light in a picture is held. */
	const [format, kind] = canLight
		? ([gl.RGBA16F, gl.HALF_FLOAT] as const)
		: ([gl.RGBA8, gl.UNSIGNED_BYTE] as const);
	const cloth = played.ribbons && programOf(played.ribbons[1], played.ribbons[0]);
	const tools = { gl, use, tell, blurs: played.blurs, format, kind, rewind: played.rewind };
	const ribbons = cloth && parts.ribbons ? parts.ribbons.lays(tools, cloth, parts.ribbons) : null;
	const meet = played.meet && programOf(played.meet);
	const meetings =
		meet && parts.meetings
			? parts.meetings.meets({ ...tools, side: played.side }, shapes, meet, parts.meetings)
			: null;
	const overs = parts.overs?.lays(
		{ gl, use, tell, programOf, format, kind },
		played.overs,
		parts.overs.sizeOfSmall,
	);
	const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
	let size = "";
	const sizeOf = (w: number, h: number): TUniforms => ({
		whole: { by: 2, values: [w, h] },
		unit: { by: 1, values: [Math.sqrt(w * h) / 2.6] },
	});
	/** How many times as large as it was made a visitor has it, and that as the shaders are told. */
	let sized = 1;
	const sizedOf = (w: number, h: number): TUniforms => ({
		whole: { by: 2, values: [w, h] },
		unit: { by: 1, values: [(Math.sqrt(w * h) / 2.6) * sized] },
	});
	const ownSteps = all.map(({ steps }) => new Float32Array(steps));
	/** Whether the same was done to one and the next, which then stays as it is. */
	const goesOnAlike = ownSteps.map(
		(steps, i) => all.length > 1 && `${steps}` === `${ownSteps[(i + 1) % all.length]}`,
	);
	const isBent = ownSteps.some(({ length }) => length > 0);
	/** Whether what was done to it changes as it plays. */
	const isBending = isBent && (all.length > 1 || played.rewind > 0);
	const stepsAt = (time: number, which: number, by: number, now: number) => {
		const [these, those] = [ownSteps[which], ownSteps[(which + 1) % all.length]];
		const isAlike = goesOnAlike[which];
		const next = by > 0 && !isAlike ? stepsOf(those, by) : [];
		const rewound = isAlike
			? 0
			: all.length > 1
				? by
				: played.rewind * (0.5 - 0.5 * Math.cos(time * Math.PI * 2));
		const own = [...stepsOf(these, 1 - rewound), ...next];
		const stirred = hands.stirs(now);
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
		const by = hands.isStirring() || isBending ? fineness : 1;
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
			...sizedOf(wide, high),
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
			between(value, calm.matches ? 0 : hands.gaze()[i], 1 - Math.exp((last - now) / 130)),
		);
		const passed = now - last;
		const before = sized;
		sized = hands.sizeAt(now);

		if (sized !== before) {
			bentFor = null;
		}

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

		ribbons?.clear(textures[2]);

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
				gl.texImage2D(gl.TEXTURE_2D, 0, format, wide, high, 0, gl.RGBA, kind, null);
			}

			bentFor = null;
			gathered = 0;

			if (gather) {
				withTrails(() => {
					const { TEXTURE_2D, NEAREST, RGBA, RGBA16F, HALF_FLOAT } = gl;

					for (const i of trails.keys()) {
						gl.activeTexture(gl.TEXTURE3 + i);
						gl.texParameteri(TEXTURE_2D, gl.TEXTURE_MIN_FILTER, NEAREST);
						gl.texParameteri(TEXTURE_2D, gl.TEXTURE_MAG_FILTER, NEAREST);
						gl.texImage2D(TEXTURE_2D, 0, RGBA16F, wide, high, 0, RGBA, HALF_FLOAT, null);
					}
				});
			}

			if (near) {
				const most = Math.max(width, height);
				nearSize = [width, height].map((side) => Math.max(Math.round((side * 320) / most), 2));
				gl.activeTexture(gl.TEXTURE0 + nearMap);
				gl.texImage2D(gl.TEXTURE_2D, 0, format, nearSize[0], nearSize[1], 0, gl.RGBA, kind, null);
			}
		}

		const present = calm.matches ? 0 : (now / 1000 / played.loopSeconds) % 1;
		const shown = alongOf(present, played.stays);
		const finishTold = toldOf(shown.which, shown.by, "finish");
		const trail = gather ? trailOf(finishTold.trails.values[0]) : 0;

		if (trail === 0 || hands.isStirring()) {
			gathered = calm.matches ? 0 : gathered;
		}

		// A still one has its trail made of earlier moments, one after another.
		const isPast = trail > 0 && calm.matches && gathered > 0;
		const time = isPast ? (((present - backOf(gathered, trail)) % 1) + 1) % 1 : present;
		const turn = swayedOf(time, played.speeds, played.sways, played.stays) * Math.PI * 2;
		const { which, by: far } = alongOf(time, played.stays);
		const next = (which + 1) % all.length;
		drawBent(stepsAt(time, which, far, now), width, height);
		setRamp(which, far);
		const told = toldOf(which, far, "shape");
		const [from, to] = [all[which], all[next]];

		if (lattice.update(from.seed, turn, told.sway.values[0], to.seed, far)) {
			gl.activeTexture(gl.TEXTURE1);
			const { directions } = lattice;
			const { side } = played;
			gl.texImage2D(
				gl.TEXTURE_2D,
				0,
				gl.RGBA16F,
				side,
				side,
				0,
				gl.RGBA,
				gl.HALF_FLOAT,
				directions,
			);
		}

		meetings?.goTo({
			from: from.second,
			to: to.second,
			by: far,
			turn,
			sway: told.sway.values[0],
			ramp: rampNow,
			rampName: rampFor,
			size: [wide, high],
		});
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
			const { seed, known, stops, stopCount, spots, spotWays, spotCount } = one.shapeUniforms;
			const shape = shapes[one.shape];
			const into = meetings && one.second ? meetings.own : textures[unit];
			const toldNow: TUniforms = {
				...told,
				seed,
				known,
				stops,
				stopCount,
				spots,
				spotWays,
				spotCount,
				size: { by: 1, values: [scale] },
				gone: { by: 1, values: [1 - own / scale] },
				opened: { by: 1, values: [open] },
				turn: { by: 1, values: [turn] },
			};
			gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, into, 0);
			use(shape);
			tell(shape, { ...toldNow, ...sizedOf(wide, high) });
			gl.drawArrays(gl.TRIANGLES, 0, 3);

			if (one.second) {
				meetings?.meet(one.second, toldNow, sizedOf(wide, high), textures[unit]);
			}

			if (played.blurs) {
				gl.activeTexture(gl.TEXTURE0 + unit);
				gl.generateMipmap(gl.TEXTURE_2D);
			}
		}

		if (trail > 0) {
			const share = Math.max(
				1 / (gathered + 1),
				isPast ? 0 : 1 - Math.exp(-passed / 1000 / played.loopSeconds / trail),
			);
			use(gather);

			for (const [i, texture] of trails.entries()) {
				// The picture as it is now is there already.
				if (i === 1 && isPast) {
					continue;
				}

				const own = i === 0 ? share : 1;
				gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
				tell(gather, {
					...sizeOf(wide, high),
					scene: { by: "whole", values: [2] },
					before: { by: "whole", values: [5] },
					arrived: { by: 1, values: [far > 0 ? far : 1] },
					isLight: { by: 1, values: [i === 0 ? 1 : 0] },
					share: { by: 1, values: [own] },
					count: { by: 1, values: [gathered % 64] },
				});
				gl.enable(gl.BLEND);
				gl.blendColor(own, own, own, own);
				gl.blendFunc(gl.CONSTANT_COLOR, gl.ONE_MINUS_CONSTANT_COLOR);
				gl.drawArrays(gl.TRIANGLES, 0, 3);
				gl.disable(gl.BLEND);
			}

			gathered++;
			withTrails(() => {
				const scene = textures[2];
				gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, scene, 0);
				use(together);
				tell(together, {
					trails: finishTold.trails,
					left: { by: "whole", values: [3] },
					now: { by: "whole", values: [4] },
				});
				gl.drawArrays(gl.TRIANGLES, 0, 3);
			});

			if (played.blurs) {
				gl.activeTexture(gl.TEXTURE2);
				gl.generateMipmap(gl.TEXTURE_2D);
			}
		}

		// What leaves trails has both of them in it already.
		let arrived = { by: 1 as const, values: [trail === 0 && far > 0 ? far : 1] };
		const isLaid = ribbons?.lay(
			{ all, shown, time: present, steps: stepsAt(present, which, far, now) },
			{ scene: textures[2], under: textures[3], size: [wide, high] },
			{
				...told,
				arrived,
				turn: { by: 1, values: [present * Math.PI * 2] },
				...sizedOf(wide, high),
			},
		);

		if (isLaid) {
			// And so has what lies under ribbons.
			arrived = { ...arrived, values: [1] };
		}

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
				turn: { by: 1, values: [present * Math.PI * 2] },
				...sizeOf(wide, high),
			});
			gl.drawArrays(gl.TRIANGLES, 0, 3);
			gl.activeTexture(gl.TEXTURE0 + litPicture);
			gl.generateMipmap(gl.TEXTURE_2D);
			// What lamps light has both of them in it already.
			arrived = { ...arrived, values: [1] };
		}

		const lit = lamps ? litPicture : 2;
		const seen = overs?.lay(
			lit,
			{ ...finishTold, arrived, turn: { by: 1, values: [present * Math.PI * 2] } },
			[wide, high],
			sizeOf,
		);

		if (seen !== undefined && seen !== lit) {
			arrived = { ...arrived, values: [1] };
		}

		gl.bindFramebuffer(gl.FRAMEBUFFER, null);
		gl.viewport(0, 0, width, height);
		use(finish);
		// The one that's leaving has its own till halfway, where the next one's comes.
		const after = (shown.which + 1) % all.length;
		const mapOf = !all[after].map || (shown.by < 0.5 && all[shown.which].map) ? shown.which : after;
		const isThere = mapSizes[mapOf][0] > 0;
		tell(finish, {
			...finishTold,
			turn: { by: 1, values: [present * Math.PI * 2] },
			...(isThere ? {} : { pattern: { by: 4 as const, values: [0, 0, 1, 0] } }),
			cells: { by: "whole", values: [firstMap + mapOf] },
			cellsSize: { by: 2, values: mapSizes[mapOf] },
			...sizeOf(width, height),
			scene: { by: "whole", values: [seen ?? lit] },
			arrived,
			gaze: { by: 2, values: gazeOf(present).map((value, i) => within(value + gaze[i])) },
		});
		gl.drawArrays(gl.TRIANGLES, 0, 3);
	};
	requestAnimationFrame(draw);
};
