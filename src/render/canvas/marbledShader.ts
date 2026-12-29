import { HOLLOW_LINE } from "#/doc/look/marbled/inkAt";
import {
	BLUNT,
	FELT,
	INK_NUMBERS,
	INK_STEP,
	LEFT_AT_END,
	packInk,
	sheetOf,
	type TInkSheet,
} from "#/doc/look/marbled/packInk";
import type { TMarbledPaint } from "#/doc/schema/marbled";
import { applyMatrix, invert, multiply, scaleOf, type TMatrix, type TVec } from "#/lib/math";

import { spareCanvas } from "./context";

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

const STEPS = `#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D steps;

const float TAU = 6.283185307179586;
const int WIDE = ${TEXELS_WIDE};

vec4 numbersAt(int i) {
	return texelFetch(steps, ivec2(i % WIDE, i / WIDE), 0);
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
	float pushed = two.z * exp((blunt - far) / c);
	float end = two.z * ${LEFT_AT_END.toFixed(8)};
	float g = pushed - end * (1.0 + ${FELT.toFixed(4)} - far / c);
	float k = (end - pushed) / (c * far);
	float fade = (pushed / (c * c) - k) / (far * far);
	float ka = fade * ahead;
	float kb = fade * aside;
	float fa = k * ahead + ka * aside * aside;
	float fb = k * aside + kb * aside * aside + 2.0 * k * aside;
	float sa = -(ka * ahead * aside + k * aside);
	float sb = -(kb * ahead * aside + k * ahead);
	mat2 turned = mat2(m.x, m.y, -m.y, m.x);
	at += turned * vec2(g + k * aside * aside, -k * ahead * aside);
	moves = (mat2(1.0) + turned * mat2(fa, sa, fb, sb) * transpose(turned)) * moves;
}
`;

/**
 * Where ink on a coarse net of places came from before it was stirred, and how it moved there.
 * That changes smoothly, so what's between them is as good as worked out: a small part of the work.
 */
const NET = `${STEPS}
uniform int count;
uniform vec2 netFrom;
uniform float netStep;
layout(location = 0) out vec4 came;
layout(location = 1) out vec4 moved;

void main() {
	vec2 at = netFrom + floor(gl_FragCoord.xy) * netStep;
	mat2 moves = mat2(1.0);
	for (int step = 0; step < count; step++) {
		vec4 one = numbersAt(step * 2);
		vec4 two = numbersAt(step * 2 + 1);
		if (int(one.x) != ${INK_STEP.passOver}) {
			undoStep(one, two, at, moves);
		} else if (distance(at, one.yz) > one.w) {
			step += int(two.x);
		}
	}
	came = vec4(at, 0.0, 0.0);
	moved = vec4(moves[0], moves[1]);
}`;

