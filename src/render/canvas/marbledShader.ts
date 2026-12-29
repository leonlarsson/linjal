import { HOLLOW_LINE } from "#/doc/look/marbled/inkAt";
import { BLUNT, FELT, INK_STEP, packInk, sheetOf } from "#/doc/look/marbled/packInk";
import type { TMarbledPaint } from "#/doc/schema/marbled";
import { invert, multiply, scaleOf, type TMatrix } from "#/lib/math";

import { spareCanvas } from "./context";
import { type IInkLevel, newInkPace } from "./inkPace";

/**
 * A marbled sheet drawn by the graphics card, each pixel taken back to the drop its ink came from.
 * `doc/look/marbled/inkAt.ts` does the very same for one place: a change to one is made to both.
 */

const WHOLE = `#version 300 es
void main() {
	vec2 corner = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
	gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

const TEXELS_WIDE = 512;

const INK = `#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D steps;
uniform int count;
uniform float high;
uniform mat3 toSheet;
uniform float pixelSize;
uniform vec2 halfSize;
uniform vec4 water;
uniform vec2 folds;
uniform vec2 slices;
uniform float bleed;
uniform vec2 rimLook;
uniform vec2 relief;
uniform vec2 light;
uniform float thinning;
uniform vec2 uneven;
uniform int seed;
uniform int taps;
uniform bool isRough;
/** How far apart a pixel's two sides lay on the water before it was combed, in pixels. */
float maxStretch = 0.0;
const float STREAKED = 10.0;
/** Whether an edge with light on one side and shade on the other runs through the pixel. */
bool isOnLitEdge = false;
out vec4 color;

const float TAU = 6.283185307179586;
const int WIDE = ${TEXELS_WIDE};

vec4 numbersAt(int i) {
	return texelFetch(steps, ivec2(i % WIDE, i / WIDE), 0);
}

float mixedUp(int x, int y, int s) {
	uint h = uint(x) * 374761393u + uint(y) * 668265263u + uint(s) * 2147483647u;
	h = (h ^ (h >> 13u)) * 1274126177u;
	return float((h ^ (h >> 16u)) >> 8u) / 16777216.0;
}

float patchAt(vec2 p, int s) {
	vec2 cell = floor(p);
	vec2 t = p - cell;
	t = t * t * (3.0 - 2.0 * t);
	ivec2 i = ivec2(cell);
	return mix(
		mix(mixedUp(i.x, i.y, s), mixedUp(i.x + 1, i.y, s), t.x),
		mix(mixedUp(i.x, i.y + 1, s), mixedUp(i.x + 1, i.y + 1, s), t.x),
		t.y
	);
}

float unevenAt(vec2 p) {
	float sum = 0.0;
	float share = 0.5;
	for (int k = 0; k < 5; k++) {
		sum += patchAt(p, seed + k) * share;
		p = vec2(p.x * 0.8 - p.y * 0.6, p.x * 0.6 + p.y * 0.8) * 2.1 + vec2(3.7, 1.3);
		share *= 0.5;
	}
	return sum / 0.96875;
}

