import { LOOKED_UP } from "./lookedUp";
import { LIGHTNESS } from "./shaderParts";

/**
 * Adds the shape at a moment to the light it leaves, or to the picture of it as it is now.
 * In the light it leaves, what's lighter weighs more, so it's still there once something dark went over it.
 */
export const TRAIL = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D scene;
/** What it comes out of, while one becomes another. */
uniform sampler2D before;
uniform float arrived;
uniform vec2 whole;
/** Whether it's the light that's left, not the picture as it is. */
uniform float isLight;
/** How much of what's there this one takes the place of. */
uniform float share;
/** Another number for each one that's added. */
uniform float count;
out vec4 color;
${LOOKED_UP}
void main() {
	vec3 c = max(lookedUp(gl_FragCoord.xy / whole, 0.0), 0.0);
	float light = lightness(c);
	float weight = sq(min(light, 2.0));
	// So little is added at a time that it would be rounded away: this has it rounded up as often as down.
	vec2 place = gl_FragCoord.xy + 5.588238 * count;
	float chance = fract(52.9829189 * fract(dot(place, vec2(0.06711056, 0.00583715)))) - 0.5;
	color = isLight > 0.5 ? vec4(c, 1.0) * weight * (1.0 + chance * 0.001 / share) : vec4(c, light);
}`;

/** Makes a picture of the two: the shape as it is now, and over its darker parts the light that was left there. */
export const TRAILED = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D now;
uniform sampler2D left;
/** How long the light stays, and how bright it is. */
uniform vec4 trails;
out vec4 color;
${LIGHTNESS}
/** The light that was left at a place where that's lighter, and how light the shape is there now. */
vec4 leftAt(ivec2 place) {
	ivec2 at = clamp(place, ivec2(0), textureSize(now, 0) - 1);
	vec4 sum = texelFetch(left, at, 0);
	// What little light is left at the end of a trail fades into the dark.
	vec3 light = sum.rgb / (sum.a + 0.4 * pow(0.01, trails.y));
	// Beside its color is how light it was before its edges were smoothed, which those of the light aren't.
	float lit = texelFetch(now, at, 0).a;

	return vec4(light * clamp(1.0 - lit / max(lightness(light), 0.0001), 0.0, 1.0), lit);
}

void main() {
	ivec2 place = ivec2(gl_FragCoord.xy);
	vec3 c = texelFetch(now, place, 0).rgb;
	vec4 dark = leftAt(place);
	vec4 bright = dark;

	for (int i = 0; i < 4; i++) {
		vec4 beside = leftAt(place + ivec2(i < 2 ? i * 2 - 1 : 0, i < 2 ? 0 : i * 2 - 5));
		dark = beside.a < dark.a ? beside : dark;
		bright = beside.a > bright.a ? beside : bright;
	}

	// An edge has as much of the light behind it as it has of the side that light is seen on.
	float by = clamp((lightness(c) - dark.a) / max(bright.a - dark.a, 0.0001), 0.0, 1.0);
	color = vec4(c + mix(dark.rgb, bright.rgb, by), 1.0);
}`;
