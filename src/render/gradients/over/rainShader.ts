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
uniform float rainSpeed;

/** How firmly drops hold on to their own shape where they touch. */
const float FIRM = 9.0;

/** All the drops at a place in one: which way off its middle that is, and how wide it is, each by how much counts. */
vec4 pool = vec4(0.0);
/** Which way again, but going over from one to the next slowly, so two that join look like one. */
vec3 bulge = vec3(0.0);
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
		bulge += vec3(off, 1.0) * exp(5.0 * (1.0 - r)) * smoothstep(1.35, 1.0, r);
	}
}

/** One that runs down its column: all of this is as long as in the picture, and down from the top of its cell. */
struct Runner {
	/** How far beside it and down a place is. */
	vec2 at;
	float high;
	/** How wide it is at most, and now; where it started, and where it is. */
	float most;
	float wide;
	float from;
	float to;
	float along;
	float gone;
	/** How much of what it did to the window there's still to see. */
	float dries;
	ivec2 cell;
};

/** The one whose column a place is in, or one of no width. */
Runner runnerAt(vec2 q, float side, int layer, float share) {
	Runner one;
	one.high = side * 9.0;
	float across = q.x / side + float(layer) * 0.37;
	int column = int(floor(across));
	float down = q.y / one.high + chance(ivec2(column, 0), layer);
	one.cell = ivec2(column, int(floor(down)));
	vec4 own = chances(one.cell, layer + 1);
	float grown = smoothstep(0.0, 0.08, share - own.x);
	// It runs straight down, from a place of its own across.
	one.at.x = (across - float(column) - 0.5 - 0.5 * (own.y - 0.5)) * side;
	one.at.y = (1.0 - (down - float(one.cell.y))) * one.high;
	float times = max(floor(lasts * rainSpeed / 12.0 + 0.5), 1.0);
	one.along = fract(times * turn / TAU + own.z);
	one.most = side * mix(0.13, 0.23, own.w) * grown;
	// It gathers, lets go, and slides by fits and starts, less of it all the time.
	one.gone = clamp((one.along - 0.3) / 0.66, 0.0, 1.0);
	float slid = one.gone - 0.75 * sin(one.gone * TAU * 3.0) / (TAU * 3.0);
	one.from = one.most * 2.0;
	one.to = one.from + slid * (one.high - one.most * 4.0);
	one.wide = one.most * smoothstep(0.0, 0.28, one.along) * (1.0 - 0.5 * one.gone) * smoothstep(1.0, 0.94, one.along);
	one.dries = smoothstep(1.0, 0.8, one.along);
	return one;
}

/** The sizes of those that run down: how wide their columns are, how many run, and where they begin. */
const vec4 RUNS[3] = vec4[3](vec4(0.21, 0.75, 0.0, 0.0), vec4(0.13, 0.6, 0.07, 0.4), vec4(0.075, 0.45, 0.03, 0.9));

Runner runnerOf(int i, vec2 q) {
	return runnerAt(q + RUNS[i].zw, RUNS[i].x * size, 40 + 10 * i, RUNS[i].y * rain.x);
}

/** How much of a drop is left by those that ran over its middle: all of it goes with them, or none. */
float leftOf(vec2 middle, float wide) {
	float left = 1.0;

	for (int i = 0; i < 3; i++) {
		Runner one = runnerOf(i, middle);

		if (abs(one.at.x) < one.most + 0.5 * wide && wide < one.most * 1.4) {
			float passed = smoothstep(-one.most - wide, 0.4 * one.most, one.to - one.at.y);
			passed *= smoothstep(-one.most - wide, 0.0, one.at.y - one.from) * smoothstep(0.0, 0.28, one.along);
			left = min(left, 1.0 - passed * one.dries);
		}
	}

	return left;
}

