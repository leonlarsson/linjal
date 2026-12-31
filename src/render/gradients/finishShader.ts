import { looksDeep } from "#/doc/gradients/gradientGaze";
import { allInLoop } from "#/doc/gradients/gradientLoop";
import type { TGradient } from "#/doc/gradients/gradientSchema";

/** What a finish has in it that takes long, whether a gradient uses it or not. */
export interface IFinishParts {
	hasPattern: boolean;
	hasDepth: boolean;
}

/** What the finish of a gradient needs, and of all others in its loop, so that never waits for another one. */
export const finishPartsOf = (gradient: TGradient): IFinishParts => ({
	hasPattern: allInLoop(gradient).some(({ effects }) =>
		effects.some(({ kind }) => kind === "pattern"),
	),
	hasDepth: looksDeep(gradient),
});

/**
 * What's done to a gradient once its shape is drawn: glass over it, its glow, its tones and its grain.
 * It works on the picture's light, before that's squeezed into what a screen can show.
 * Grain and edges of glass are drawn here at full size, however small the shape itself was drawn.
 */
export const finishOf = ({ hasPattern, hasDepth }: IFinishParts) => `#version 300 es
${hasPattern ? "#define PATTERN" : ""}
${hasDepth ? "#define DEPTH" : ""}
precision highp float;
precision highp int;
precision highp sampler2D;
uniform sampler2D scene;
uniform sampler2D ramp;
/** What was drawn before, while the picture goes from that to this: how much of this there is, 0 to 1. */
uniform sampler2D before;
uniform float arrived;
/** The picture's size and one unit's, in pixels. */
uniform vec2 whole;
uniform float unit;
/** Each effect as its amount, its size, and its angle's cosine and sine; no amount where there's none. */
uniform vec4 flutes;
uniform vec4 rings;
uniform vec4 frost;
uniform vec4 fisheye;
uniform vec4 mirrors;
uniform vec4 halo;
uniform vec4 prism;
uniform vec4 bands;
uniform vec4 dots;
uniform vec4 edges;
#ifdef PATTERN
uniform vec4 pattern;
#endif
#ifdef DEPTH
uniform vec4 depth;
/** How near each part of it is, and beside that how near it is on the whole. */
uniform sampler2D near;
/** Where it's looked at from, against straight on: 1 is as far to the right, or up, as one goes. */
uniform vec2 gaze;
#endif
#ifdef PATTERN
/** A pattern's cells, and under them its lines (\`drawPatternMap()\`). */
uniform sampler2D cells;
uniform vec2 cellsSize;
#endif
uniform float grain;
uniform float exposure;
uniform float contrast;
uniform float saturation;
uniform vec2 hue;
out vec4 color;

uint mixed(uint x) {
	x ^= x >> 16;
	x *= 0x7feb352du;
	x ^= x >> 15;
	x *= 0x846ca68bu;
	x ^= x >> 16;
	return x;
}

float chance(ivec2 i, int layer) {
	return float(mixed(uint(i.x) + mixed(uint(i.y) + mixed(uint(layer)))) >> 8) / 16777216.0;
}

/** Specks of a size, soft enough that they don't look like squares. */
float specks(vec2 p, int layer) {
	vec2 i = floor(p);
	vec2 f = p - i;
	f = f * f * (3.0 - 2.0 * f);
	ivec2 o = ivec2(i);
	float top = mix(chance(o, layer), chance(o + ivec2(1, 0), layer), f.x);
	float low = mix(chance(o + ivec2(0, 1), layer), chance(o + ivec2(1, 1), layer), f.x);
	return (mix(top, low, f.y) - 0.5) * 2.0;
}

float sq(float x) {
	return x * x;
}

vec2 turned(vec2 p, vec2 way) {
	return vec2(way.x * p.x + way.y * p.y, way.x * p.y - way.y * p.x);
}

vec2 turnedBack(vec2 p, vec2 way) {
	return vec2(way.x * p.x - way.y * p.y, way.x * p.y + way.y * p.x);
}

/** How a rib of glass bends what's behind it: where in the rib, -1 to 1, to how far off it's seen. */
float ribbed(float f, float amount) {
	return f * (0.35 + 0.65 * f * f) * amount;
}

/** Where on the shape a place in the picture shows, through all the glass there is. */
vec2 through(vec2 q, out float shade) {
	shade = 0.0;

	if (mirrors.x > 0.0) {
		float parts = 2.0 + floor(mirrors.y * 10.0 + 0.5);
		float wide = 6.2831853 / parts;
		float angle = atan(q.y, q.x) + 1.5707963;
		angle = abs(mod(angle, wide) - 0.5 * wide);
		q = turnedBack(vec2(cos(angle), sin(angle)) * length(q), mirrors.zw);
	}

	if (fisheye.x != 0.0) {
		float r = dot(q, q);
		float far = mix(0.5, 2.2, fisheye.y);
		q *= fisheye.x > 0.0
			? 1.0 - fisheye.x * 0.75 * exp(-r / far)
			: 1.0 - fisheye.x * 1.5 * exp(-r / far);
	}

	if (flutes.x > 0.0) {
		vec2 w = turned(q, flutes.zw);
		float wide = mix(0.035, 0.42, flutes.y * flutes.y);
		float f = (fract(w.x / wide) - 0.5) * 2.0;
		float bent = ribbed(f, flutes.x);
		w.x += bent * wide * 1.9;
		shade += flutes.x * (0.2 * f * abs(f) + 0.32 * exp(-pow((f + 0.62) / 0.14, 2.0)) - 0.22 * pow(abs(f), 9.0));
		q = turnedBack(w, flutes.zw);
	}

	if (rings.x > 0.0) {
		float wide = mix(0.04, 0.4, rings.y * rings.y);
		float r = length(q);
		float f = (fract(r / wide) - 0.5) * 2.0;
		q *= (r + ribbed(f, rings.x) * wide * 1.9) / max(r, 0.0001);
		vec2 way = q / max(length(q), 0.0001);
		float side = dot(way, normalize(vec2(-0.5, 0.8)));
		shade += rings.x * side * (0.22 * f + 0.3 * exp(-pow((f - 0.6) / 0.16, 2.0)));
	}

	return q;
}

float lightness(vec3 c) {
	return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

/** Where one goes over into the other the lighter of them counts for more, so neither looks like a veil. */
vec3 lookedUp(vec2 at, float blur) {
	vec3 now = textureLod(scene, at, blur).rgb;

	if (arrived >= 1.0) {
		return now;
	}

	vec3 then = textureLod(before, at, blur).rgb;
	float left = sq((1.0 - arrived) * (lightness(then) + 0.12));
	float come = sq(arrived * (lightness(now) + 0.12));
	return mix(then, now, come / (left + come));
}

vec3 seenAt(vec2 q) {
	return lookedUp(q * unit / whole + 0.5, 0.0);
}

vec3 seen(vec2 q) {
	if (prism.x == 0.0) {
		return seenAt(q);
	}

	// Farther apart toward the edge, as a lens does, or the same way everywhere at size 0.
	vec2 way = mix(prism.zw, q * 0.8, prism.y) * prism.x * 0.1;
	vec3 sum = vec3(0.0);
	vec3 all = vec3(0.0);

	for (int i = 0; i < 9; i++) {
		float t = float(i) / 8.0;
		vec3 part = max(vec3(1.0 - abs(t - vec3(0.0, 0.5, 1.0)) * 2.4), 0.0);
		sum += part * seenAt(q + way * (t - 0.5) * 2.0);
		all += part;
	}

	return sum / all;
}

/** The picture with everything small in it gone, wider at each level. */
vec3 blurred(vec2 q, float level) {
	vec2 step = exp2(level) / vec2(textureSize(scene, 0));
	vec2 at = q * unit / whole + 0.5;
	vec3 sum = lookedUp(at, level) * 4.0;
	for (int i = 0; i < 4; i++) {
		vec2 side = i < 2 ? vec2(float(i) * 2.0 - 1.0, 0.0) : vec2(0.0, float(i) * 2.0 - 5.0);
		vec2 diagonal = vec2(i < 2 ? 1.0 : -1.0, (i & 1) == 0 ? 1.0 : -1.0);
		sum += lookedUp(at + side * step, level) * 2.0;
		sum += lookedUp(at + diagonal * step, level);
	}
	return sum / 16.0;
}

vec3 encoded(vec3 c) {
	return mix(1.055 * pow(max(c, 0.0031308), vec3(1.0 / 2.4)) - 0.055, c * 12.92, vec3(lessThan(c, vec3(0.0031308))));
}

/** Light past what a screen can show gives way bit by bit. */
vec3 held(vec3 c) {
	return mix(c, 0.75 + 0.25 * (1.0 - exp((0.75 - c) / 0.25)), vec3(greaterThan(c, vec3(0.75))));
}

#ifdef DEPTH
/** How near the picture is at a place, 0 to 1: a smooth curve through 16 pixels of the map, which is small. */
float nearnessAt(vec2 q) {
	vec2 size = vec2(textureSize(near, 0));
	vec2 p = (q * unit / whole + 0.5) * size - 0.5;
	vec2 f = fract(p);
	vec2 i = p - f;
	vec2 first = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0;
	vec2 second = (4.0 + f * f * (3.0 * f - 6.0)) / 6.0;
	vec2 last = f * f * f / 6.0;
	vec2 low = first + second;
	vec2 a = (i - 0.5 + second / low) / size;
	vec2 b = (i + 1.5 + last / (1.0 - low)) / size;
	return mix(
		mix(textureLod(near, b, 0.0).r, textureLod(near, vec2(a.x, b.y), 0.0).r, low.x),
		mix(textureLod(near, vec2(b.x, a.y), 0.0).r, textureLod(near, a, 0.0).r, low.x),
		low.y
	);
}

const int DEPTH_STEPS = 16;

/** What's behind a place on the picture, looked at from the side: the first of it the look runs into. */
vec2 behind(vec2 q) {
	// Its edges stay where they are, as a window's do, since there's nothing past them to see.
	vec2 inward = clamp((0.5 * whole / unit - abs(q)) / 0.5, 0.0, 1.0);
	inward *= 2.0 - inward;
	vec2 way = gaze * abs(depth.x) * 0.36 * inward.x * inward.y;

	if (dot(way, way) < 0.0000001) {
		return q;
	}

	// What's as near as most of it stays where it is.
	float middle = textureLod(near, vec2(0.5), 0.0).g;
	float above = 0.0;

	for (int i = 0; i <= DEPTH_STEPS; i++) {
		float t = 1.0 - float(i) / float(DEPTH_STEPS);
		float over = t - nearnessAt(q + way * (t - middle));

		if (over <= 0.0) {
			float back = i == 0 ? 0.0 : -over / (above - over) / float(DEPTH_STEPS);
			return q + way * (t + back - middle);
		}

		above = over;
	}

	return q - way * middle;
}
#endif

/** What's seen at a place through the glass over it, but for a pattern's. */
vec3 lit(vec2 q) {
	float shade;
	q = through(q, shade);

#ifdef DEPTH
	if (depth.x != 0.0) {
		q = behind(q);
	}
#endif

	vec3 c = vec3(0.0);

	if (frost.x > 0.0) {
		// Several places round each, thrown anew for every speck: grain in the glass, not in the picture.
		float fine = max(unit * mix(0.0022, 0.016, frost.y * frost.y), 1.0);
		vec2 at = gl_FragCoord.xy / fine;
		vec2 speck = vec2(specks(at, 1), specks(at, 2));
		float first = 6.2831853 * chance(ivec2(gl_FragCoord.xy), 9);

		for (int i = 0; i < 10; i++) {
			float angle = first + float(i) * 2.399963;
			vec2 off = vec2(cos(angle), sin(angle)) * sqrt((float(i) + 0.5) / 10.0);
			c += seen(q + (off * 0.75 + speck * 0.55) * frost.x * 0.17) / 10.0;
		}
	} else {
		c = seen(q);
	}

	return c * (1.0 + shade * 0.9) + max(shade, 0.0) * 0.05 * texture(ramp, vec2(0.998, 0.5)).rgb;
}

#ifdef PATTERN
/** Where a place on the picture is on the map of the pattern, which covers it whatever its shape. */
vec2 onCells(vec2 q) {
	return 0.5 + q * unit * vec2(1.0, -1.0) / (cellsSize * max(whole.x / cellsSize.x, whole.y / cellsSize.y));
}

/** The cell of the pattern at a place: where its middle is, and how light it is. */
vec3 cellAt(vec2 q) {
	return texelFetch(cells, ivec2(clamp(onCells(q), 0.0, 0.9999) * cellsSize), 0).rgb;
}

/** What's seen at a place through one cell of the pattern. */
vec3 throughCell(vec2 q, vec3 one) {
	if (one.b == 0.0) {
		return lit(q);
	}

	vec2 middle = vec2(one.x - 0.5, 0.5 - one.y) * cellsSize * max(whole.x / cellsSize.x, whole.y / cellsSize.y) / unit;
	// Half is one color a cell, and past that each turns what's behind it round, as cut glass does.
	return lit(middle + (q - middle) * (1.0 - 2.0 * pattern.x)) * (1.0 + (one.b - 0.75) * smoothstep(0.0, 0.3, pattern.x));
}

/** What's seen through a pattern, its lines over it. An edge is looked at four times, so it's smooth. */
vec3 throughPattern(vec2 q) {
	vec2 offs[4] = vec2[4](vec2(-0.125, -0.375), vec2(0.375, -0.125), vec2(-0.375, 0.125), vec2(0.125, 0.375));
	vec3 all[4];
	vec2 line = vec2(0.0);
	bool isEdge = false;

	for (int i = 0; i < 4; i++) {
		vec2 at = q + offs[i] / unit;
		all[i] = cellAt(at);
		isEdge = isEdge || all[i] != all[0];
		vec2 there = clamp(onCells(at), 0.0, 1.0);
		line += textureLod(cells, vec2(there.x, 0.5 + 0.5 * there.y), 0.0).rg * 0.25;
	}

	vec3 c = isEdge ? vec3(0.0) : throughCell(q, all[0]);

	if (isEdge) {
		for (int i = 0; i < 4; i++) {
			c += throughCell(q + offs[i] / unit, all[i]) * 0.25;
		}
	}

	vec3 inked = texture(ramp, vec2(mix(0.002, 0.998, line.y / max(line.x, 0.01)), 0.5)).rgb;
	return mix(c, inked, line.x * smoothstep(0.0, 0.3, pattern.x));
}
#endif

void main() {
	vec2 q = (gl_FragCoord.xy - 0.5 * whole) / unit;
	vec2 place = q;
	vec2 cell = vec2(0.0);
	float wide = 1.0;

	if (dots.x > 0.0) {
		wide = mix(0.016, 0.1, dots.y * dots.y);
		vec2 w = turned(q, dots.zw) / wide;
		cell = fract(w) - 0.5;
		q = turnedBack((floor(w) + 0.5) * wide, dots.zw);
	}

#ifdef PATTERN
	vec3 c = pattern.x > 0.0 ? throughPattern(q) : lit(q);
#else
	vec3 c = lit(q);
#endif

	if (halo.x > 0.0) {
		float top = log2(max(whole.x, whole.y) * float(textureSize(scene, 0).x) / whole.x);
		float level = top - mix(6.6, 4.4, halo.y);
		vec3 glow = blurred(q, level) + 0.7 * blurred(q, level + 1.0) + 0.5 * blurred(q, level + 2.0);
		glow *= smoothstep(0.0, 0.8, lightness(glow)) * halo.x * 0.75;
		c += glow * (1.0 - 0.5 * clamp(c, 0.0, 1.0));
	}

	c *= exp2(exposure * 2.0);

	if (bands.x > 0.0) {
		float count = mix(16.0, 3.0, bands.x);
		float l = sqrt(max(lightness(c), 0.0));
		float step = l * count;
		float edge = clamp(fwidth(step) * 1.2, 0.0001, 0.5);
		float low = floor(step);
		float sharp = smoothstep(1.0 - edge, 1.0, step - low);
		float into = mix(step - low, sharp, 1.0 - 0.6 * bands.y * (1.0 - edge));
		c *= sq(max((low + into + 0.35) / (count * max(l, 0.001)), 0.0));
	}

	if (dots.x > 0.0) {
		float l = sqrt(clamp(lightness(c), 0.0, 1.0));
		float fine = 1.0 / (wide * unit);
		float r = mix(0.12, 0.72, l);
		float ink = smoothstep(r + fine, r - fine, length(cell));
		vec3 ground = texture(ramp, vec2(0.002, 0.5)).rgb * 0.6;
		c = mix(c, mix(ground, c * 1.25 + 0.02, ink), dots.x);
	}

	c = encoded(held(max(c, 0.0)));

	if (edges.x != 0.0) {
		vec2 off = place * unit / (0.5 * whole);
		float far = smoothstep(mix(0.9, 0.05, edges.y), 1.55, length(off));
		c = edges.x > 0.0 ? c * (1.0 - edges.x * far) : mix(c, vec3(1.0), -edges.x * far);
	}

	c = mix(c, c * c * (3.0 - 2.0 * c), max(contrast, 0.0));
	c = mix(c, vec3(0.5) + (c - 0.5) * 0.35, max(-contrast, 0.0));
	float gray = dot(c, vec3(0.299, 0.587, 0.114));
	c = mix(vec3(gray), c, 1.0 + (saturation > 0.0 ? saturation * 1.2 : saturation));

	if (hue.y != 0.0 || hue.x < 1.0) {
		vec3 k = vec3(0.57735);
		c = c * hue.x + cross(k, c) * hue.y + k * dot(k, c) * (1.0 - hue.x);
	}

	// As large in a large picture as in a small one, but never finer than a pixel.
	float fine = max(unit / 460.0, 1.0);
	float speck = specks(gl_FragCoord.xy / fine, 5) + 0.7 * specks(gl_FragCoord.xy / fine + 31.7, 6);
	float l = clamp(dot(c, vec3(0.333)), 0.0, 1.0);
	c += speck * grain * 0.3 * sqrt(min(unit / 460.0, 1.0)) * (0.28 + 0.72 * sqrt(l)) * (1.0 - 0.45 * l);
	// Less than one step of what a screen shows, so a slow blend has no stripes.
	ivec2 pixel = ivec2(gl_FragCoord.xy);
	c += (chance(pixel, 7) + chance(pixel, 8) - 1.0) / 255.0;
	color = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;
