import { MOST_EFFECT_PLACES } from "#/doc/gradients/gradientSchema";

import { OVER_PARTS } from "./overParts";

/** How many waves are on their way from each place at once. */
const WAVES = 4;

/**
 * Rings that go out from a few places, as on still water, with the picture lying on that.
 * Light catches their edges.
 * Each is where the one before it was by the end of the loop, so that ends as it began.
 */
export const RIPPLES = `${OVER_PARTS}
uniform vec4 ripples;
/** How much it's looked at from aside, along the water. */
uniform vec2 ripplesTrait;
/** Where they go out from, and how much of each there is. */
uniform vec3 ripplesPlaces[${MOST_EFFECT_PLACES}];

void main() {
	vec2 q = (gl_FragCoord.xy - 0.5 * whole) / unit;
	float wide = mix(0.06, 0.34, ripples.y);
	float flat_ = mix(1.0, 3.2, ripplesTrait.x);
	vec2 slope = vec2(0.0);
	vec2 toLight = normalize(vec2(-0.5, 0.85));
	float unlit = 1.0;
	float shade = 0.0;

	for (int i = 0; i < ${MOST_EFFECT_PLACES}; i++) {
		if (ripplesPlaces[i].z <= 0.0) {
			continue;
		}

		vec2 off = q - ripplesPlaces[i].xy;
		off.y *= flat_;
		float far = length(off);
		vec2 way = off / max(far, 0.0001);

		for (int k = 0; k < ${WAVES}; k++) {
			// Each goes out all the way while the loop goes round once, and the next is well behind it.
			float gone = fract(turn / TAU + (float(k) + 0.31 * float(i)) / ${WAVES}.0 + 0.09);
			float at = (far - gone * 2.1) / (wide * (0.7 + 0.8 * gone));
			float high = exp(-at * at * 0.34) * smoothstep(0.0, 0.08, gone) * pow(1.0 - gone, 1.35) * smoothstep(0.0, wide, far);
			float steep = sin(at * 3.1) * high * ripplesPlaces[i].z * ripples.x * 1.7;
			slope += way * steep;
			// Some of the light comes from all round, or only two pieces of each ring would show.
			float lit = 0.74 * steep * dot(way, toLight) + 0.3 * abs(steep);
			// Each is lit by itself, so where two cross there's no spot that burns.
			unlit *= 1.0 - 0.72 * smoothstep(0.02, 1.05, lit) * smoothstep(0.02, 0.5, lit);
			shade = max(shade, -lit);
		}
	}

	// What's hardly a wave bends nothing, or every line under it would tremble.
	vec2 there = q - slope * min(length(slope) * 1.6, 1.0) * wide * 0.15 * vec2(1.0, 1.0 / flat_);
	vec3 c = seen(there, 0.0);
	float bright = 1.0 - unlit;
	// The side away from the light is darker, and the other shines in the gradient's own colors.
	c *= 1.0 - 0.62 * min(shade, 1.0);
	c += toneAt(0.45 + 0.55 * bright) * bright * (1.0 - 0.45 * clamp(c, 0.0, 1.0));
	color = vec4(c, 1.0);
}`;
