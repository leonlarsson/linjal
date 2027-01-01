import { OVER_PARTS } from "./overParts";

/**
 * Rain on a fogged window, with the picture behind it a little out of focus.
 * Each drop is a lens that shows what's behind it small and upside down, and those that touch run into one.
 * They land, hang there and dry, and a few run down and wipe the fog away.
 */
export const RAIN = `${OVER_PARTS}
uniform vec4 rain;
/** How fogged the window is, and how far out of focus what's behind it. */
uniform vec2 rainTrait;

/** How firmly drops hold on to their own shape where they touch. */
const float FIRM = 9.0;

/** All the drops at a place in one: which way off its middle that is, and how wide it is, each by how much counts. */
vec4 pool = vec4(0.0);
/** How much of the fog was wiped away here. */
float wet = 0.0;
/** How large it all is. */
float size;

/** Adds a drop, whose edge is 1 away from its middle. */
void addDrop(vec2 off, float wide, float less) {
	float r = length(off) + less;

	if (r < 1.7) {
		float counts = exp(FIRM * (1.0 - r));
		pool += vec4(off, wide, 1.0) * counts;
	}
}

/** The drops of one size that stay where they land, until they've dried. */
void addStill(vec2 q, float side, int layer, float share) {
	vec2 g = q / side + float(layer) * 0.71;
	ivec2 o = ivec2(floor(g));
	vec4 own = chances(o, layer);
	// With more of them, one that's new grows from nothing.
	float grown = smoothstep(0.0, 0.08, share - own.x);

	if (grown <= 0.0) {
		return;
	}

	vec4 more = chances(o, layer + 1);
	float times = max(floor(lasts / mix(8.0, 19.0, more.x) + 0.5), 1.0);
	float age = fract(times * turn / TAU + more.y);
	// It lands all at once, a little too wide, and dries slowly.
	grown *= smoothstep(0.0, 0.012, age) * (1.0 - smoothstep(0.72, 1.0, age)) * (1.0 + 0.3 * exp(-age * 90.0));
	float wide = mix(0.11, 0.37, sq(own.y)) * grown;
	vec2 off = g - vec2(o) - 0.5 - (0.5 - wide * 1.3) * 2.0 * (own.zw - 0.5);
	float angle = atan(off.y, off.x);
	float phase = TAU * more.z;
	// What hangs on glass is a little heavier below, and no two are as round.
	float round_ = 1.0 + 0.11 * sin(angle * 2.0 + phase) + 0.07 * sin(angle * 3.0 - phase * 2.0) - 0.09 * sin(angle);
	wide *= side;
	// What runs by takes a small one along, and a much larger one it touches has it in it already.
	float less = smoothstep(0.1, 0.5, wet) * smoothstep(0.036, 0.022, wide / size);

	if (pool.w > 0.0) {
		less = max(less, smoothstep(-0.05, 0.2, log(pool.w) / FIRM) * smoothstep(0.7, 0.35, wide * pool.w / pool.z));
	}

	addDrop(off * side / max(wide * round_, 0.0001), wide, less);
}

/** One that runs down, and the beads it left on its way. */
void addRunning(vec2 q, float side, int layer, float share) {
	float high = side * 9.0;
	float across = q.x / side + float(layer) * 0.37;
	int column = int(floor(across));
	float down = q.y / high + chance(ivec2(column, 0), layer);
	ivec2 o = ivec2(column, int(floor(down)));
	vec4 own = chances(o, layer + 1);
	float grown = smoothstep(0.0, 0.08, share - own.x);

	if (grown <= 0.0) {
		return;
	}

	// It runs straight down, from a place of its own across.
	float aside = 0.5 * (own.y - 0.5);
	float x = (across - float(column) - 0.5 - aside) * side;
	// From the top of its cell down, in the drop's own lengths.
	float y = (1.0 - (down - float(o.y))) * high;
	float times = max(floor(lasts / 12.0 + 0.5), 1.0);
	float along = fract(times * turn / TAU + own.z);
	float most = side * mix(0.13, 0.23, own.w) * grown;
	// It gathers, lets go, and slides by fits and starts, less of it all the time.
	float gone = clamp((along - 0.3) / 0.66, 0.0, 1.0);
	float slid = gone - 0.75 * sin(gone * TAU * 3.0) / (TAU * 3.0);
	float from = most * 2.0;
	float to = from + slid * (high - most * 4.0);
	float wide = most * smoothstep(0.0, 0.28, along) * (1.0 - 0.5 * gone) * smoothstep(1.0, 0.94, along);

	if (wide <= 0.0) {
		return;
	}

	// What it wiped fogs up again behind it, from its ragged edges in.
	float behind = (to - y) / high;
	float since = 1.0 - smoothstep(0.1, 0.9, behind);
	float dries = smoothstep(1.0, 0.8, along);
	float step_ = y / most * 0.45;
	ivec2 edge = ivec2(int(floor(step_)), column * 7 + o.y);
	float ragged = mix(0.68, 1.0, mix(chance(edge, layer + 2), chance(edge + ivec2(1, 0), layer + 2), smoothstep(0.0, 1.0, fract(step_))));
	float way = smoothstep(most * ragged, most * (ragged - 0.3), abs(x) + most * 0.35 * (1.0 - since));
	wet = max(wet, way * smoothstep(-0.02, 0.01, behind) * smoothstep(from - most, from + most, y) * smoothstep(0.0, 0.35, since) * dries);

	vec2 off = vec2(x, to - y);
	// Its tail draws out above it as it goes.
	off.y *= off.y > 0.0 ? 1.0 / (1.0 + 1.1 * smoothstep(0.0, 0.1, gone)) : 1.0;
	off.x /= mix(1.0, 0.7, smoothstep(0.0, 1.6, off.y / wide));
	addDrop(off / wide, wide, 0.0);

	if (behind < 0.0 || y < from) {
		return;
	}

	// Beads it left behind, each where it was, until they've dried.
	float apart = most * 1.35;
	float bead = floor(y / apart);
	vec4 its = chances(ivec2(int(bead), o.x + o.y * 31), layer + 3);
	float at = (bead + 0.5 + 0.3 * (its.x - 0.5)) * apart;
	float small = most * mix(0.1, 0.5, its.x * its.x) * step(0.35, its.z) * smoothstep(0.85, 0.2, behind) * dries;
	float beside = x - most * 0.35 * (its.y - 0.5);
	addDrop(vec2(beside, at - y) / max(small, 0.0001), small, 0.0);
}

/** The finest of it, too small to see anything in: how much lighter or darker each leaves the fog. */
float dewAt(vec2 q, float side, int layer) {
	// Its rows lie askew, each moved by its own, so they can't be told.
	vec2 way = vec2(cos(float(layer)), sin(float(layer)));
	vec2 g = vec2(q.x * way.x + q.y * way.y, q.y * way.x - q.x * way.y) / side;
	g.x += 0.5 * chance(ivec2(int(floor(g.y)), 0), layer + 1);
	vec4 own = chances(ivec2(floor(g)), layer);
	float wide = mix(0.1, 0.42, own.x * own.x) * step(own.w, 0.8);
	vec2 off = (fract(g) - 0.5 - (0.5 - wide) * 2.0 * (own.yz - 0.5)) / max(wide, 0.0001);
	off = vec2(off.x * way.x - off.y * way.y, off.x * way.y + off.y * way.x);
	float r = dot(off, off);
	return (1.0 - smoothstep(0.5, 1.0, r)) * (0.2 - 0.95 * off.y) * smoothstep(2.0, 5.0, side * unit);
}

void main() {
	vec2 q = (gl_FragCoord.xy - 0.5 * whole) / unit;
	size = mix(0.45, 1.9, rain.y);
	float many = rain.x;
	addRunning(q, 0.21 * size, 40, 0.75 * many);
	addRunning(q + vec2(0.07, 0.4), 0.13 * size, 50, 0.6 * many);
	addRunning(q + vec2(0.03, 0.9), 0.075 * size, 60, 0.45 * many);
	addStill(q, 0.25 * size, 70, 0.4 * many);
	addStill(q, 0.15 * size, 80, 0.55 * many);
	addStill(q, 0.09 * size, 90, 0.65 * many);
	addStill(q, 0.053 * size, 100, 0.8 * many);
	addStill(q, 0.031 * size, 110, 0.9 * many);

	float fog = rainTrait.x * min(many * 3.0, 1.0);
	float here = fog * (1.0 - wet);
	vec3 wide = ownLight(blurred(q, 0.9));
	vec3 c = blurred(q, 0.002 + 0.2 * (here + 0.12 * fog));
	// Fog is full of the light from all round it, and clear glass isn't.
	c = mix(c, wide * 1.04 + toneAt(0.4) * 0.03, 0.34 * here);
	c *= 1.0 + 0.5 * here * (dewAt(q, 0.022 * size, 120) + dewAt(q, 0.012 * size, 124));
	// Where the two meet, a little water stands and shines.
	c += wide * 0.35 * fog * wet * (1.0 - wet);

	float near = pool.w > 0.0 ? log(pool.w) / FIRM : -1.0;

	if (near > -0.35) {
		vec2 off = pool.xy / pool.w;
		float across = pool.z / pool.w;
		float r = 1.0 - near;
		float inside = smoothstep(0.0, max(1.5 / (across * unit), 0.03), near) * smoothstep(0.4, 0.9, across * unit);
		// Glass right beside a drop is in its shade.
		c *= 1.0 - 0.22 * smoothstep(-0.35, 0.0, near) * smoothstep(0.3, -0.8, off.y);

		if (inside > 0.0) {
			r = clamp(r, 0.0, 1.0);
			off *= r / max(length(off), 0.0001);
			// The nearer its edge, the farther round it looks, and colors part a little there.
			vec2 turned_ = off * (0.13 + 0.55 * r * r) * mix(0.5, 1.15, smoothstep(0.0, 0.08, across));
			float level = levelOf(across * 0.04);
			vec3 lens = seen(q - turned_, level);
			lens.r = mix(lens.r, seen(q - turned_ * 1.16, level).r, 0.8);
			lens.b = mix(lens.b, seen(q - turned_ * 0.84, level).b, 0.8);
			float edge = smoothstep(0.5, 1.0, r);
			lens *= 1.0 - 0.68 * edge * (0.62 + 0.38 * off.y);
			// The light above it shines out at its foot, and off its shoulder.
			vec3 light = blurred(q + vec2(0.0, 0.25), 0.6) + 0.03 * toneAt(1.0);
			lens += light * 0.75 * smoothstep(0.3, 0.93, r) * smoothstep(0.2, -0.95, off.y) * (1.0 - smoothstep(0.93, 1.0, r));
			float glint = smoothstep(0.24, 0.06, length(off - vec2(-0.34, 0.42)));
			glint += 0.35 * smoothstep(0.12, 0.03, length(off - vec2(0.3, -0.5)));
			lens += toneAt(1.0) * (0.14 + 1.4 * min(lightness(light), 0.7)) * glint;
			c = mix(c, lens, inside);
		}
	}

	color = vec4(c, 1.0);
}`;
