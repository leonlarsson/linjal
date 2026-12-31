import { looksDeep } from "#/doc/gradients/gradientGaze";
import { allInLoop } from "#/doc/gradients/gradientLoop";
import type { TGradient } from "#/doc/gradients/gradientSchema";

import { LOOKED_UP } from "./lookedUp";
import { MIXED } from "./shaderParts";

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
uniform vec4 streaks;
uniform vec4 stars;
uniform vec4 pixels;
uniform vec4 dither;
/** How far round the loop it is, in radians. */
uniform float turn;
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
uniform float vividness;
uniform float blackness;
/** Whether what's drawn is taken for the stronger colors of a wide screen. */
uniform float wide;
uniform vec2 hue;
out vec4 color;
${LOOKED_UP}${MIXED}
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
		shade += flutes.x * (0.2 * f * abs(f) + 0.32 * exp(-sq((f + 0.62) / 0.14)) - 0.22 * pow(abs(f), 9.0));
		q = turnedBack(w, flutes.zw);
	}

	if (rings.x > 0.0) {
		float wide = mix(0.04, 0.4, rings.y * rings.y);
		float r = length(q);
		float f = (fract(r / wide) - 0.5) * 2.0;
		q *= (r + ribbed(f, rings.x) * wide * 1.9) / max(r, 0.0001);
		vec2 way = q / max(length(q), 0.0001);
		float side = dot(way, normalize(vec2(-0.5, 0.8)));
		shade += rings.x * side * (0.22 * f + 0.3 * exp(-sq((f - 0.6) / 0.16)));
	}

	return q;
}

vec3 seenAt(vec2 q, float level) {
	return lookedUp(q * unit / whole + 0.5, level);
}