/** Takes a place back through a step that isn't a drop, and how it moves with it. */
void undoStep(vec4 one, vec4 two, inout vec2 at, inout mat2 moves) {
	int kind = int(one.x);
	vec2 a = one.yz;
	float c = one.w;
	if (kind == ${INK_STEP.ripple} || kind == ${INK_STEP.comb}) {
		float across = a.x * at.y - a.y * at.x;
		float by;
		float slope;
		if (kind == ${INK_STEP.ripple}) {
			float turn = TAU * fract(across / two.x + two.y);
			by = c * sin(turn);
			slope = c * TAU / two.x * cos(turn);
		} else {
			float h = (fract((across - two.x) / c) - 0.5) * 2.0;
			float grip = two.z;
			if (grip < 0.02) {
				by = two.y * (h * h - 0.5);
				slope = two.y * 4.0 * h / c;
			} else {
				float most = cosh(grip) - 1.0;
				by = two.y * ((cosh(grip * h) - 1.0) / most - 0.5);
				slope = two.y * 2.0 * grip * sinh(grip * h) / most / c;
			}
		}
		at += a * by;
		moves = mat2(
			1.0 - a.x * a.y * slope, -a.y * a.y * slope,
			a.x * a.x * slope, 1.0 + a.x * a.y * slope
		) * moves;
		return;
	}
	vec2 p = at - a;
	if (kind == ${INK_STEP.swirl}) {
		float far = length(p);
		if (far >= c) {
			return;
		}
		float left = 1.0 - far / c;
		float angle = two.x * left * left;
		float co = cos(angle);
		float si = sin(angle);
		vec2 q = vec2(p.x * co - p.y * si, p.x * si + p.y * co);
		float change = far > 1e-6 ? -2.0 * two.x * left / (c * far) : 0.0;
		at = a + q;
		moves = mat2(
			co - q.y * change * p.x, si + q.x * change * p.x,
			-si - q.y * change * p.y, co + q.x * change * p.y
		) * moves;
		return;
	}
	float blunt = c * ${BLUNT.toFixed(4)};
	float far = sqrt(dot(p, p) + blunt * blunt);
	if (far > c * ${FELT.toFixed(4)}) {
		return;
	}
	vec2 m = two.xy;
	float ahead = dot(m, p);
	float aside = m.x * p.y - m.y * p.x;
	float g = two.z * exp((blunt - far) / c);
	float k = -g / (c * far);
	float fade = -(1.0 / c + 1.0 / far) / far;
	float ka = k * fade * ahead;
	float kb = k * fade * aside;
	float fa = k * ahead + ka * aside * aside;
	float fb = k * aside + kb * aside * aside + 2.0 * k * aside;
	float sa = -(ka * ahead * aside + k * aside);
	float sb = -(kb * ahead * aside + k * ahead);
	mat2 turned = mat2(m.x, m.y, -m.y, m.x);
	at += turned * vec2(g + k * aside * aside, -k * ahead * aside);
	moves = (mat2(1.0) + turned * mat2(fa, sa, fb, sb) * transpose(turned)) * moves;
}