const INK = `${STEPS}
uniform int count;
/** The steps the net has been taken back through already, and the net itself. */
uniform int stirred;
uniform highp sampler2D netCame;
uniform highp sampler2D netMoved;
uniform vec2 netFrom;
uniform float netStep;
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
/** How many times further apart a pixel's two sides lay on the water before it was combed. */
float maxStretch = 0.0;
/** So far apart that ink is drawn out thinner than a pixel, or near it: the closer it's seen, the less there is. */
const float STREAKED = 1.0 / 64.0;
/** Whether an edge with light on one side and shade on the other runs through the pixel. */
bool isOnLitEdge = false;
out vec4 color;

/** How near the pixel's middle is to an edge of ink: only there does it matter how many places are looked at. */
float nearest = 1e9;

const float SLIPS = 0.5;

/**
 * Takes a place back through all the stirring, from the four places of the net round it.
 * False where ink was drawn out so thin that it changes too fast for the net to follow.
 */
bool undoStirring(inout vec2 at, inout mat2 moves) {
	vec2 place = (at - netFrom) / netStep;
	vec2 cell = floor(place);
	vec2 t = place - cell;
	ivec2 i = ivec2(cell);
	vec2 u = 1.0 - t;
	// Curves that go through each place of the net the way the ink does there (Hermite's).
	vec2 near0 = (1.0 + 2.0 * t) * u * u;
	vec2 near1 = t * t * (3.0 - 2.0 * t);
	vec2 along0 = t * u * u;
	vec2 along1 = -t * t * u;
	vec2 slope = 6.0 * t * u;
	vec2 bend0 = u * (1.0 - 3.0 * t);
	vec2 bend1 = t * (3.0 * t - 2.0);
	vec2 sum = vec2(0.0);
	vec2 byX = vec2(0.0);
	vec2 byY = vec2(0.0);
	vec2 cameTo[4];
	mat2 movedBy[4];
	for (int k = 0; k < 4; k++) {
		ivec2 corner = ivec2(k & 1, k >> 1);
		bvec2 far = equal(corner, ivec2(1));
		vec2 came = texelFetch(netCame, i + corner, 0).xy;
		vec4 moved = texelFetch(netMoved, i + corner, 0) * netStep;
		cameTo[k] = came;
		movedBy[k] = mat2(moved.xy, moved.zw);
		vec2 h = mix(near0, near1, far);
		vec2 g = mix(along0, along1, far);
		vec2 dh = mix(-slope, slope, far);
		vec2 dg = mix(bend0, bend1, far);
		sum += came * h.x * h.y + moved.xy * g.x * h.y + moved.zw * h.x * g.y;
		byX += came * dh.x * h.y + moved.xy * dg.x * h.y + moved.zw * dh.x * g.y;
		byY += came * h.x * dh.y + moved.xy * g.x * dh.y + moved.zw * h.x * dg.y;
	}
	mat2 between = mat2(byX, byY);
	// How far off the places across from each other are from what each says of the way to the other.
	vec2 slip = cameTo[3] - cameTo[0] - (movedBy[0] + movedBy[3]) * vec2(0.5);
	vec2 cross = cameTo[2] - cameTo[1] - (movedBy[1] + movedBy[2]) * vec2(-0.5, 0.5);
	float stretched = max(length(between[0]), length(between[1])) / netStep;
	if (max(length(slip), length(cross)) > SLIPS * pixelSize * max(stretched, 1.0)) {
		return false;
	}
	at = sum;
	moves = between / netStep * moves;
	return true;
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
	int first = stirred > 0 && undoStirring(at, moves) ? stirred : 0;
	for (int step = first; step < count && left > 0.004; step++) {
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
				nearest = min(nearest, off);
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
		nearest = min(nearest, one.w < 0.0 && isIn ? abs(off - ${HOLLOW_LINE}) : off);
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
	vec4 sum = inkOnSheet((toSheet * vec3(pixel, 1.0)).xy);
	// Streaks finer than a pixel show as dots unless they're looked at in many places, and lit edges as steps.
	bool isFine = maxStretch * pixelSize > STREAKED || (isOnLitEdge && taps < 4);
	bool isPlain = nearest > pixelSize && !isFine && slices.y == 0.0;
	int looks = taps == 1 || isPlain ? 1 : taps;
	if (looks > 1) {
		// Places spread out in a pixel, so an edge at any angle is smooth.
		sum = vec4(0.0);
		for (int i = 0; i < looks; i++) {
			vec2 off = vec2(
				(float(i) + 0.5) / float(looks) - 0.5,
				fract((float(i) + 0.5) * 0.618034) - 0.5
			);
			sum += inkOnSheet((toSheet * vec3(pixel + off, 1.0)).xy);
		}
	}
	int more = isFine && !isRough ? 3 * taps : 0;
	for (int i = 0; i < more; i++) {
		vec2 off = fract((float(i) + 0.5) * vec2(0.7548777, 0.5698403)) - 0.5;
		sum += inkOnSheet((toSheet * vec3(pixel + off, 1.0)).xy);
	}
	color = sum / float(looks + more);
}`;

type TNumberAt = (name: string) => WebGLUniformLocation | null;

interface INet {
	program: WebGLProgram;
	at: TNumberAt;
	frame: WebGLFramebuffer | null;
	textures: (WebGLTexture | null)[];
	/** How large its textures are, and what's on them. */
	size: [number, number];
	drawn: { steps: Float32Array; key: string } | null;
}

