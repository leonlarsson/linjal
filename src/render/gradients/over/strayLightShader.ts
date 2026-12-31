import { OVER_PARTS } from "./overParts";

/**
 * Warm light that got in at an edge, as where the back of an old camera lets some in.
 * Film takes the red of it first, then the rest, so it goes from deep red over orange to a pale gold.
 */
export const STRAY_LIGHT = `${OVER_PARTS}
uniform vec4 strayLight;
/** How much warmer it is than the gradient's own colors. */
uniform vec2 strayLightTrait;

/** A color as film takes it, by what it has most of: the rest of it is seen only in strong light. */
vec3 takenAs(vec3 c) {
	c /= max(max(c.r, c.g), max(c.b, 0.001));
	return c * c;
}

/** The warmest of the gradient's own colors, or the orange of film where none of them is warm. */
vec3 warmest() {
	vec4 sum = vec4(vec3(1.0, 0.3, 0.06), 1.0) * 0.05;

	for (int i = 0; i < 6; i++) {
		vec3 c = takenAs(toneAt(0.4 + 0.1 * float(i)));
		sum += vec4(c, 1.0) * sq(sq(max(c.r - max(c.g, c.b), 0.0) + 0.3 * max(c.r - c.b, 0.0)));
	}

	return sum.rgb / sum.a * vec3(1.0, 0.8, 0.8);
}

/** One glow at the edge: how much light it gives so far in and so far along, by how large it is each way. */
float glowAt(vec2 at, float along, vec2 wide, float phase) {
	vec2 off = at - vec2(-0.06, along + 0.07 * sin(turn + phase) - 0.07 * sin(phase));
	wide *= 1.0 + 0.1 * (sin(turn + phase * 1.7) - sin(phase * 1.7));
	return exp(-dot(off / wide, off / wide));
}

void main() {
	vec2 q = (gl_FragCoord.xy - 0.5 * whole) / unit;
	vec3 c = seen(q, 0.0);
	vec2 way = strayLight.zw;
	vec2 half_ = 0.5 * whole / unit;
	// How far in from the edge it came in at, and how far along that.
	vec2 at = vec2(dot(half_, abs(way)) - dot(q, way), dot(q, vec2(-way.y, way.x)));
	float side = dot(half_, abs(way.yx));
	float reach = mix(0.3, 1.5, strayLight.y);
	float much = 0.3 * glowAt(at, 0.05 * side, vec2(1.2 * reach, 1.5 * side), 0.4);
	much += 0.75 * glowAt(at, 0.45 * side, vec2(0.7 * reach, 0.5 * side), 1.9);
	much += 1.5 * glowAt(at, 0.3 * side, vec2(0.3 * reach, 0.62 * side), 3.1);
	much += 0.7 * glowAt(at, -0.7 * side, vec2(0.5 * reach, 0.28 * side), 4.6);
	much *= strayLight.x * smoothstep(-0.05, 0.2, strayLight.x) * 1.15;
	// Below half its warmth it goes toward the gradient's strongest color, and above toward the red of film.
	vec3 own = mix(takenAs(toneAt(0.55)), warmest(), smoothstep(0.0, 0.5, strayLightTrait.x));
	own = mix(own, vec3(1.0, 0.2, 0.03), smoothstep(0.5, 1.0, strayLightTrait.x));
	// The color it has most of comes first and the rest only with more light, so where it's dim it's deep, not gray.
	vec3 light = 1.0 - exp(-(0.35 + 2.3 * own) * pow(vec3(much), 1.0 + 2.2 * (1.0 - own)));
	float most = max(light.r, max(light.g, light.b));
	// Never all the way to white: the strongest of it is a pale kind of its own color.
	light *= mix(vec3(0.52), vec3(1.0), sqrt(own));
	color = vec4(c * (1.0 - 0.82 * most) + light, 1.0);
}`;
