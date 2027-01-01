import { OVER_PARTS } from "./overParts";

/**
 * The picture in still water that drops fall on.
 * Each leaves rings that widen and die away, and what's in the water bends over them.
 */
export const PUDDLE = `${OVER_PARTS}
uniform vec4 puddle;
/** From right above it, or from beside it. */
uniform vec2 puddleTrait;
uniform float puddleSpeed;

/** How steep the rings of one size make the water, and how much of a splash there is. */
vec3 ringsAt(vec2 p, float side, int layer, float share, float fine) {
	vec2 g = p / side + float(layer) * vec2(0.31, 0.57);
	ivec2 first = ivec2(floor(g - 0.5));
	vec3 sum = vec3(0.0);

	for (int i = 0; i < 4; i++) {
		ivec2 o = first + ivec2(i & 1, i >> 1);
		// Another one falls each time the last has died away, and a whole number of them in a loop.
		vec4 own = chances(o, layer);
		float times = max(floor(lasts * puddleSpeed / mix(0.65, 1.25, own.x) + 0.5), 1.0);
		float round_ = times * turn / TAU + own.y;
		float age = fract(round_);
		vec4 its = chances(ivec2(o.x, o.y * 64 + oneOf(floor(round_), times)), layer + 1);
		float there = smoothstep(0.0, 0.1, share - its.x);

		if (there <= 0.0) {
			continue;
		}

		vec2 middle = vec2(o) + 0.5 + 0.5 * (its.yz - 0.5);
		vec2 off = g - middle;
		float d = length(off);
		if (d > 0.75) {
			continue;
		}

		float strong = there * mix(0.55, 1.0, its.w);
		float reach = 0.72 * (1.0 - (1.0 - age) * (1.0 - age) * 0.75) - 0.18;
		reach = max(reach, 0.0) * mix(0.75, 1.0, strong);
		// A few rings inside the first, closer together and fainter.
		float in_ = reach - d;
		float length_ = mix(0.05, 0.1, age);
		float packet = smoothstep(-0.5 * length_, 0.4 * length_, in_) * exp(-max(in_, 0.0) / (length_ * 1.9));
		float dies = pow(1.0 - age, 1.4) * smoothstep(0.0, 0.05, age) * smoothstep(0.75, 0.6, d);
		float clear_ = smoothstep(1.5, 4.0, length_ * side * unit * fine);
		sum.xy += off / max(d, 0.001) * cos(in_ / length_ * TAU) * packet * dies * strong * clear_;
		// The drop itself, and what it throws up as it lands.
		float lands = smoothstep(0.09, 0.0, age) * strong;
		sum.z += lands * smoothstep(0.022, 0.0, abs(d - 0.025 - age * 0.8)) * 0.6;
		sum.z += lands * smoothstep(0.022, 0.0, d) * 0.5;
	}

	return sum;
}

void main() {
	vec2 q = (gl_FragCoord.xy - 0.5 * whole) / unit;
	float many = puddle.x;
	float tilt = puddleTrait.x;
	float foot = -0.5 * whole.y / unit;
	// From beside it, what's farther up is farther off.
	float near = 1.0 - 0.78 * tilt * clamp((q.y - foot) * unit / whole.y, 0.0, 1.0);
	float flat_ = mix(1.0, 2.1, tilt);
	vec2 p = vec2(q.x, flat_ * (q.y - foot)) / near;
	float fine = near * near / flat_;
	float size = mix(0.45, 1.7, puddle.y);

	vec3 rings = ringsAt(p, 0.92 * size, 200, 1.1 * many, fine) * 2.9;
	rings += ringsAt(p, 0.5 * size, 210, 1.1 * many, fine) * 2.4;
	rings += ringsAt(p, 0.27 * size, 220, 1.1 * many, fine) * 1.9;

	// The water is never quite still.
	vec2 swell = vec2(
		sin(p.y * 3.1 + 1.3 * sin(p.x * 1.1 + turn) + turn),
		cos(p.x * 1.7 + p.y * 2.3 - turn + 0.9 * sin(p.y * 1.9 - turn))
	);
	float still = min(many * 3.0, 1.0);
	vec2 steep = rings.xy + swell * 0.07 * still;
	vec2 moved = steep * vec2(0.09, mix(0.09, 0.17, tilt)) * mix(1.0, near, 0.7);
	// Light lies drawn out in water seen from beside it.
	vec3 c = vec3(0.0);

	for (int i = 0; i < 6; i++) {
		float off = (float(i) - 2.5) * (0.006 + 0.055 * tilt) * still * (0.6 + length(steep));
		c += seen(q + moved + vec2(off * (float(i & 1) - 0.5) * 0.5, off), levelOf((0.004 + 0.02 * tilt) * still)) / 6.0;
	}


	// A side that leans up has the light from above in it, and the other is in its own shade.
	vec3 light = ownLight(seen(q + vec2(0.0, 0.35), levelOf(0.3)));
	float leans = dot(rings.xy + swell * 0.02 * still, vec2(-0.25, 0.97));
	float own = lightness(c);
	c *= 1.0 - 0.5 * clamp(-leans, 0.0, 1.0);
	c += (light * 1.2 + toneAt(0.6) * 0.04) * max(leans, 0.0) * (1.0 - 0.6 * smoothstep(0.5, 1.0, own));
	float glint = pow(clamp(leans * 1.5, 0.0, 1.0), 4.0) * 0.8 + min(rings.z, 1.0) * 0.8;
	c += toneAt(1.0) * glint * (0.12 + 1.1 * min(lightness(light), 0.8));
	color = vec4(c, 1.0);
}`;
