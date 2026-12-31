import { OVER_PARTS } from "./overParts";

/**
 * Drops on a window, with the picture behind it a little out of focus.
 * Each is a lens that shows what's behind it small and upside down, and a few run down as the loop goes round.
 */
export const RAIN = `${OVER_PARTS}
uniform vec4 rain;
/** How far out of focus what's behind the window is. */
uniform vec2 rainTrait;

/** A drop: which way off its middle a place in it is, 1 at its edge, and how much of it is there. */
struct Drop {
	vec2 off;
	float there;
	float wide;
};

/** One of the drops that stay: each in a cell of its own, a little out of round. */
Drop stillAt(vec2 q, float side, int layer, float share) {
	vec2 g = q / side + float(layer) * 0.71;
	ivec2 o = ivec2(floor(g));
	Drop one = Drop(vec2(0.0), 0.0, 0.0);

	// With more of them, one that's new grows from nothing.
	float grown = smoothstep(0.0, 0.08, share - chance(o, layer));

	if (grown <= 0.0) {
		return one;
	}

	float wide = mix(0.12, 0.36, sq(chance(o, layer + 1))) * grown;
	vec2 off = g - vec2(o) - 0.5 - (0.5 - wide * 1.25) * 2.0 * (vec2(chance(o, layer + 2), chance(o, layer + 3)) - 0.5);
	float angle = atan(off.y, off.x);
	float phase = TAU * chance(o, layer + 4);
	// What hangs on glass is a little heavier below.
	float round_ = 1.0 + 0.1 * sin(angle * 2.0 + phase) + 0.06 * sin(angle * 3.0 - phase * 2.0) - 0.08 * sin(angle);
	one.off = off / (wide * round_);
	one.wide = wide * side;
	one.there = 1.0;
	return one;
}

/** One that runs down, what it left on its way, and in \`wet\` how much of the glass it wiped. */
Drop runningAt(vec2 q, float side, int layer, float share, inout float wet) {
	float high = side * 9.0;
	int column = int(floor(q.x / side + float(layer) * 0.37));
	float down = q.y / high + chance(ivec2(column, 0), layer);
	ivec2 o = ivec2(column, int(floor(down)));
	Drop one = Drop(vec2(0.0), 0.0, 0.0);

	float grown = smoothstep(0.0, 0.08, share - chance(o, layer + 1));

	if (grown <= 0.0) {
		return one;
	}

	float x = (q.x / side + float(layer) * 0.37 - float(column) - 0.5) * side;
	// From the top of its cell down, in the drop's own lengths.
	float y = (1.0 - (down - float(o.y))) * high;
	float along = fract(turn / TAU + chance(o, layer + 2));
	float most = side * mix(0.13, 0.22, chance(o, layer + 3)) * grown;
	float phase = TAU * chance(o, layer + 4);
	// It gathers, lets go, and slides by fits and starts, less of it all the time.
	float gone = clamp((along - 0.3) / 0.66, 0.0, 1.0);
	float slid = gone - 0.75 * sin(gone * TAU * 3.0) / (TAU * 3.0);
	float from = most * 2.0;
	float to = from + slid * (high - most * 4.0);
	float wide = most * smoothstep(0.0, 0.28, along) * (1.0 - 0.55 * gone) * smoothstep(1.0, 0.94, along);
	float swing = side * 0.16;
	float bend = sin(y / side * 1.7 + phase) + 0.5 * sin(y / side * 3.1 + phase * 2.0);
	float beside = x - swing * bend;
	float drop = x - swing * (sin(to / side * 1.7 + phase) + 0.5 * sin(to / side * 3.1 + phase * 2.0));

	if (wide <= 0.0) {
		return one;
	}

	// What it wiped fogs up again behind it.
	float behind = (to - y) / high;
	float since = 1.0 - smoothstep(0.0, 0.75, behind);
	float dries = smoothstep(1.0, 0.8, along);
	float way = smoothstep(most * 0.95, most * 0.55, abs(beside));
	wet = max(wet, way * step(0.0, behind) * smoothstep(from - most, from + most, y) * since * dries);

	vec2 off = vec2(drop, to - y);
	// Its tail draws out above it as it goes.
	float tail = off.y > 0.0 ? 1.0 / (1.0 + 0.9 * smoothstep(0.0, 0.1, gone)) : 1.0;
	off.y *= tail;
	off.x /= mix(1.0, 0.72, smoothstep(0.0, 1.6, off.y / wide));
	one.off = vec2(off.x, off.y) / wide;
	one.wide = wide;
	one.there = 1.0;

	if (dot(one.off, one.off) < 1.0 || behind < 0.0 || y < from) {
		return one;
	}

	// Beads it left behind, each where it was, until they've dried.
	float apart = most * 1.35;
	float bead = floor(y / apart);
	float own = chance(ivec2(int(bead), o.x + o.y * 31), layer + 5);
	float at = (bead + 0.5 + 0.3 * (own - 0.5)) * apart;
	float small = most * mix(0.16, 0.46, own * own) * smoothstep(0.75, 0.2, behind) * dries;
	float across = x - swing * (sin(at / side * 1.7 + phase) + 0.5 * sin(at / side * 3.1 + phase * 2.0)) - most * 0.3 * (chance(ivec2(int(bead), o.x), layer + 6) - 0.5);
	one.off = vec2(across, at - y) / max(small, 0.0001);
	one.wide = small;
	return one;
}

void main() {
	vec2 q = (gl_FragCoord.xy - 0.5 * whole) / unit;
	float size = mix(0.45, 1.9, rain.y);
	float many = rain.x;
	float wet = 0.0;
	Drop best = runningAt(q, 0.2 * size, 40, 0.75 * many, wet);
	Drop other = runningAt(q + vec2(0.07, 0.4), 0.13 * size, 60, 0.55 * many, wet);

	if (dot(other.off, other.off) < 1.0 && other.there > 0.0 && !(best.there > 0.0 && dot(best.off, best.off) < 1.0)) {
		best = other;
	}

	if (!(best.there > 0.0 && dot(best.off, best.off) < 1.0)) {
		// The small ones go along with what runs past them.
		for (int i = 0; i < (wet > 0.35 ? 2 : 4); i++) {
			float side = (i == 0 ? 0.17 : i == 1 ? 0.1 : i == 2 ? 0.055 : 0.03) * size;
			Drop one = stillAt(q, side, 70 + i * 8, (i == 0 ? 0.5 : i == 1 ? 0.6 : 0.75) * many);

			if (one.there > 0.0 && dot(one.off, one.off) < 1.0) {
				best = one;
				break;
			}
		}
	}

	float fog = rainTrait.x * min(many * 3.0, 1.0);
	vec3 behind = blurred(q, 0.002 + 0.2 * fog * (1.0 - 0.85 * wet));
	vec3 c = behind;
	float r2 = dot(best.off, best.off);

	if (best.there > 0.0 && best.wide * unit > 0.5) {
		float r = sqrt(r2);
		float inside = smoothstep(1.0, 1.0 - max(1.5 / (best.wide * unit), 0.03), r);

		if (inside > 0.0) {
			// The nearer its edge, the farther round it looks.
			vec2 there = q - best.off * (0.12 + 0.5 * r2) * mix(0.55, 1.0, smoothstep(0.0, 0.06, best.wide));
			vec3 lens = seen(there, levelOf(best.wide * 0.04));
			float edge = smoothstep(0.55, 1.0, r);
			lens *= 1.0 - 0.6 * edge * (0.65 + 0.35 * best.off.y);
			// The light above it shines out at its foot, and off its shoulder.
			vec3 light = blurred(q + vec2(0.0, 0.25), 0.6) + 0.03 * toneAt(1.0);
			lens += light * 0.6 * smoothstep(0.35, 0.95, r) * smoothstep(0.15, -0.95, best.off.y) * (1.0 - smoothstep(0.93, 1.0, r));
			lens += toneAt(1.0) * (0.12 + 1.3 * min(lightness(light), 0.7)) * smoothstep(0.24, 0.06, length(best.off - vec2(-0.34, 0.42)));
			c = mix(c, lens, inside);
		}
	}

	color = vec4(c, 1.0);
}`;
