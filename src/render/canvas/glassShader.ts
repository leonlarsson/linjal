import type { IGlassPane } from "#/doc/finishes/finishGlass";
import { clearOf, SHADE_COLOR } from "#/doc/finishes/finishGlass";
import type { IRibWay } from "#/doc/finishes/glass/ribs";
import { parseColor } from "#/lib/color";
import { invert, multiply, scaleOf, type TMatrix } from "#/lib/math";

import type { IRect, TContext } from "./context";
import { cutNumberOf, GLASS_CUTS } from "./glassCutShader";

/**
 * Glass (`doc/finishes/finishGlass.ts`) drawn by the graphics card, in one go over the picture.
 * `drawGlass.ts` draws the same where there's no such thing, and `seenThrough()` says it in numbers.
 */

const WHOLE = `#version 300 es
void main() {
	vec2 corner = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
	gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

const BLUR = `#version 300 es
precision highp float;
uniform sampler2D picture;
uniform vec2 way;
uniform float spread;
out vec4 color;
void main() {
	vec2 size = vec2(textureSize(picture, 0));
	vec2 at = gl_FragCoord.xy / size;
	vec4 sum = texture(picture, at);
	float all = 1.0;
	int far = int(ceil(spread * 3.0));
	// Two places at a time: read between them, both come in their shares.
	for (int i = 1; i <= far; i += 2) {
		float near = exp(-0.5 * float(i * i) / (spread * spread));
		float next = exp(-0.5 * float((i + 1) * (i + 1)) / (spread * spread));
		float both = near + next;
		vec2 off = way * (float(i) + next / both) / size;
		sum += (texture(picture, at + off) + texture(picture, at - off)) * both;
		all += both * 2.0;
	}
	color = sum / all;
}`;

const GLASS = `#version 300 es
precision highp float;
uniform sampler2D sharp;
uniform sampler2D seen;
uniform highp sampler2D edges;
/** Where the first rib starts, how far all of them reach, how many they are and whether they're alike. */
uniform float first;
uniform float wide;
uniform int ribCount;
uniform bool isEven;
uniform vec2 size;
/** From pixels to the glass, from there to the picture as 0 to 1 each way, and on to its canvas. */
uniform mat3 toGlass;
uniform mat3 toBox;
uniform mat3 toSharp;
uniform mat3 toSeen;
uniform vec2 pane;
uniform vec3 bends;
uniform int shape;
uniform float shine;
uniform float shade;
uniform vec3 shadeColor;
uniform bool isSolid;
uniform bool isGlassOnly;
uniform int taps;
uniform int cut;
uniform vec2 cell;
uniform vec2 origin;
uniform float frost;
uniform float frostSize;
uniform float frostLight;
/** What brings a place on the glass back to where its specks are counted from. */
uniform vec2 frostFrom;
uniform vec2 swing;
uniform vec2 rings[8];
uniform int ringCount;
out vec4 color;
${GLASS_CUTS}

float seenAt(float u) {
	if (shape == 0) {
		return sin(u * 1.5707963) * 2.4;
	}
	if (shape == 1) {
		return u * 0.5 + sin(u * 3.1415927) * 0.8;
	}
	return u * 1.68;
}

vec4 lookUp(vec2 spot) {
	vec2 at = (toBox * vec3(spot, 1.0)).xy;
	// Past its edges the picture is seen mirrored.
	at = 1.0 - abs(1.0 - mod(at, 2.0));
	return texture(seen, (toSeen * vec3(at, 1.0)).xy);
}

/** A color by itself, where the picture is solid: a blur takes in some of the nothing round it. */
vec4 whole(vec4 one) {
	return isSolid ? vec4(one.rgb / max(one.a, 0.004), 1.0) : one;
}