vec4 inkOnSheet(vec2 start) {
	float x = start.x;
	if (slices.y > 0.0) {
		int strip = int(floor(clamp((start.y / halfSize.y + 1.0) * 0.5, 0.0, 0.99999) * slices.y));
		x += (mixedUp(strip, 7, seed) - 0.5) * 2.0 * slices.x;
		if (abs(x) > halfSize.x) {
			x = sign(x) * (2.0 * halfSize.x - abs(x));
		}
	}
	vec2 over = vec2(folds.x > 0.0 && x > 0.0 ? -1.0 : 1.0, folds.y > 0.0 && start.y > 0.0 ? -1.0 : 1.0);
	vec2 at = vec2(x, start.y) * over;
	mat2 moves = mat2(over.x, 0.0, 0.0, over.y);
	float wide = pixelSize + bleed;
	vec4 sum = vec4(0.0);
	float left = 1.0;
	float rim = 1.0;
	float lit = 0.0;
	float stretch = 1.0;
	for (int step = 0; step < count && left > 0.004; step++) {
		vec4 one = numbersAt(step * 2);
		int kind = int(one.x);
		if (kind != ${INK_STEP.drop}) {
			vec4 two = numbersAt(step * 2 + 1);
			if (kind == ${INK_STEP.passOver}) {
				if (distance(at, one.yz) > one.w) {
					step += int(two.x);
				}
				continue;
			}
			if (kind == ${INK_STEP.band}) {
				vec2 normal = vec2(-sin(one.y), cos(one.y));
				float across = dot(normal, at) - one.z;
				vec2 grows = (across < 0.0 ? -1.0 : 1.0) * (normal * moves);
				float steep = max(length(grows), 1e-7);
				float deep = abs(across) - one.w;
				float off = abs(deep) / steep;
				if (rimLook.x > 0.0) {
					rim *= 1.0 - exp(-off / rimLook.y);
				}
				if (relief.x > 0.0) {
					isOnLitEdge = isOnLitEdge || off < pixelSize;
					lit -= (deep <= 0.0 ? -1.0 : 1.0) * dot(grows, light) / steep * exp(-off / relief.y);
				}
				float shows = 0.0;
				if (deep <= 0.0) {
					shows = 1.0;
					stretch = sqrt((dot(moves[0], moves[0]) + dot(moves[1], moves[1])) * 0.5);
				} else if (off < wide) {
					shows = 1.0 - off / wide;
					if (bleed > 0.0) {
						shows *= shows;
					}
				}
				sum += vec4(two.rgb * two.a, two.a) * left * shows;
				left *= 1.0 - shows;
				continue;
			}
			undoStep(one, two, at, moves);
			continue;
		}
		vec2 p = at - one.yz;
		float radius = abs(one.w);
		float far = max(length(p), 1e-7);
		vec2 u = p / far;
		vec2 grows = u * moves;
		float steep = max(length(grows), 1e-7);
		float off = abs(far - radius) / steep;
		bool isIn = far <= radius;
		if (rimLook.x > 0.0) {
			rim *= 1.0 - exp(-off / rimLook.y);
		}
		if (relief.x > 0.0) {
			isOnLitEdge = isOnLitEdge || off < pixelSize;
			lit -= (isIn ? -1.0 : 1.0) * dot(grows, light) / steep * exp(-off / relief.y);
		}
		if (isIn) {
			stretch = sqrt((dot(moves[0], moves[0]) + dot(moves[1], moves[1])) * 0.5);
			float shows = one.w < 0.0 ? clamp((${HOLLOW_LINE} - off) / pixelSize + 0.5, 0.0, 1.0) : 1.0;
			vec4 ink = numbersAt(step * 2 + 1);
			sum += vec4(ink.rgb * ink.a, ink.a) * left * shows;
			left *= 1.0 - shows;
			break;
		}
		if (off < wide) {
			float cover = 1.0 - off / wide;
			if (bleed > 0.0) {
				cover *= cover;
			}
			if (one.w < 0.0) {
				cover *= clamp(1.0 - bleed * 40.0, 0.0, 1.0);
			}
			vec4 ink = numbersAt(step * 2 + 1);
			sum += vec4(ink.rgb * ink.a, ink.a) * left * cover;
			left *= 1.0 - cover;
		}
		float share = radius * radius / (far * far);
		float kept = max(sqrt(1.0 - share), 1e-4);
		at = one.yz + p * kept;
		moves = moves * kept + outerProduct(p * (share / kept / far), grows);
	}
	maxStretch = max(maxStretch, sqrt((dot(moves[0], moves[0]) + dot(moves[1], moves[1])) * 0.5));
	sum += vec4(water.rgb * water.a, water.a) * left;
	float ink = 1.0 - left;
	sum.rgb = mix(sum.rgb, water.rgb * sum.a, thinning * ink * (1.0 - 1.0 / pow(max(stretch, 1.0), 0.7)) * 0.9);
	sum.rgb *= 1.0 - rimLook.x * (1.0 - rim) * 0.62;
	if (uneven.x > 0.0) {
		float took = unevenAt(start / uneven.y + 40.0);
		sum.rgb = mix(sum.rgb, water.rgb * sum.a, uneven.x * ink * clamp((took - 0.38) * 2.6, 0.0, 1.0) * 0.85);
	}
	float shade = clamp(lit, -1.0, 1.0) * relief.x;
	if (shade > 0.0) {
		sum.rgb += (sum.a - sum.rgb) * (0.34 * shade + 0.5 * pow(shade, 6.0));
	} else {
		sum.rgb *= 1.0 + shade * 0.5;
	}
	return sum;
}