interface IBench {
	canvas: HTMLCanvasElement;
	gl: WebGL2RenderingContext;
	program: WebGLProgram;
	/** Null where the browser can't keep such numbers: every pixel is then taken back all the way. */
	net: INet | null;
	/** The browser has no graphics card to draw with, and works it out itself. */
	isWithoutCard: boolean;
	at: TNumberAt;
	largest: number;
	/** The steps the graphics card holds now, and the picture that's on the canvas. */
	steps: Float32Array | null;
	drawn: { paint: TMarbledPaint; key: string } | null;
	/** Told once the graphics card is done with the last picture. */
	done: WebGLSync | null;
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

const drawWith = (gl: WebGL2RenderingContext, program: WebGLProgram) => {
	// biome-ignore lint/correctness/useHookAtTopLevel: it is no hook of React's.
	gl.useProgram(program);
};

const programOf = (gl: WebGL2RenderingContext, text: string): WebGLProgram | null => {
	const program = gl.createProgram();

	for (const [kind, source] of [
		[gl.VERTEX_SHADER, WHOLE],
		[gl.FRAGMENT_SHADER, text],
	] as const) {
		const shader = gl.createShader(kind);

		if (!shader) {
			return null;
		}

		gl.shaderSource(shader, source);
		gl.compileShader(shader);
		gl.attachShader(program, shader);
	}

	gl.linkProgram(program);

	return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
};

const numbersOf = (gl: WebGL2RenderingContext, program: WebGLProgram): TNumberAt => {
	const known = new Map<string, WebGLUniformLocation | null>();

	return (name) => {
		if (!known.has(name)) {
			known.set(name, gl.getUniformLocation(program, name));
		}

		return known.get(name) ?? null;
	};
};

/** A texture of numbers, looked up one by one, which stays where it's put. */
const numbersTexture = (gl: WebGL2RenderingContext, unit: number) => {
	const texture = gl.createTexture();
	gl.activeTexture(gl.TEXTURE0 + unit);
	gl.bindTexture(gl.TEXTURE_2D, texture);

	for (const way of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) {
		gl.texParameteri(gl.TEXTURE_2D, way, gl.NEAREST);
	}

	for (const way of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) {
		gl.texParameteri(gl.TEXTURE_2D, way, gl.CLAMP_TO_EDGE);
	}

	return texture;
};

const newNet = (gl: WebGL2RenderingContext): INet | null => {
	const program = gl.getExtension("EXT_color_buffer_float") && programOf(gl, NET);

	if (!program) {
		return null;
	}

	return {
		program,
		at: numbersOf(gl, program),
		frame: gl.createFramebuffer(),
		textures: [1, 2].map((unit) => numbersTexture(gl, unit)),
		size: [0, 0],
		drawn: null,
	};
};

const newBench = (): IBench | null => {
	const card = glOf(true);
	const { canvas, gl } = card.gl ? card : glOf(false);
	const isWithoutCard = !card.gl || SLOW_CARDS.test(nameOfCard(gl));
	const program = gl && programOf(gl, INK);

	if (!gl || !program) {
		return null;
	}

	numbersTexture(gl, 0);
	const net = newNet(gl);
	const at = numbersOf(gl, program);
	gl.activeTexture(gl.TEXTURE0);
	drawWith(gl, program);
	gl.uniform1i(at("netCame"), 1);
	gl.uniform1i(at("netMoved"), 2);
	gl.disable(gl.BLEND);

	return {
		...{ canvas, gl, program, net, isWithoutCard, at },
		largest: Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), 4096),
		steps: null,
		drawn: null,
		done: null,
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
/**
 * How many places in a pixel are looked at while it plays. It's the same on every card, however slow:
 * a look that comes and goes is seen at once, and fewer frames hardly are.
 */
const LOOKS_WHILE_PLAYING = 2;

/** `quick` while it changes, `shown` once it rests on the page, `full` in a file. */
export type TInkCare = "quick" | "shown" | "full";

let care: TInkCare = "full";
/** How many of the pixels each way a sheet is drawn with: all, but where it plays without a card. */
export const finenessNow = () =>
	care === "quick" && bench?.isWithoutCard ? FINENESS_WITHOUT_CARD : 1;

/** Has sheets drawn with so much care until it's told otherwise. */
export const drawWithCare = (now: TInkCare) => {
	care = now;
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

/** So many pixels lie between two places of the net, and so far apart they are at most, of a unit. */
const NET_PIXELS = 3;
const NET_WIDEST = 1 / 160;
const NET_MOST = 1024;

/** How many of the first steps only move ink, and smoothly: a comb's teeth are too sharp for the net. */
const stirringIn = ({ numbers, count }: ReturnType<typeof packInk>) => {
	let first = 0;

	while (first < count && SMOOTH.has(numbers[first * INK_NUMBERS])) {
		first += 1;
	}

	return first;
};

const SMOOTH: Set<number> = new Set([
	INK_STEP.ripple,
	INK_STEP.swirl,
	INK_STEP.push,
	INK_STEP.passOver,
]);
/** So few steps are done as soon for each pixel. */
const WORTH_A_NET = 6;

/** Which part of the sheet is looked at, on the half that isn't a mirror picture where it's folded. */
const partSeen = (toSheet: TMatrix, width: number, height: number, sheet: TInkSheet) => {
	const corners = [
		[0, 0],
		[width, 0],
		[0, height],
		[width, height],
	].map((corner) => applyMatrix(toSheet, corner as TVec));

	return ([0, 1] as const).map((way) => {
		const half = sheet.half[way];

		if (sheet.folds[way] > 0 || (way === 0 && sheet.slices[1] > 0)) {
			return [-half, half];
		}

		const all = corners.map((corner) => corner[way]);

		return [Math.max(Math.min(...all), -half), Math.min(Math.max(...all), half)];
	});
};

/** Has the net drawn, and tells the ink where it is; gives how many steps that saves each pixel. */
const castNet = (
	{ gl, net, at, program }: IBench,
	packed: ReturnType<typeof packInk>,
	seen: number[][],
	pixelSize: number,
) => {
	const stirred = stirringIn(packed);

	if (!net || stirred < WORTH_A_NET) {
		return 0;
	}

	const [across, down] = seen.map(([from, to]) => Math.max(to - from, 0));
	const step = Math.max(
		Math.min(pixelSize * NET_PIXELS, NET_WIDEST),
		Math.max(across, down) / (NET_MOST - 4),
	);
	const from = seen.map(([least]) => least - step);
	const [width, height] = [across, down].map((long) => Math.ceil(long / step) + 4);
	const key = [step, ...from, width, height].join();

	if (net.drawn?.steps !== packed.numbers || net.drawn.key !== key) {
		gl.bindFramebuffer(gl.FRAMEBUFFER, net.frame);

		if (net.size[0] < width || net.size[1] < height) {
			net.size = [Math.max(net.size[0], width), Math.max(net.size[1], height)];

			for (const [i, texture] of net.textures.entries()) {
				gl.activeTexture(gl.TEXTURE1 + i);
				gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, ...net.size, 0, gl.RGBA, gl.FLOAT, null);
				const place = gl.COLOR_ATTACHMENT0 + i;
				gl.framebufferTexture2D(gl.FRAMEBUFFER, place, gl.TEXTURE_2D, texture, 0);
			}

			gl.activeTexture(gl.TEXTURE0);
			gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);

			if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
				gl.bindFramebuffer(gl.FRAMEBUFFER, null);
				net.size = [0, 0];

				return 0;
			}
		}

