/** Large clear sheets of color over light, which turn over and mix where they cross. */
export const CELLOPHANE = `
/** The color at a place near the end, or a lighter one before it: not every set of colors ends in its lightest. */
vec3 lightest(float t) {
	vec3 last = at(t);
	vec3 other = at(0.68);
	const vec3 SEEN = vec3(0.3, 0.6, 0.1);
	return dot(other, SEEN) > 1.15 * dot(last, SEEN) ? other : last;
}

vec3 shape(vec2 p) {
	const float APART = 2.5;
	vec3 c = lightest(1.0 - 0.14 * smoothstep(-0.5, 0.7, noise(p * 0.45, 720)));
	float fine = 1.5 / (unit * size);
	float layers = 2.6 + 3.4 * detail;
	float soft = mix(0.004, 0.13, pow(softness, 1.6));
	float bend = 0.25 + 0.8 * folds;
	float start = chance(20, 721);
	float shown = 0.0;
	for (int i = 0; i < 6; i++) {
		float there = clamp(layers - float(i), 0.0, 1.0);
		if (there <= 0.0) {
			break;
		}
		// Each goes its own way across, and there's another beside it farther off.
		vec2 q = turned(p, 3.1415927 * (start + float(i) * 0.382 + 0.1 * chance(i, 721)));
		q.y += 0.9 * (chance(i, 722) - 0.5);
		float lane = floor(q.y / APART + 0.5);
		q.y -= lane * APART;
		int id = i * 40 + int(lane) + 20;
		float f = float(i) * 13.1 + lane * 5.7;
		float way = noise(vec2(q.x * 0.42 + f, f * 0.7), 723);
		float wide = noise(vec2(q.x * 0.36 + f * 1.7, f * 0.9 + 0.5), 724);
		float r = 0.62 + 0.36 * wide;
		float v = (q.y - 0.6 * bend * way) / r;
		if (abs(v) >= 1.0) {
			continue;
		}
		float phase = 6.2831853 * chance(id, 725) + (0.3 + folds) * q.x * (chance(id, 726) > 0.5 ? 1.0 : -1.0) + 2.2 * wide;
		float cosine = sqrt(1.0 - v * v + 0.5 * soft + 0.012);
		float base = asin(v);
		float broad = mix(1.0, 1.55, chance(id, 727));
		// Colors far apart, so what they make together is another one.
		float tone = 0.2 + 0.62 * fract(chance(9, 728) + float(i) * 0.618 + 0.17 * lane);
		float rim = smoothstep(0.0, 2.0 * soft + fine / r, 1.0 - abs(v));
		for (int side = 0; side < 2; side++) {
			float from = (side == 0 ? base : 3.1415927 - base) - phase;
			from -= 6.2831853 * floor(from / 6.2831853 + 0.5);
			float s = from / broad;
			float inside = there * rim * smoothstep(0.0, 1.2 * soft + fine, 1.0 - abs(s));
			if (inside <= 0.0) {
				continue;
			}
			vec3 tint = at(tone + 0.2 * s);
			float most = max(tint.r, max(tint.g, tint.b)) + 0.001;
			tint = mix(vec3(1.0), tint / most * mix(0.72, 1.0, most), 0.93);
			// Seen from its edge there's more of it to look through, and its hem is rolled in a little.
			float hem = bump(1.0 - soft - abs(s), 0.03 + soft);
			c *= pow(max(tint, 0.004), vec3(min(0.5 / cosine, 1.7) * (1.0 + 0.5 * hem) * inside));
			// Light lies along it in one place, under all the sheets above.
			float leans = abs(from + phase - 1.5707963) - 0.95 - 0.5 * way;
			float gloss = inside * (0.55 * bump(leans, 0.12) + 0.4 * bump(leans, 0.42) + 0.12 * hem);
			c += (shine() - c) * light * 0.75 * gloss * gloss * mix(0.4, 1.0, max(c.r, max(c.g, c.b)));
			shown += inside * (0.7 / cosine + 0.4 * s);
		}
	}
	return c * mix(vec3(1.0), 0.6 + 0.85 * rainbow(0.35 * shown + 0.15 * p.x), film * 0.8);
}`;