vec4 through(vec2 pixel) {
	vec2 spot = (toGlass * vec3(pixel, 1.0)).xy;
	if (spot.x < pane.x || spot.x > pane.y) {
		if (isGlassOnly) {
			return vec4(0.0);
		}
		return whole(texture(sharp, (toSharp * vec3((toBox * vec3(spot, 1.0)).xy, 1.0)).xy));
	}
	vec2 stray = vec2(0.0);
	float glint = 0.0;
	if (frost > 0.0) {
		ivec2 speck = ivec2(floor((spot + frostFrom) / frostSize));
		stray = (vec2(thrown(speck.x, speck.y, 31, 5), thrown(speck.x, speck.y, 32, 5)) - 0.5) * frost;
		glint = (thrown(speck.x, speck.y, 33, 5) - 0.5) * frostLight;
	}
	vec2 way = vec2(1.0, 0.0);
	vec3 move;
	float shining;
	float shading;
	if (cut > 0) {
		Seen one = seenThroughCut(cut, (spot - origin) / cell);
		vec2 off = one.move * cell;
		float far = length(off);
		way = far > 0.0 ? off / far : way;
		move = far * bends;
		shining = one.shine;
		shading = one.shade;
	} else {
		float place = spot.x;
		if (ringCount > 0) {
			place = 1e9;
			for (int i = 0; i < ringCount; i++) {
				vec2 off = spot - rings[i];
				float far = length(off);
				if (far < place) {
					place = far;
					way = off / max(far, 1e-4);
				}
			}
		} else if (swing.x > 0.0) {
			float turn = (spot.y - origin.y) / swing.y * TAU;
			place -= swing.x * (sin(turn) + 0.35 * sin(turn * 2.3 + 1.7));
		}
		int last = ribCount - 1;
		float width = wide / float(last + 1);
		int rib = clamp(int((place - first) / width), 0, last);
		float from = first + float(rib) * width;
		if (!isEven) {
			for (int i = 0; i < 12 && rib > 0 && texelFetch(edges, ivec2(rib, 0), 0).r > place; i++) {
				rib--;
			}
			for (int i = 0; i < 12 && rib < last && texelFetch(edges, ivec2(rib + 1, 0), 0).r <= place; i++) {
				rib++;
			}
			from = texelFetch(edges, ivec2(rib, 0), 0).r;
			width = texelFetch(edges, ivec2(rib + 1, 0), 0).r - from;
		}
		float u = (place - from) / width * 2.0 - 1.0;
		move = width * (seenAt(u) - u * 0.5) * bends;
		shading = pow(abs(u), 7.0);
		float off = (u + 0.35) / 0.24;
		shining = exp(-off * off);
	}
	shining = max(shining, glint);
	shading = max(shading, -glint);
	spot += stray;
	vec4 made = whole(lookUp(spot + way * move.y));
	if (bends.x != bends.z) {
		vec4 red = whole(lookUp(spot + way * move.x));
		vec4 blue = whole(lookUp(spot + way * move.z));
		made = vec4(red.r, made.g, blue.b, max(made.a, max(red.a, blue.a)));
	}
	// Shade multiplies what's seen, and shine is laid over it, so black glass stays black.
	made.rgb *= mix(vec3(1.0), shadeColor, min(shading * shade, 1.0));
	made.rgb = mix(made.rgb, min(made.rgb * 2.0, vec3(made.a)), shining * shine);
	return made;
}

