import { OVER_PARTS } from "./overParts";

/** How many depths rain falls at, from near to far. */
const DEPTHS = 6;

/**
 * Rain in the air: streaks at several depths, lit by what's behind them, and mist where it's far off.
 * It falls as fast however long the loop is, and comes round whole.
 */
export const DOWNPOUR = `${OVER_PARTS}
uniform vec4 downpour;
/** How much mist there is. */
uniform vec2 downpourTrait;
uniform float downpourSpeed;

/** Smooth noise that comes round again after so many rows. */
float roundNoise(vec2 p, float rows, int layer) {
	vec2 i = floor(p);
	vec2 f = p - i;
	vec2 u = f * f * (3.0 - 2.0 * f);
	int x = int(i.x);
	int low = oneOf(i.y, rows);
	int high = oneOf(i.y + 1.0, rows);
	return mix(
		mix(chance(ivec2(x, low), layer), chance(ivec2(x + 1, low), layer), u.x),
		mix(chance(ivec2(x, high), layer), chance(ivec2(x + 1, high), layer), u.x),
		u.y
	);
}

/** How much of a place the streaks of one depth take up, and how far across its streak it is. */
vec2 streaksAt(vec2 p, int depth, float scale, float share) {
	float near = 1.0 - float(depth) / ${DEPTHS - 1}.0;
	float side = 0.1 * scale;
	float across = p.x / side + float(depth) * 0.37;
	float column = floor(across);
	vec4 own = chances(ivec2(int(column), 0), depth + 90);
	float length_ = scale * mix(0.5, 0.95, own.x) * mix(0.7, 0.55, near);
	float high = length_ * 1.9;
	// A whole number of them goes by in a loop.
	float fast = mix(2.2, 4.6, near) * mix(0.88, 1.12, own.y);
	float rows = max(floor(fast * lasts * downpourSpeed / high + 0.5), 1.0);
	float down = p.y / high + rows * turn / TAU + 7.0 * own.z;
	float row = floor(down);
	vec4 its = chances(ivec2(int(column), oneOf(row, rows)), depth + 100);
	float there = smoothstep(0.0, 0.1, share - its.x);

	if (there <= 0.0) {
		return vec2(0.0);
	}

	// The nearest are out of focus, and none is thinner than can be drawn.
	float wide = side * mix(0.045, 0.085, near * near) * mix(0.7, 1.3, its.y);
	float drawn = max(wide, 0.7 / unit);
	float x = (across - column - 0.5 - 0.7 * (its.z - 0.5)) * side / drawn;
	float y = (down - row) * high / length_ - 0.05;
	float along = smoothstep(0.0, 0.05, y) * (1.0 - smoothstep(0.15, 1.0, y));
	float body = exp(-x * x * mix(1.4, 0.9, near)) * along * there;
	return vec2(body * wide / drawn * mix(0.5, 1.0, its.w), x);
}

void main() {
	vec2 q = (gl_FragCoord.xy - 0.5 * whole) / unit;
	vec3 c = seen(q, 0.0);
	float many = downpour.x;
	float size = mix(0.45, 1.5, downpour.y);
	// Straight down, or slanted by the wind.
	vec2 p = vec2(q.x * downpour.z - q.y * downpour.w, q.x * downpour.w + q.y * downpour.z);

	// Gusts go over it, each depth in its own time.
	float gust = sin(p.x * 1.3 + 1.7 * sin(turn) + 0.6) + 0.7 * sin(p.x * 2.9 - 1.3 * sin(turn + 2.0) + 2.0);
	float heavy = clamp(0.5 + 0.25 * gust, 0.0, 1.0);

	// What's far off is a curtain, too fine to tell its drops apart.
	float rows = max(floor(lasts * downpourSpeed * 5.0 + 0.5), 1.0);
	float curtain = roundNoise(vec2(p.x * 46.0, p.y * 2.2 + rows * turn / TAU), rows, 160);
	curtain = mix(curtain, roundNoise(vec2(p.x * 97.0 + 5.0, p.y * 3.4 + rows * 2.0 * turn / TAU), rows * 2.0, 161), 0.45);
	float veil = downpourTrait.x * min(many * 2.5, 1.0);
	vec3 wide = ownLight(blurred(q + vec2(0.0, 0.08), 0.7));
	float low = smoothstep(1.1, -1.2, q.y);
	float mist = veil * (0.2 + 0.5 * low) * mix(0.72, 1.1, heavy);
	c = mix(c, wide * 1.06 + toneAt(0.4) * 0.03, min(mist, 0.85));
	vec3 lit = wide + 0.35 * seen(q + vec2(0.0, 0.3), levelOf(0.3));
	c += lit * (curtain - 0.5) * many * (0.14 + 0.3 * veil) * (0.5 + heavy);

	float cover = 0.0;
	float bend = 0.0;

	for (int i = ${DEPTHS - 1}; i >= 0; i--) {
		float scale = size * pow(0.66, float(i));
		float share = many * mix(0.5, 0.95, float(i) / ${DEPTHS - 1}.0) * (0.45 + 0.8 * heavy);
		vec2 one = streaksAt(p, i, scale, share);
		float shown = one.x * mix(0.85, 0.42, float(i) / ${DEPTHS - 1}.0);
		bend = mix(bend, one.y * 0.05, shown);
		cover += shown * (1.0 - cover);
	}

	// Each drop has the light round it in it, most of all from above.
	vec3 above = seen(q + vec2(bend, 0.35), levelOf(0.16));
	vec3 drop = max(above, wide) * 1.25 + toneAt(0.78) * (0.05 + 0.4 * lightness(wide));
	// On what's already light it's seen by being a little darker.
	float pale = smoothstep(0.35, 0.85, lightness(c));
	drop = mix(drop, min(above, c) * 0.72, pale * 0.8);
	color = vec4(mix(c, drop, min(cover, 1.0)), 1.0);
}`;