/** The drops of one size that stay where they land, until they've dried. */
void addStill(vec2 q, float side, int layer, float share) {
	vec2 g = q / side + float(layer) * 0.71;
	ivec2 o = ivec2(floor(g));
	vec4 own = chances(o, layer);
	// With more of them, one that's new grows from nothing.
	float grown = smoothstep(0.0, 0.08, share - own.x);
	float most = mix(0.11, 0.37, sq(own.y));
	vec2 off = (g - vec2(o) - 0.5 - (0.5 - most * 1.3) * 2.0 * (own.zw - 0.5)) * side;
	most *= side;

	if (grown <= 0.0 || length(off) > most * 2.2) {
		return;
	}

	vec4 more = chances(o, layer + 1);
	float times = max(floor(lasts * rainSpeed / mix(8.0, 19.0, more.x) + 0.5), 1.0);
	float age = fract(times * turn / TAU + more.y);
	// It lands all at once, a little too wide, and dries slowly.
	grown *= smoothstep(0.0, 0.012, age) * (1.0 - smoothstep(0.72, 1.0, age)) * (1.0 + 0.3 * exp(-age * 90.0));
	float wide = most * grown * leftOf(q - off, most);
	float angle = atan(off.y, off.x);
	float phase = TAU * more.z;
	// What hangs on glass is a little heavier below, and no two are as round.
	float round_ = 1.0 + 0.11 * sin(angle * 2.0 + phase) + 0.07 * sin(angle * 3.0 - phase * 2.0) - 0.09 * sin(angle);
	// A much larger one it touches has it in it already.
	float less = pool.w > 0.0 ? smoothstep(-0.05, 0.2, log(pool.w) / FIRM) * smoothstep(0.7, 0.35, wide * pool.w / pool.z) : 0.0;
	addDrop(off / max(wide * round_, 0.0001), wide, less);
}

/** One that runs down, and the beads it left on its way. */
void addRunning(Runner one, int layer) {
	if (one.wide <= 0.0) {
		return;
	}

	float x = one.at.x;
	float y = one.at.y;
	// What it wiped fogs up again behind it, from its ragged edges in.
	float behind = (one.to - y) / one.high;
	float since = 1.0 - smoothstep(0.1, 0.9, behind);
	float step_ = y / one.most * 0.45;
	ivec2 edge = ivec2(int(floor(step_)), one.cell.x * 7 + one.cell.y);
	float ragged = mix(0.68, 1.0, mix(chance(edge, layer + 2), chance(edge + ivec2(1, 0), layer + 2), smoothstep(0.0, 1.0, fract(step_))));
	float way = smoothstep(one.most * ragged, one.most * (ragged - 0.3), abs(x) + one.most * 0.35 * (1.0 - since));
	wet = max(wet, way * smoothstep(-0.02, 0.01, behind) * smoothstep(one.from - one.most, one.from + one.most, y) * smoothstep(0.0, 0.35, since) * one.dries);

	vec2 off = vec2(x, one.to - y);
	// Its tail draws out above it as it goes.
	off.y *= off.y > 0.0 ? 1.0 / (1.0 + 1.1 * smoothstep(0.0, 0.1, one.gone)) : 1.0;
	off.x /= mix(1.0, 0.7, smoothstep(0.0, 1.6, off.y / one.wide));
	addDrop(off / one.wide, one.wide, 0.0);

	// Beads it left behind, each where it was, until they've dried.
	float apart = one.most * 1.35;
	float bead = floor(y / apart);
	vec4 its = chances(ivec2(int(bead), one.cell.x + one.cell.y * 31), layer + 3);
	float at = (bead + 0.5 + 0.2 * (its.x - 0.5)) * apart;
	float past = (one.to - at) / one.high;
	float small = one.most * mix(0.1, 0.45, its.x * its.x) * step(0.35, its.z) * step(one.from, at);
	small *= smoothstep(0.0, 0.02, past) * smoothstep(0.85, 0.2, past) * one.dries;
	float beside = x - one.most * 0.35 * (its.y - 0.5);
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

	for (int i = 0; i < 3; i++) {
		addRunning(runnerOf(i, q), 40 + 10 * i);
	}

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
			// Halfway between two that run into one it looks straight through, as at the middle of each.
			off = bulge.xy / max(bulge.z, 0.0001);
			off *= min(r / max(length(off), 0.0001), 1.0);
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