vec3 seen(vec2 q, float level) {
	if (prism.x == 0.0) {
		return seenAt(q, level);
	}

	// Farther apart toward the edge, as a lens does, or the same way everywhere at size 0.
	vec2 way = mix(prism.zw, q * 0.8, prism.y) * prism.x * 0.1;
	vec3 sum = vec3(0.0);
	vec3 all = vec3(0.0);

	for (int i = 0; i < 9; i++) {
		float t = float(i) / 8.0;
		vec3 part = max(vec3(1.0 - abs(t - vec3(0.0, 0.5, 1.0)) * 2.4), 0.0);
		sum += part * seenAt(q + way * (t - 0.5) * 2.0, level);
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

/** A color as a wide screen has it: the same to the eye, or as strong as that screen's own. */
vec3 widened(vec3 c) {
	vec3 part = abs(c);
	vec3 light = sign(c) * mix(pow((part + 0.055) / 1.055, vec3(2.4)), part / 12.92, vec3(lessThan(part, vec3(0.04045))));
	light = mat3(0.82246, 0.03319, 0.01708, 0.17754, 0.96681, 0.0724, 0.0, 0.0, 0.91052) * light;
	return mix(encoded(max(light, 0.0)), clamp(c, 0.0, 1.0), vividness);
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
	int looks = 1;
	float level = 0.0;
	vec2 speck = vec2(0.0);
	float first = 0.0;
	vec2 smear = vec2(0.0);

	if (streaks.x > 0.0) {
		looks = 20;
		// Each streak is drawn from another place along the way, and they end one by one.
		vec2 w = turned(q, streaks.zw);
		float many = min(mix(70.0, 5.0, sqrt(streaks.y)), unit / 3.0);
		float drift = specks(vec2(w.x * 0.9, w.y * many * 0.22), 21);
		drift += 0.6 * specks(vec2(w.x * 1.3 + 7.0, w.y * many * 0.5), 22);
		drift += 0.35 * specks(vec2(w.x * 1.7 + 3.0, w.y * many), 23);
		smear = streaks.zw * streaks.x * 1.25;
		q += smear * drift * 0.42;
		shade += streaks.x * 0.1 * drift;
		float apart = streaks.x / 20.0 * unit * float(textureSize(scene, 0).x) / whole.x;
		level = max(log2(apart) - 0.5, 0.0);
	}

	if (frost.x > 0.0) {
		// Several places round each, thrown anew for every speck: grain in the glass, not in the picture.
		looks = max(looks, 10);
		float fine = max(unit * mix(0.0022, 0.016, frost.y * frost.y), 1.0);
		vec2 at = gl_FragCoord.xy / fine;
		speck = vec2(specks(at, 1), specks(at, 2));
		first = 6.2831853 * chance(ivec2(gl_FragCoord.xy), 9);
	}

	for (int i = 0; i < looks; i++) {
		float part = (float(i) + 0.5) / float(looks);
		float angle = first + float(i) * 2.399963;
		vec2 off = vec2(cos(angle), sin(angle)) * sqrt(part);
		vec2 there = q + (off * 0.75 + speck * 0.55) * frost.x * 0.17 + smear * (part - 0.5) * 0.8;
		c += seen(there, level) / float(looks);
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

/** The middle of the square a place is in: they halve again and again toward one side, until there are none. */
vec2 inSquare(vec2 q) {
	float wide = mix(0.05, 0.42, pixels.y);
	float across = dot(0.5 * whole / unit, abs(pixels.zw));

	for (int i = 0; i < 6; i++) {
		vec2 cell = floor(q / wide) + 0.5;
		float far = dot(cell * wide, pixels.zw) / across + 0.22 * (chance(ivec2(cell), 31 + i) - 0.5);

		if (wide * unit < 2.0) {
			return q;
		}

		if (far > 1.25 - pixels.x * 2.6 + 0.26 * (5.0 - float(i)) * (1.0 - pixels.x)) {
			return cell * wide;
		}

		wide *= 0.5;
	}

	return q;
}

/** Where in turn each of 64 dots of a square comes, 0 to 1, so that those there are lie evenly apart. */
float turnOf(ivec2 i) {
	int all = 0;
	int crossed = i.x ^ i.y;

	for (int bit = 0; bit < 3; bit++) {
		all = all * 4 + ((crossed >> bit) & 1) * 2 + ((i.y >> bit) & 1);
	}

	return (float(all) + 0.5) / 64.0;
}

/** One of many cells a star can be in, and how bright that is at a place in it. */
float starIn(vec2 g, ivec2 o, int layer, float rarest, float wide) {
	float bright = chance(o, layer);

	if (bright < rarest) {
		return 0.0;
	}

	vec2 star = vec2(o) + 0.2 + 0.6 * vec2(chance(o, layer + 1), chance(o, layer + 2));
	float phase = 6.2831853 * chance(o, layer + 3);
	float often = 1.0 + floor(3.0 * chance(o, layer + 4));
	float twinkle = 1.0 + 0.45 * (sin(turn * often + phase) - sin(phase));
	return smoothstep(wide, wide * 0.2, length(g - star)) * twinkle * (0.3 + 0.7 * (bright - rarest) / (1.0 - rarest));
}

/** Stars: dust, plain ones, and a few so bright that they have rays. */
vec3 starsAt(vec2 q) {
	// The angle turns the whole sky, but the rays of a star stay upright.
	q = turned(q, stars.zw);
	vec3 sum = vec3(0.0);
	float crowded = 0.5 + 0.5 * specks(q * 1.1 + 4.0, 41);
	crowded = mix(crowded, 0.5 + 0.5 * specks(q * 2.7, 42), 0.35);

	for (int i = 0; i < 2; i++) {
		float many = i == 0 ? 54.0 : 17.0;
		float rarest = 1.0 - stars.x * (i == 0 ? 0.62 * sq(crowded) : 0.3 * crowded);
		float own = i == 0 ? 0.075 : 0.05;
		// What would be finer than a pixel is one, and as much fainter.
		float wide = max(own, 1.1 * many / unit);
		vec2 g = q * many;
		ivec2 o = ivec2(floor(g));
		float one = starIn(g, o, 50 + i * 8, rarest, wide);
		vec3 tint = mix(vec3(0.72, 0.84, 1.25), vec3(1.2, 0.95, 0.75), chance(o, 49));
		sum += tint * one * (i == 0 ? 0.6 : 1.3) * min(1.4 * own / wide, 1.0);
	}

	if (stars.y <= 0.0) {
		return sum;
	}

	float many = 2.1;
	vec2 g = q * many;
	ivec2 o = ivec2(floor(g));

	for (int j = -1; j <= 1; j++) {
		for (int i = -1; i <= 1; i++) {
			ivec2 at = o + ivec2(i, j);
			float bright = (chance(at, 71) - 1.0 + 0.5 * stars.x) / 0.5;

			if (bright <= 0.0) {
				continue;
			}

			vec2 off = (g - vec2(at) - 0.15 - 0.7 * vec2(chance(at, 72), chance(at, 73))) / many;
			off = turnedBack(off, stars.zw);
			float phase = 6.2831853 * chance(at, 74);
			float long_ = stars.y * (0.05 + 0.2 * bright) * (1.0 + 0.2 * (sin(turn * 2.0 + phase) - sin(phase)));
			float thin = max(0.0022, 0.7 / unit);
			vec2 ray = exp(-abs(off.yx) / thin) * exp(-abs(off) / (long_ * 0.32)) * smoothstep(long_, 0.0, length(off));
			float core = exp(-dot(off, off) / sq(0.006 + 0.008 * bright * stars.y));
			float haze = 0.1 * exp(-length(off) / (0.12 * long_ + 0.01));
			vec3 tint = mix(vec3(0.8, 0.9, 1.2), vec3(1.15, 0.97, 0.82), chance(at, 75));
			sum += tint * (core * 1.6 + ray.x + ray.y + haze) * (0.5 + bright);
		}
	}

	return sum;
}

void main() {
	vec2 q = (gl_FragCoord.xy - 0.5 * whole) / unit;
	vec2 place = q;

	if (pixels.x > 0.0) {
		q = inSquare(q);
	}

	ivec2 dot_ = ivec2(0);

	if (dither.x > 0.0) {
		// Whole pixels, or its dots come out uneven.
		float side = max(floor(unit * mix(0.0022, 0.022, sq(dither.y)) + 0.5), 1.0);
		dot_ = ivec2(floor(gl_FragCoord.xy / side));

		if (pixels.x <= 0.0) {
			q = ((vec2(dot_) + 0.5) * side - 0.5 * whole) / unit;
		}
	}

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

	if (dither.x > 0.0) {
		// Its tones are cut into a few, and a dot takes the one above or below by its turn.
		float count = mix(9.0, 2.0, dither.x);
		float l = sqrt(clamp(lightness(c), 0.0, 1.4));
		float to = floor(max(l - 0.05, 0.0) * 1.05 * count + turnOf(dot_ & 7)) / count;
		c *= sq(to / max(l, 0.02));
	}

	if (stars.x > 0.0) {
		c += starsAt(place) * sq(1.0 - clamp(sqrt(max(lightness(c), 0.0)) * 1.15, 0.0, 1.0));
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

	if (wide > 0.0) {
		c = widened(c);
	}

	// What's black altogether has no grain either: a dot that's off stays off.
	float shines = 1.0;

	if (blackness > 0.0) {
		float ends = 0.3 * blackness;
		shines = smoothstep(ends * 0.55, ends * 2.2, max(c.r, max(c.g, c.b)));
		c *= shines;
	}

	// As large in a large picture as in a small one, but never finer than a pixel.
	float fine = max(unit / 460.0, 1.0);
	float speck = specks(gl_FragCoord.xy / fine, 5) + 0.7 * specks(gl_FragCoord.xy / fine + 31.7, 6);
	float l = clamp(dot(c, vec3(0.333)), 0.0, 1.0);
	c += speck * grain * 0.3 * sqrt(min(unit / 460.0, 1.0)) * (0.28 + 0.72 * sqrt(l)) * (1.0 - 0.45 * l) * shines;
	// Less than one step of what a screen shows, so a slow blend has no stripes.
	ivec2 pixel = ivec2(gl_FragCoord.xy);
	c += (chance(pixel, 7) + chance(pixel, 8) - 1.0) / 255.0 * step(0.001, shines);
	color = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;
