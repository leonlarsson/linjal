import { CUBIC, LIGHTNESS, SQUARED } from "./shaderParts";
import { TINT_LENGTH } from "./tints";

/** Asks for the form of the second instead of a way they meet. */
export const FORM_WAY = 4;

/**
 * Two shapes made into one picture, each of them drawn as light before.
 * What gets darker or lighter in it goes on to another of the gradient's colors, so nothing turns gray.
 */
export const MEET = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform sampler2D own;
/** The second shape, and beside its light how much it does at a place. */
uniform sampler2D second;
/** Its rise and fall, drawn from it first where they're asked for. */
uniform sampler2D form;
uniform sampler2D tints;
uniform vec2 whole;
uniform float unit;
/** Which of \`MEETINGS\` it is, or the one after them for the form of the second. */
uniform int way;
uniform float amount;
out vec4 color;
${SQUARED}${LIGHTNESS}${CUBIC}
/** How light it looks, 0 to 1. */
float toneOf(float light) {
	return light / (light + 0.22);
}

/** The second shape's tone round a place, and its slope each way with none halfway. */
vec3 formAt(vec2 at, vec2 step) {
	float level = log2(max(0.018 * step.x * float(textureSize(second, 0).x), 1.0));
	vec4 sum = vec4(0.0);
	for (int y = -5; y <= 5; y++) {
		for (int x = -5; x <= 5; x++) {
			vec2 far = vec2(x, y) * 0.022;
			float share = exp(-dot(far, far) / 0.0036);
			float tone = toneOf(lightness(textureLod(second, at + far * step, level).rgb));
			sum += share * vec4(tone, far * tone, 1.0);
		}
	}
	return vec3(sum.x, 0.5 * sum.w + 60.0 * sum.yz) / sum.w;
}

/** A color in other light: the farther that is from its own, the more it's another of the gradient's. */
vec3 relit(vec3 c, float light) {
	float was = max(lightness(c), 0.0001);
	float far = 1.0 - exp(-1.6 * abs(log((light + 0.002) / (was + 0.002))));
	vec3 tint = texture(tints, vec2((toneOf(light) * ${TINT_LENGTH - 1}.0 + 0.5) / ${TINT_LENGTH}.0, 0.5)).rgb;
	return light * mix(c / was, tint, far);
}

/** One color over another, where the lighter counts for more, so neither looks like a veil. */
vec3 laidOver(vec3 under, vec3 over, float share) {
	float left = sq((1.0 - share) * (lightness(under) + 0.06));
	float right = sq(share * (lightness(over) + 0.06));
	return (under * left + over * right) / (left + right);
}

/** What's light in the second lies over the first, with its shadow on it. */
vec3 over(vec3 a, vec4 b, vec2 at, vec2 step, float much) {
	float covers = smoothstep(0.2, 0.62, toneOf(lightness(b.rgb))) * much;
	float near = smoothstep(0.1, 0.6, cubicAt(form, at + vec2(-0.02, 0.05) * step, 0.0).x);
	return laidOver(relit(a, lightness(a) * (1.0 - 0.8 * much * near * (1.0 - covers))), b.rgb, covers);
}

/** The first lies on the second as thin cloth does, higher where that's light, and is lit from above. */
vec3 under(vec2 at, vec2 step, float much) {
	vec3 rise = cubicAt(form, at, 0.0).xyz;
	vec2 lift = vec2(0.39, 0.66) * (rise.x - 0.35) * much * step;
	// Less of it at the picture's edges, since there's nothing past them.
	vec2 room = mix(at, 1.0 - at, greaterThan(lift, vec2(0.0))) / (0.7 * step);
	vec3 c = textureLod(own, at + lift * smoothstep(0.0, 1.0, min(room.x, room.y)), 0.0).rgb;
	float side = dot(rise.yz - 0.5, vec2(-5.0, 8.6));
	return relit(c, lightness(c) * exp(0.9 * much * side / sqrt(1.0 + 0.2 * side * side)));
}

/** The second's light falls over the first. */
vec3 lit(vec3 a, vec4 b, float much) {
	float light = lightness(b.rgb);
	float tone = toneOf(light);
	return relit(a, lightness(a) * mix(1.0, 0.07 + 2.2 * tone * tone, much) + 0.22 * much * light * tone);
}

void main() {
	vec2 at = gl_FragCoord.xy / whole;
	vec2 step = unit / whole;

	if (way == ${FORM_WAY}) {
		color = vec4(formAt(at, step), 1.0);
		return;
	}

	vec4 first = textureLod(own, at, 0.0);
	vec4 other = textureLod(second, at, 0.0);
	float much = amount * other.a;
	vec3 c = way == 0
		? over(first.rgb, other, at, step, much)
		: way == 1
			? under(at, step, much)
			: way == 2 ? lit(first.rgb, other, much) : laidOver(first.rgb, other.rgb, other.a);
	color = vec4(c, first.a);
}`;
