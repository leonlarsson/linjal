import { LIGHTNESS } from "./shaderParts";

/** How many places are looked at for one of the map's. */
const LOOKS = 48;

/**
 * How near each part of a gradient is, for one with depth: its light parts are.
 * A small picture of its own, blurred evenly, or what lies in front has ragged edges.
 */
export const NEAR = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D scene;
uniform sampler2D before;
uniform float arrived;
/** The map's size and one unit's, in its own pixels. */
uniform vec2 whole;
uniform float unit;
uniform vec4 depth;
out vec4 near;
${LIGHTNESS}
float nearness(vec2 at, float level) {
	vec4 come = textureLod(scene, at, level);
	float share = arrived * come.a;
	vec3 seen = share > 0.999 ? come.rgb : mix(textureLod(before, at, level).rgb, come.rgb, share);
	float l = sqrt(clamp(lightness(seen), 0.0, 1.0));
	return depth.x > 0.0 ? l : 1.0 - l;
}

void main() {
	float far = mix(0.2, 0.05, depth.y);
	vec2 size = vec2(textureSize(scene, 0));
	float level = max(log2(far * unit / whole.x * size.x * 0.22), 0.0);
	float sum = 0.0;
	float all = 0.0;

	for (int i = 0; i < ${LOOKS}; i++) {
		float r = sqrt((float(i) + 0.5) / ${LOOKS}.0);
		float angle = float(i) * 2.399963;
		float share = exp(-3.0 * r * r);
		sum += share * nearness((gl_FragCoord.xy + vec2(cos(angle), sin(angle)) * r * far * unit) / whole, level);
		all += share;
	}

	// Beside it how near it is on the whole, which is what stays in its place.
	near = vec4(sum / all, nearness(vec2(0.5), 20.0), 0.0, 1.0);
}`;