void main() {
	vec2 pixel = vec2(gl_FragCoord.x, high - gl_FragCoord.y);
	vec4 sum = vec4(0.0);
	// Places spread out in a pixel, so an edge at any angle is smooth.
	for (int i = 0; i < taps; i++) {
		vec2 off = taps == 1 ? vec2(0.0) : vec2(
			(float(i) + 0.5) / float(taps) - 0.5,
			fract((float(i) + 0.5) * 0.618034) - 0.5
		);
		sum += inkOnSheet((toSheet * vec3(pixel + off, 1.0)).xy);
	}
	// Streaks finer than a pixel show as dots unless they're looked at in many places, and lit edges as steps.
	bool isFine = maxStretch > STREAKED || (isOnLitEdge && taps < 4);
	int more = isFine && !isRough ? 3 * taps : 0;
	for (int i = 0; i < more; i++) {
		vec2 off = fract((float(i) + 0.5) * vec2(0.7548777, 0.5698403)) - 0.5;
		sum += inkOnSheet((toSheet * vec3(pixel + off, 1.0)).xy);
	}
	color = sum / float(taps + more);
}`;

interface ITimer {
	TIME_ELAPSED_EXT: number;
	GPU_DISJOINT_EXT: number;
}

interface IBench {
	canvas: HTMLCanvasElement;
	gl: WebGL2RenderingContext;
	program: WebGLProgram;
	/** The browser has no graphics card to draw with, and works it out itself. */
	isWithoutCard: boolean;
	/** Tells how long the card takes; not every browser has it. */
	timer: ITimer | null;
	at: (name: string) => WebGLUniformLocation | null;
	largest: number;
	/** The steps the graphics card holds now, and the picture that's on the canvas. */
	steps: Float32Array | null;
	drawn: { paint: TMarbledPaint; key: string } | null;
}

/** Undefined until a sheet is first drawn, null where it can't be drawn so. */
let bench: IBench | null | undefined;
/** After this many times that the browser took it away, it's left at that. */
let chances = 3;

/** A browser asked to fail when it'd be slow says that there's no card, and then does as well without. */
const glOf = (failIfMajorPerformanceCaveat: boolean) => {
	const canvas = spareCanvas();
	const gl = canvas.getContext("webgl2", {
		antialias: false,
		depth: false,
		premultipliedAlpha: true,
		preserveDrawingBuffer: true,
		failIfMajorPerformanceCaveat,
	}) as WebGL2RenderingContext | null;

	return { canvas, gl };
};

/** What browsers call drawing without a graphics card, when they don't own up to it. */
const SLOW_CARDS = /swiftshader|llvmpipe|basic render|software/i;

const nameOfCard = (gl: WebGL2RenderingContext | null) => {
	const names = gl?.getExtension("WEBGL_debug_renderer_info");

	return names ? String(gl?.getParameter(names.UNMASKED_RENDERER_WEBGL)) : "";
};

const newBench = (): IBench | null => {
	const card = glOf(true);
	const { canvas, gl } = card.gl ? card : glOf(false);
	const isWithoutCard = !card.gl || SLOW_CARDS.test(nameOfCard(gl));
	const program = gl?.createProgram();

	if (!gl || !program) {
		return null;
	}

	for (const [kind, text] of [
		[gl.VERTEX_SHADER, WHOLE],
		[gl.FRAGMENT_SHADER, INK],
	] as const) {
		const shader = gl.createShader(kind);

		if (!shader) {
			return null;
		}

		gl.shaderSource(shader, text);
		gl.compileShader(shader);
		gl.attachShader(program, shader);
	}

	gl.linkProgram(program);

	if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
		return null;
	}

	gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());

	for (const way of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) {
		gl.texParameteri(gl.TEXTURE_2D, way, gl.NEAREST);
	}

	// biome-ignore lint/correctness/useHookAtTopLevel: it isn't a hook of React, only named like one.
	gl.useProgram(program);
	gl.disable(gl.BLEND);
	const timer = gl.getExtension("EXT_disjoint_timer_query_webgl2") as ITimer | null;
	const known = new Map<string, WebGLUniformLocation | null>();

	timed = [];
	unfinished = [];

	return {
		canvas,
		gl,
		program,
		isWithoutCard,
		timer,
		at: (name) => {
			if (!known.has(name)) {
				known.set(name, gl.getUniformLocation(program, name));
			}

			return known.get(name) ?? null;
		},
		largest: Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), 4096),
		steps: null,
		drawn: null,
	};
};

const benchNow = () => {
	if (bench?.gl.isContextLost()) {
		chances -= 1;
		bench = undefined;
	}

	if (bench === undefined) {
		bench = chances > 0 ? newBench() : null;
	}

	return bench;
};

/** The largest a sheet is drawn in one go; 0 where there's no graphics card to ask. */
export const largestMarbled = () => benchNow()?.largest ?? 0;

/** Steps times pixels the card is given at once: more, and a weak one would hold up the whole screen. */
const WORK_AT_ONCE = 4e8;
/** Past this a pixel is looked at in fewer places, so a very busy sheet still keeps up. */
const WORK_WORTH = 3e9;
/** Without a graphics card the processor works it out, some hundred times slower. */
const WORK_WITHOUT_CARD = 1e8;

/** However large an export is, its edges are smooth. */
const FEWEST_LOOKS = 4;

/** The share of the pixels each way that's drawn while it plays where there's no card. */
const FINENESS_WITHOUT_CARD = 0.35;
/** Where a browser doesn't tell how long a sheet took, a card is behind with so many older than so many ms. */
const [FRAMES_BEHIND, LONG_AGO] = [3, 24];
/** So many sheets are timed at once at most. */
const MOST_TIMED = 8;

/** `quick` while it changes, `shown` once it rests on the page, `full` in a file. */
export type TInkCare = "quick" | "shown" | "full";

let care: TInkCare = "full";
const pace = newInkPace();
/** The sheets that the card hasn't said it's done with. */
let timed: { query: WebGLQuery; level: IInkLevel }[] = [];
let unfinished: { sync: WebGLSync; since: number }[] = [];

/** How many of the pixels each way a sheet is drawn with: all, but where it plays on a slow card. */
export const finenessNow = () => {
	if (care !== "quick") {
		return 1;
	}

	return bench?.isWithoutCard ? FINENESS_WITHOUT_CARD : pace.levelNow().fineness;
};

/** Hands on how long the sheets took that the card is done with. */
const readTimes = (gl: WebGL2RenderingContext, timer: ITimer) => {
	const isTrue = !gl.getParameter(timer.GPU_DISJOINT_EXT);

	while (timed.length > 0 && gl.getQueryParameter(timed[0].query, gl.QUERY_RESULT_AVAILABLE)) {
		const [{ query, level }] = timed;
		timed = timed.slice(1);

		if (isTrue) {
			pace.add(gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6, level);
		}

		gl.deleteQuery(query);
	}
};

const forgetUnfinished = (gl: WebGL2RenderingContext) => {
	for (const { sync } of unfinished) {
		gl.deleteSync(sync);
	}

	unfinished = [];
};

/** Draws a sheet that plays, and sees how long the card takes, so the next are as fine as there's time for. */
const drawTimed = (has: IBench, level: IInkLevel, draw: () => void) => {
	const { gl, timer } = has;

	if (timer) {
		readTimes(gl, timer);
		const query = timed.length < MOST_TIMED ? gl.createQuery() : null;

		if (!query) {
			return draw();
		}

		gl.beginQuery(timer.TIME_ELAPSED_EXT, query);
		draw();
		gl.endQuery(timer.TIME_ELAPSED_EXT);
		timed = [...timed, { query, level }];

		return;
	}

	const now = performance.now();
	unfinished = unfinished.filter(({ sync }) => {
		const isDone = gl.getSyncParameter(sync, gl.SYNC_STATUS) === gl.SIGNALED;

		if (isDone) {
			gl.deleteSync(sync);
		}

		return !isDone;
	});

	if (unfinished.filter(({ since }) => now - since > LONG_AGO).length >= FRAMES_BEHIND) {
		pace.fallBehind();
		forgetUnfinished(gl);
	}

	draw();
	const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);

	if (sync) {
		unfinished = [...unfinished, { sync, since: now }];
	}
};

/** Has sheets drawn with so much care until it's told otherwise. */
export const drawWithCare = (now: TInkCare) => {
	care = now;

	// A card that couldn't be timed gets another chance each time a sheet rests.
	if (now === "shown" && bench && !bench.timer) {
		pace.startOver();
		forgetUnfinished(bench.gl);
	}
};

/** Whether it's a file that's drawn now, not something on the page. */
export const isForFile = () => care === "full";

/** How much work a sheet is worth, and how few looks a pixel can do with. */
const worthNow = (isWithoutCard: boolean) => {
	if (care === "full" || (care === "shown" && !isWithoutCard)) {
		return [WORK_WORTH, FEWEST_LOOKS];
	}

	return [WORK_WITHOUT_CARD, 1];
};

/** As a shader takes it, a column after the other. */
const asMat3 = ([a, b, c, d, e, f]: TMatrix) => new Float32Array([a, b, 0, c, d, 0, e, f, 1]);

/** A sheet on a canvas so large, `matrix` taking the page to its pixels; null where it can't be. */
export const marbledByShader = (
	paint: TMarbledPaint,
	matrix: TMatrix,
	width: number,
	height: number,
): HTMLCanvasElement | null => {
	const has = benchNow();

	if (!has || Math.max(width, height) > has.largest) {
		return null;
	}

	const { canvas, gl, at } = has;
	const key = [care, width, height, ...matrix].join();

	if (has.drawn?.paint === paint && has.drawn.key === key) {
		return canvas;
	}

	const { numbers, count } = packInk(paint);

	if (has.steps !== numbers) {
		const texels = numbers.length / 4;
		const rows = Math.max(Math.ceil(texels / TEXELS_WIDE), 1);
		const all = new Float32Array(rows * TEXELS_WIDE * 4);
		all.set(numbers);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, TEXELS_WIDE, rows, 0, gl.RGBA, gl.FLOAT, all);
		has.steps = numbers;
	}

	if (canvas.width < width || canvas.height < height) {
		canvas.width = Math.max(canvas.width, width);
		canvas.height = Math.max(canvas.height, height);
	}

	const sheet = sheetOf(paint);
	const { place, unit } = paint;
	const toSheet = multiply(
		[1 / unit, 0, 0, 1 / unit, -place[0] / unit, -place[1] / unit],
		invert(matrix),
	);
	const work = count * width * height;
	const [worth, least] = worthNow(has.isWithoutCard);
	const playing = care === "quick" && !has.isWithoutCard ? pace.levelNow() : null;
	const taps =
		playing?.looks ?? [16, 8, 4, 2].find((one) => one <= least || work * one < worth) ?? 1;
	gl.uniform1i(at("isRough"), Number(playing ? playing.fineness < 1 : least === 1));
	gl.uniform1i(at("count"), count);
	gl.uniform1f(at("high"), canvas.height);
	gl.uniformMatrix3fv(at("toSheet"), false, asMat3(toSheet));
	gl.uniform1f(at("pixelSize"), Math.max(scaleOf(toSheet), 1e-5));
	gl.uniform2f(at("halfSize"), ...sheet.half);
	gl.uniform4f(at("water"), ...(sheet.water as [number, number, number, number]));
	gl.uniform1f(at("bleed"), sheet.bleed);
	gl.uniform1f(at("thinning"), sheet.thinning);
	gl.uniform1i(at("seed"), sheet.seed);
	gl.uniform1i(at("taps"), taps);

	for (const [name, [x, y]] of [
		["folds", sheet.folds],
		["slices", sheet.slices],
		["rimLook", sheet.rim],
		["relief", sheet.relief],
		["light", sheet.light],
		["uneven", sheet.uneven],
	] as const) {
		gl.uniform2f(at(name), x, y);
	}

	gl.viewport(0, 0, canvas.width, canvas.height);
	gl.enable(gl.SCISSOR_TEST);
	const rows = Math.max(Math.floor(WORK_AT_ONCE / Math.max(count * width * taps, 1)), 16);

	const draw = () => {
		for (let y = 0; y < height; y += rows) {
			gl.scissor(0, canvas.height - Math.min(y + rows, height), width, Math.min(rows, height - y));
			gl.drawArrays(gl.TRIANGLES, 0, 3);
			gl.flush();
		}
	};

	if (playing) {
		drawTimed(has, playing, draw);
	} else {
		draw();
	}

	if (gl.isContextLost()) {
		return null;
	}

	has.drawn = { paint, key };

	return canvas;
};