void main() {
	vec2 pixel = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y);
	vec4 sum = vec4(0.0);
	// Places in a pixel, no two in one row or column, so an edge at any angle is smooth.
	for (int i = 0; i < taps; i++) {
		vec2 off = taps == 1 ? vec2(0.0) : vec2(
			(float(i) + 0.5) / float(taps) - 0.5,
			(float((i * 2 + 1) % (taps + 1)) - 0.5 * float(taps + 1) + 0.5) / float(taps)
		);
		sum += through(pixel + off);
	}
	color = sum / float(taps);
}`;

const STRAIGHT: IRibWay = { reach: 0, long: 1, rings: [] };

const CUT_NUMBERS = [
	"phase",
	"variety",
	"edgeWidth",
	"rowShift",
	"pointedness",
	"facetCount",
	"rainAmount",
	"wind",
] as const;

const SHAPES: Record<IGlassPane["shape"], number> = { round: 0, wave: 1, flat: 2 };

interface IProgram {
	program: WebGLProgram;
	at: (name: string) => WebGLUniformLocation | null;
}

interface IBench {
	canvas: HTMLCanvasElement;
	gl: WebGL2RenderingContext;
	glass: IProgram;
	blur: IProgram;
	textures: Record<"sharp" | "small" | "half" | "seen" | "edges", WebGLTexture>;
	frame: WebGLFramebuffer;
	largest: number;
	/** What of the picture is in the textures now, so the same isn't sent again. */
	held: { source: HTMLCanvasElement; blur: number; isSharpToo: boolean } | null;
}

/** Undefined until glass is first drawn, null where it can't be drawn so. */
let bench: IBench | null | undefined;
/** After this many times that the browser took it away, it's left at that. */
let chances = 3;

const newBench = (canvas: HTMLCanvasElement): IBench | null => {
	const gl = canvas.getContext("webgl2", {
		antialias: false,
		depth: false,
		premultipliedAlpha: true,
	});

	if (!gl) {
		return null;
	}

	const programOf = (fragment: string): IProgram | null => {
		const program = gl.createProgram();

		for (const [kind, text] of [
			[gl.VERTEX_SHADER, WHOLE],
			[gl.FRAGMENT_SHADER, fragment],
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

		const known = new Map<string, WebGLUniformLocation | null>();

		return {
			program,
			at: (name) => {
				if (!known.has(name)) {
					known.set(name, gl.getUniformLocation(program, name));
				}

				return known.get(name) ?? null;
			},
		};
	};
	const textureOf = (filter: number) => {
		const texture = gl.createTexture();
		gl.bindTexture(gl.TEXTURE_2D, texture);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

		return texture;
	};
	const [glass, blur] = [programOf(GLASS), programOf(BLUR)];

	if (!glass || !blur) {
		return null;
	}

	gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);

	return {
		canvas,
		gl,
		glass,
		blur,
		textures: {
			sharp: textureOf(gl.LINEAR),
			small: textureOf(gl.LINEAR),
			half: textureOf(gl.LINEAR),
			seen: textureOf(gl.LINEAR),
			edges: textureOf(gl.NEAREST),
		},
		frame: gl.createFramebuffer(),
		largest: Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), 8192),
		held: null,
	};
};

const benchNow = (canvasOf: () => HTMLCanvasElement) => {
	if (bench?.gl.isContextLost()) {
		chances -= 1;
		bench = undefined;
	}

	if (bench === undefined) {
		bench = chances > 0 ? newBench(canvasOf()) : null;
	}

	return bench;
};

/** As a shader takes it, a column after the other. */
const asMat3 = ([a, b, c, d, e, f]: TMatrix) => new Float32Array([a, b, 0, c, d, 0, e, f, 1]);

export interface ISeenBehind {
	source: HTMLCanvasElement;
	shrink: number;
	isSame: boolean;
	rect: IRect;
	view: TMatrix;
}

/** Draws what's seen through a pane; false where the graphics card can't, and then nothing is drawn. */
export const drawByShader = (
	ctx: TContext,
	pane: IGlassPane,
	{ source, shrink: drawnSmaller, isSame, rect, view }: ISeenBehind,
	/** A canvas to draw on, and one the picture is made smaller on before it's blurred. */
	{ canvasOf, smallOf }: { canvasOf: () => HTMLCanvasElement; smallOf: () => HTMLCanvasElement },
): boolean => {
	const [left, top] = [Math.max(rect.x, 0), Math.max(rect.y, 0)];
	const width = Math.ceil(Math.min(rect.x + rect.width, ctx.canvas.width) - left);
	const height = Math.ceil(Math.min(rect.y + rect.height, ctx.canvas.height) - top);

	if (width <= 0 || height <= 0) {
		return true;
	}

	const has = benchNow(canvasOf);

	if (!has || Math.max(width, height, source.width, source.height) > has.largest) {
		return false;
	}

	const { canvas, gl, glass, blur, textures, frame } = has;
	const spread = ((pane.blur / 2) * scaleOf(view)) / drawnSmaller;
	const isBlurred = spread > 0.1;
	// What's beside the glass is drawn under it already, where the picture behind it is a small one.
	const isGlassOnly = drawnSmaller > 1;
	const isSharpToo = !isBlurred || (!isGlassOnly && clearOf(pane).length > 0);
	// What's blurred can be drawn smaller without it showing, and quicker for it.
	const shrink = Math.max(1, spread / 1.8);
	const isHeld =
		isSame &&
		has.held?.source === source &&
		has.held.blur === spread &&
		(has.held.isSharpToo || !isSharpToo);
	const send = (texture: WebGLTexture, picture: HTMLCanvasElement) => {
		gl.bindTexture(gl.TEXTURE_2D, texture);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
	};
	gl.activeTexture(gl.TEXTURE0);
	gl.disable(gl.BLEND);

	if (!isHeld) {
		if (isSharpToo) {
			send(textures.sharp, source);
		}

		if (isBlurred) {
			const small = smallOf();
			small.width = Math.ceil(source.width / shrink);
			small.height = Math.ceil(source.height / shrink);
			const onSmall = small.getContext("2d");

			if (!onSmall) {
				return false;
			}

			onSmall.imageSmoothingQuality = shrink > 2 ? "medium" : "low";
			onSmall.drawImage(source, 0, 0, source.width / shrink, source.height / shrink);
			send(textures.small, small);
			gl.useProgram(blur.program);
			gl.uniform1i(blur.at("picture"), 0);
			gl.uniform1f(blur.at("spread"), spread / shrink);
			gl.viewport(0, 0, small.width, small.height);
			gl.bindFramebuffer(gl.FRAMEBUFFER, frame);

			for (const [from, to, across, down] of [
				[textures.small, textures.half, 1, 0],
				[textures.half, textures.seen, 0, 1],
			] as const) {
				gl.bindTexture(gl.TEXTURE_2D, to);
				gl.texImage2D(
					gl.TEXTURE_2D,
					0,
					gl.RGBA,
					small.width,
					small.height,
					0,
					gl.RGBA,
					gl.UNSIGNED_BYTE,
					null,
				);
				gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, to, 0);
				gl.bindTexture(gl.TEXTURE_2D, from);
				gl.uniform2f(blur.at("way"), across, down);
				gl.drawArrays(gl.TRIANGLES, 0, 3);
			}

			gl.bindFramebuffer(gl.FRAMEBUFFER, null);
		}

		has.held = { source, blur: spread, isSharpToo };
	}

	if (canvas.width !== width || canvas.height !== height) {
		canvas.width = width;
		canvas.height = height;
	}

	const { box, boxMatrix, matrix, edges, shape, bends, more } = pane;
	const { cut = null, way = STRAIGHT, origin = [0, 0] } = more ?? {};
	// Counted from the middle of the picture, so the shader's numbers are small and exact.
	const middle = (pane.start + pane.end) / 2;
	// Rings are counted from their own middle, not from the picture's.
	const edgesFrom = way.rings.length > 0 ? 0 : middle;
	const fromMiddle: TMatrix = [1, 0, 0, 1, middle, 0];
	const toDoc = multiply(matrix, fromMiddle);
	const boxed: TMatrix = [box.maxX - box.minX, 0, 0, box.maxY - box.minY, box.minX, box.minY];
	const boxToDoc = multiply(boxMatrix, boxed);
	const [seenWide, seenHigh] = [source.width * drawnSmaller, source.height * drawnSmaller];
	const toTexture = multiply(
		[1 / seenWide, 0, 0, 1 / seenHigh, -rect.x / seenWide, -rect.y / seenHigh],
		multiply(view, boxToDoc),
	);
	gl.useProgram(glass.program);
	const matrices: [string, TMatrix][] = [
		["toGlass", multiply(invert(multiply(view, toDoc)), [1, 0, 0, 1, left, top])],
		["toBox", multiply(invert(boxToDoc), toDoc)],
		["toSharp", toTexture],
		["toSeen", toTexture],
	];

	for (const [name, one] of matrices) {
		gl.uniformMatrix3fv(glass.at(name), false, asMat3(one));
	}

	gl.uniform2f(glass.at("size"), width, height);
	gl.uniform2f(glass.at("pane"), pane.start - middle, pane.end - middle);
	gl.uniform3f(glass.at("bends"), ...bends);
	const ribCount = edges.length - 1;
	const wide = edges[ribCount] - edges[0];
	const isEven = edges.every((edge, i) => Math.abs(edges[0] + (wide * i) / ribCount - edge) < 1e-6);
	gl.uniform1f(glass.at("first"), edges[0] - edgesFrom);
	gl.uniform1f(glass.at("wide"), wide);
	gl.uniform1i(glass.at("ribCount"), ribCount);
	gl.uniform1i(glass.at("isEven"), isEven ? 1 : 0);
	gl.uniform1i(glass.at("shape"), SHAPES[shape]);
	gl.uniform1f(glass.at("shine"), pane.shine);
	gl.uniform1f(glass.at("shade"), pane.shade);
	const { r, g, b } = parseColor(SHADE_COLOR);
	gl.uniform3f(glass.at("shadeColor"), r / 255, g / 255, b / 255);
	gl.uniform1i(glass.at("isSolid"), pane.isSolid ? 1 : 0);
	gl.uniform1i(glass.at("isGlassOnly"), isGlassOnly ? 1 : 0);
	// Sharp pictures are squeezed several pixels into one, which one place alone would leave to chance.
	gl.uniform1i(glass.at("taps"), spread > 2 && !cut ? 2 : 4);
	gl.uniform1i(glass.at("cut"), cutNumberOf(cut?.glass));
	gl.uniform2f(glass.at("cell"), ...(cut?.cell ?? ([1, 1] as const)));
	gl.uniform2f(glass.at("origin"), origin[0] - middle, origin[1]);
	gl.uniform1f(glass.at("frost"), more?.frost ?? 0);
	gl.uniform1f(glass.at("frostLight"), more?.frostLight ?? 0);
	gl.uniform1f(glass.at("frostSize"), more?.frostSize ?? 1);
	gl.uniform2f(glass.at("frostFrom"), middle, 0);
	gl.uniform2f(glass.at("swing"), way.reach, way.long);
	gl.uniform1i(glass.at("ringCount"), way.rings.length);

	if (way.rings.length > 0) {
		gl.uniform2fv(
			glass.at("rings"),
			way.rings.flatMap(([x, y]) => [x - middle, y]),
		);
	}

	if (cut) {
		gl.uniform1i(glass.at("cutSeed"), cut.seed);
		gl.uniform2f(glass.at("light"), ...cut.light);

		for (const name of CUT_NUMBERS) {
			gl.uniform1f(glass.at(name), cut[name]);
		}
	}

	gl.uniform1i(glass.at("sharp"), 0);
	gl.uniform1i(glass.at("seen"), 1);
	gl.uniform1i(glass.at("edges"), 2);
	gl.activeTexture(gl.TEXTURE2);
	gl.bindTexture(gl.TEXTURE_2D, textures.edges);
	gl.texImage2D(
		gl.TEXTURE_2D,
		0,
		gl.R32F,
		edges.length,
		1,
		0,
		gl.RED,
		gl.FLOAT,
		Float32Array.from(edges, (edge) => edge - edgesFrom),
	);
	gl.activeTexture(gl.TEXTURE1);
	gl.bindTexture(gl.TEXTURE_2D, isBlurred ? textures.seen : textures.sharp);
	gl.activeTexture(gl.TEXTURE0);
	gl.bindTexture(gl.TEXTURE_2D, textures.sharp);
	gl.viewport(0, 0, width, height);
	gl.drawArrays(gl.TRIANGLES, 0, 3);

	if (gl.isContextLost()) {
		return false;
	}

	ctx.drawImage(canvas, 0, 0, width, height, left, top, width, height);

	return true;
};
