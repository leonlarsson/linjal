import { LOOKED_UP } from "../lookedUp";
import { MIXED } from "../shaderParts";

/** What every effect with a go of its own has at hand: the picture it's over, and where a pixel is. */
export const OVER_PARTS = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform sampler2D scene;
/** What it comes out of, while one becomes another. */
uniform sampler2D before;
uniform float arrived;
uniform sampler2D ramp;
/** The picture's size and one unit's, in pixels. */
uniform vec2 whole;
uniform float unit;
/** How far round the loop it is, in radians. */
uniform float turn;
/** How many seconds the loop lasts. */
uniform float lasts;
out vec4 color;
${LOOKED_UP}${MIXED}
const float TAU = 6.2831853;

float chance(ivec2 i, int layer) {
	return float(mixed(uint(i.x) + mixed(uint(i.y) + mixed(uint(layer)))) >> 8) / 16777216.0;
}

/** Four of them for the price of one, in coarser steps. */
vec4 chances(ivec2 i, int layer) {
	uint all = mixed(uint(i.x) + mixed(uint(i.y) + mixed(uint(layer))));
	return vec4(uvec4(all, all >> 8, all >> 16, all >> 24) & 255u) / 255.0;
}

/** Which one of so many to a loop it is, in whole numbers: a card can round mod() the wrong way at the loop's end. */
int oneOf(float i, float many) {
	return (int(i) + int(many) * 4096) % int(many);
}

vec3 seen(vec2 q, float level) {
	return lookedUp(q * unit / whole + 0.5, level);
}

/** Which of the smaller copies of the picture has pixels so many units wide. */
float levelOf(float wide) {
	return max(log2(wide * unit / whole.x * float(textureSize(scene, 0).x)), 0.0);
}

/** The picture with everything narrower than so much gone. */
vec3 blurred(vec2 q, float wide) {
	float level = levelOf(wide * 0.5);
	vec3 sum = seen(q, level) * 4.0;

	for (int i = 0; i < 8; i++) {
		float angle = float(i) * 0.785398;
		sum += seen(q + vec2(cos(angle), sin(angle)) * wide * ((i & 1) == 0 ? 0.5 : 0.8), level) * ((i & 1) == 0 ? 2.0 : 1.0);
	}

	return sum / 16.0;
}

/** A color of the gradient, from its darkest to its lightest. */
vec3 toneAt(float t) {
	return texture(ramp, vec2((clamp(t, 0.0, 1.0) * 255.0 + 0.5) / 256.0, 0.5)).rgb;
}

/** Spread-out light in the gradient's own colors, so it's never gray or muddy where it's weak. */
vec3 ownLight(vec3 light) {
	float much = sqrt(max(lightness(light), 0.0));
	vec3 own = toneAt(min(0.06 + 1.05 * much, 0.9));
	return mix(light, own * min(lightness(light) / max(lightness(own), 0.0001), 1.5), 0.75);
}
`;

/** How an effect looks up its small picture: by a smooth curve through 16 of its pixels. */
export const SMALL_SEEN = `
uniform sampler2D small;

vec4 smallAt(vec2 at) {
	vec2 size = vec2(textureSize(small, 0));
	vec2 p = at * size - 0.5;
	vec2 f = fract(p);
	vec2 i = p - f;
	vec2 first = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0;
	vec2 second = (4.0 + f * f * (3.0 * f - 6.0)) / 6.0;
	vec2 last = f * f * f / 6.0;
	vec2 low = first + second;
	vec2 a = (i - 0.5 + second / low) / size;
	vec2 b = (i + 1.5 + last / (1.0 - low)) / size;
	return mix(
		mix(textureLod(small, b, 0.0), textureLod(small, vec2(a.x, b.y), 0.0), low.x),
		mix(textureLod(small, vec2(b.x, a.y), 0.0), textureLod(small, a, 0.0), low.x),
		low.y
	);
}
`;
