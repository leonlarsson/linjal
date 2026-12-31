import { MOST_LAMPS } from "#/doc/gradients/gradientSchema";

import { LOOKED_UP } from "./lookedUp";

/** How many places are looked at on the way to a lamp, for whatever stands before it. */
const SHADOW_LOOKS = 14;

/**
 * Lights a gradient with lamps, as if its light parts were raised and its dark ones lay deep.
 * What comes out is a picture like the one that went in, so all that lies over it is over its light too.
 */
export const LAMPS = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D scene;
/** What it comes out of, while one becomes another. */
uniform sampler2D before;
uniform float arrived;
uniform vec2 whole;
uniform float unit;
/** How dark it is where no lamp reaches, and how high it's raised. */
uniform vec4 lamps;
/** Where each is, how far it reaches and how far it swings. */
uniform vec4 lampPlaces[${MOST_LAMPS}];
uniform vec3 lampColors[${MOST_LAMPS}];
/** How far round the loop it is, in radians. */
uniform float turn;
out vec4 color;
${LOOKED_UP}
/** How high the picture is at a place, with everything narrower than so much evened out. */
float heightAt(vec2 q, float wide) {
	vec2 size = vec2(textureSize(scene, 0));
	float level = max(log2(wide * unit / whole.x * size.x), 0.0);
	vec2 step = 0.5 * exp2(level) / size;
	vec2 at = q * unit / whole + 0.5;
	vec3 sum = lookedUp(at + step, level) + lookedUp(at - step, level);
	sum += lookedUp(at + vec2(step.x, -step.y), level) + lookedUp(at - vec2(step.x, -step.y), level);
	return sqrt(min(lightness(sum) / 4.0, 1.4));
}

vec2 slopeAt(vec2 q, float wide) {
	vec2 e = vec2(wide * 2.0, 0.0);
	return vec2(
		heightAt(q + e.xy, wide) - heightAt(q - e.xy, wide),
		heightAt(q + e.yx, wide) - heightAt(q - e.yx, wide)
	) / (4.0 * wide);
}

void main() {
	vec2 q = (gl_FragCoord.xy - 0.5 * whole) / unit;
	vec3 c = lookedUp(gl_FragCoord.xy / whole, 0.0);
	float raised = lamps.y * 0.34;
	vec2 slope = 0.2 * slopeAt(q, 0.004) + 0.45 * slopeAt(q, 0.012) + 0.5 * slopeAt(q, 0.04);
	vec3 up = normalize(vec3(-slope * raised, 1.0));
	float high = heightAt(q, 0.012) * raised;
	vec3 light = vec3(1.0 - 0.96 * lamps.x);
	vec3 shine = vec3(0.0);
	float given = 0.0;

	for (int i = 0; i < ${MOST_LAMPS}; i++) {
		if (dot(lampColors[i], vec3(1.0)) <= 0.0) {
			continue;
		}

		given += lightness(lampColors[i]) * 4.0;
		vec4 lamp = lampPlaces[i];
		// Every other one swings the other way.
		float side = (i & 1) == 0 ? 1.0 : -1.0;
		vec2 there = lamp.xy + lamp.w * vec2(side * sin(turn), 0.5 * sin(2.0 * turn));
		vec2 off = there - q;
		float tall = raised + 0.1 + 0.16 * lamp.z;
		vec3 way = normalize(vec3(off, tall - high));
		float far = length(off);
		float reached = 1.0 / sq(1.0 + dot(off, off) / (lamp.z * lamp.z));
		float hidden = 0.0;

		for (int k = 1; k <= ${SHADOW_LOOKS}; k++) {
			float along = sq(float(k) / ${SHADOW_LOOKS}.0) * min(far, 0.7);
			float over = heightAt(q + off / max(far, 0.0001) * along, 0.008 + along * 0.12) * raised;
			float ray = high + (tall - high) * along / max(far, 0.0001);
			hidden = max(hidden, (over - ray) / (0.02 + along * 0.32));
		}

		vec3 one = lampColors[i] * reached * (1.0 - 0.9 * smoothstep(0.0, 1.0, hidden));
		vec3 half_ = normalize(way + vec3(0.0, 0.0, 1.0));
		float met = max(dot(up, half_), 0.0);
		light += one * 2.9 * max(dot(up, way), 0.0) / pow(max(way.z, 0.05), 0.5);
		shine += one * (0.75 * pow(met, 90.0) + 0.1 * pow(met, 14.0));
	}

	// In the dark a color deepens before it goes, or yellow turns olive.
	float dim = 1.0 - clamp(lightness(light), 0.0, 1.0);
	vec3 deep = pow(max(c, 0.0), vec3(1.0 + 0.55 * dim)) * (1.0 + 0.5 * dim);
	vec3 lit = deep * light + shine * (0.015 + 0.8 * sqrt(clamp(lightness(c), 0.0, 1.0)));
	// More light than a screen can show gives way all at once, not a color at a time, so warm stays warm.
	float most = max(max(lit.r, lit.g), max(lit.b, 0.0001));
	float less = most > 0.6 ? (0.6 + 0.6 * (1.0 - exp((0.6 - most) / 0.6))) / most : 1.0;
	// As the last lamp goes out it's just the picture that went in.
	color = vec4(lit * mix(1.0, less, clamp(lamps.x * 4.0 + given, 0.0, 1.0)), 1.0);
}`;