		drawWith(gl, net.program);
		gl.uniform1i(net.at("count"), stirred);
		gl.uniform2f(net.at("netFrom"), from[0], from[1]);
		gl.uniform1f(net.at("netStep"), step);
		gl.viewport(0, 0, width, height);
		gl.disable(gl.SCISSOR_TEST);
		gl.drawArrays(gl.TRIANGLES, 0, 3);
		gl.flush();
		gl.bindFramebuffer(gl.FRAMEBUFFER, null);
		drawWith(gl, program);
		net.drawn = { steps: packed.numbers, key };
	}

	gl.uniform2f(at("netFrom"), from[0], from[1]);
	gl.uniform1f(at("netStep"), step);

	return stirred;
};

/**
 * Whether the graphics card is still at the frame before of the same sheet, which then shows a little longer.
 * Frames asked for faster than they're drawn pile up, until a phone closes the page.
 */
const isBusyWith = ({ gl, done, drawn, isWithoutCard }: IBench, paint: TMarbledPaint) => {
	const isSameSheet =
		drawn?.paint.look.seed === paint.look.seed &&
		drawn.paint.steps.length === paint.steps.length &&
		drawn.paint.waterColor === paint.waterColor;

	return (
		isSameSheet &&
		!isWithoutCard &&
		done !== null &&
		gl.getSyncParameter(done, gl.SYNC_STATUS) === gl.UNSIGNALED
	);
};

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

	if (care === "quick" && has.drawn?.key === key && isBusyWith(has, paint)) {
		return canvas;
	}

	const packed = packInk(paint);
	const { numbers, count } = packed;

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
	const pixelSize = Math.max(scaleOf(toSheet), 1e-5);
	const stirred = castNet(has, packed, partSeen(toSheet, width, height, sheet), pixelSize);
	gl.uniform1i(at("stirred"), stirred);
	const left = Math.max(count - stirred, 1);
	const work = left * width * height;
	const [worth, least] = worthNow(has.isWithoutCard);
	const taps =
		care === "quick" && !has.isWithoutCard
			? LOOKS_WHILE_PLAYING
			: ([16, 8, 4, 2].find((one) => one <= least || work * one < worth) ?? 1);
	gl.uniform1i(at("isRough"), Number(care === "quick" && has.isWithoutCard));
	gl.uniform1i(at("count"), count);
	gl.uniform1f(at("high"), canvas.height);
	gl.uniformMatrix3fv(at("toSheet"), false, asMat3(toSheet));
	gl.uniform1f(at("pixelSize"), pixelSize);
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
	const rows = Math.max(Math.floor(WORK_AT_ONCE / Math.max(left * width * taps * 4, 1)), 16);

	for (let y = 0; y < height; y += rows) {
		gl.scissor(0, canvas.height - Math.min(y + rows, height), width, Math.min(rows, height - y));
		gl.drawArrays(gl.TRIANGLES, 0, 3);
		gl.flush();
	}

	if (gl.isContextLost()) {
		return null;
	}

	gl.deleteSync(has.done);
	has.done = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
	gl.flush();
	has.drawn = { paint, key };

	return canvas;
};
