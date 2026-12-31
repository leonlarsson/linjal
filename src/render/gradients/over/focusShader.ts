import { SHARP_REACH } from "#/doc/gradients/gradientEffects";
import { MOST_EFFECT_PLACES } from "#/doc/gradients/gradientSchema";

import { OVER_PARTS, SMALL_SEEN } from "./overParts";

/** How far a point opens where the small picture of it all begins to take over, and where it has. */
const [TAKES_OVER, HAS_TAKEN] = [0.014, 0.034];

const FOCUS_PARTS = `
uniform vec4 focus;
/** How many discs there are, and how much of a line what's sharp is. */
uniform vec2 focusTrait;
uniform vec3 focusPlaces[${MOST_EFFECT_PLACES}];

/** How wide a point at a place opens. */
float openedAt(vec2 q) {
	vec2 off = q - focusPlaces[0].xy;
	float beside = dot(off, vec2(-focus.w, focus.z));
	float far = mix(length(off), abs(beside), focusTrait.y);
	float sharp = mix(${SHARP_REACH.least}, ${SHARP_REACH.most}, focus.y);
	float by = clamp((far - sharp) / 1.15, 0.0, 1.0);
	return focus.x * 0.34 * by * (2.0 - by);
}

/** What a place comes to when each point round it opens as wide as it does there. */
vec3 meltedAt(vec2 q, float wide, int looks) {
	float level = levelOf(wide * 3.2 / sqrt(float(looks)));
	vec3 sum = vec3(0.0);
	float all = 0.0;

	for (int i = 0; i < looks; i++) {
		float r = sqrt((float(i) + 0.5) / float(looks)) * wide;
		float angle = float(i) * 2.399963;
		vec2 there = q + vec2(cos(angle), sin(angle)) * r;
		vec3 c = seen(there, level);
		// What's sharp doesn't spread over what isn't, and what's bright counts for more.
		float share = clamp((openedAt(there) - r) / (0.3 * wide) + 1.0, 0.0, 1.0);
		share *= 1.0 + 5.0 * sq(max(lightness(c) - 0.25, 0.0));
		sum += c * share;
		all += share;
	}

	return sum / max(all, 0.0001);
}
`;

/** The picture out of focus, drawn small: only what's hardly out of focus needs it any finer. */
export const FOCUS_SMALL = `${OVER_PARTS}${FOCUS_PARTS}
void main() {
	vec2 q = (gl_FragCoord.xy - 0.5 * whole) / unit;
	float wide = openedAt(q);
	color = vec4(wide < ${TAKES_OVER} ? seen(q, 0.0) : meltedAt(q, wide, 110), 1.0);
}`;

/**
 * One place is sharp, and the rest is out of focus: each point of it opens into a round disc.
 * A gradient has few points of light to do that, so some of what's bright in it is taken for them.
 */
export const FOCUS = `${OVER_PARTS}${SMALL_SEEN}${FOCUS_PARTS}
/** The discs of one size: each in a cell of its own, in the color of what's there. */
vec3 discsAt(vec2 q, float side, int layer) {
	vec2 g = q / side + float(layer) * 0.37;
	ivec2 o = ivec2(floor(g - 0.5));
	vec3 sum = vec3(0.0);

	for (int i = 0; i < 4; i++) {
		ivec2 at = o + ivec2(i & 1, i >> 1);

		if (chance(at, layer) > 0.12 + 0.88 * focusTrait.x) {
			continue;
		}

		vec2 off = (g - vec2(at) - 0.2 - 0.6 * vec2(chance(at, layer + 1), chance(at, layer + 2))) * side;
		vec2 middle = q - off;
		float wide = min(openedAt(middle) * mix(0.25, 0.85, chance(at, layer + 3)), side * 0.7);
		float far = length(off);

		if (far > wide) {
			continue;
		}

		vec3 own = seen(middle, levelOf(0.3));
		float phase = TAU * chance(at, layer + 4);
		float glint = 1.0 + 0.4 * (sin(turn + phase) - sin(phase));
		float strong = 0.1 + 1.1 * sq(sq(chance(at, layer + 5)));
		float edge = max(1.5 / unit, wide * mix(0.35, 0.04, strong));
		// A lens gathers a little more light at the rim of a disc.
		float rim = 0.6 + 0.4 * smoothstep(0.4, 0.95, far / wide);
		float bright = smoothstep(0.2, 0.9, sqrt(lightness(own))) * smoothstep(0.006, 0.05, wide);
		sum += own * bright * glint * strong * rim * smoothstep(wide, wide - edge, far);
	}

	return sum;
}

void main() {
	vec2 q = (gl_FragCoord.xy - 0.5 * whole) / unit;
	float wide = openedAt(q);
	float by = smoothstep(${TAKES_OVER}, ${HAS_TAKEN}, wide);
	vec3 c = wide * unit < 0.7 ? seen(q, 0.0) : by < 1.0 ? meltedAt(q, wide, 20) : vec3(0.0);
	c = by > 0.0 ? mix(c, smallAt(gl_FragCoord.xy / whole).rgb, by) : c;

	if (focusTrait.x > 0.0) {
		vec3 discs = discsAt(q, 0.42, 10) + discsAt(q, 0.27, 20) + discsAt(q, 0.16, 30);
		c += discs * focusTrait.x * (1.0 - 0.75 * clamp(c, 0.0, 1.0));
	}

	color = vec4(c, 1.0);
}`;
