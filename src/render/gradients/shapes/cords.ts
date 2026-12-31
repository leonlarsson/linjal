/** Thick round cords side by side, bending as one. */
export const CORDS = `
/** Where a place is along the cords and across them, before they're told apart, and which way across is. */
vec4 laid(vec2 p) {
	float bend = 0.05 + 0.85 * folds;
	vec3 aside = bend * noiseSlope(p * 0.3, 320);
	vec3 up = bend * noiseSlope(p * 0.3 + 17.3, 321);
	vec2 w = p + vec2(aside.x, up.x);
	// They go straight, and then round a bend: its middle is out of sight, or just in it.
	float r = 1.7 + 5.0 * sq(1.0 - folds) + 0.7 * chance(1, 320);
	float lean = mix(-0.9, 0.9, chance(2, 320));
	vec2 q = turned(w + vec2(0.0, r), lean);
	q.y = max(q.y, 0.0);
	float away = length(vec3(q, 0.3));
	vec2 g = turned(q / away, -lean);
	return vec4(w.x, away - r, g + 0.3 * (g.x * aside.yz + g.y * up.yz));
}

/** What parts one cord from the next, somewhere along them. */
float parting(float k, float along) {
	return k + 0.5 * (chance(int(k) + 500, 324) - 0.5) + 0.38 * noise(vec2(along * 0.55, k * 5.37), 325);
}

vec3 shape(vec2 p) {
	float a = 6.2831853 * chance(0, 320);
	p = turned(p, a);
	vec4 s = laid(p);
	vec2 g = s.zw;
	float steep = max(length(g), 0.05);
	g /= steep;
	// The light stays where it is, whichever way the cords go.
	vec2 to = turned(normalize(vec2(-0.5, 0.85)), a);
	vec3 l = normalize(vec3(to, 0.95));
	vec3 halfway = normalize(l + vec3(0.0, 0.0, 1.0));
	float lx = dot(to, g);

	// They spread out and gather along the way.
	float count = mix(1.8, 4.4, detail) * exp(0.45 * noise(vec2(s.x * 0.45, 3.7), 322));
	float v = s.y * count;
	float first = floor(v);
	// Some of it is nearer than the rest or farther off, and out of focus.
	float far = smoothstep(-0.2, 0.3, noise(p * 0.45 + 7.0, 323));
	float blur = softness * mix(0.08, 1.0, far);
	float fine = 1.5 * steep * count / (unit * size);
	// One light, that falls on some of it and leaves the rest in the dark.
	vec2 m = p - 1.3 * vec2(chance(3, 332), chance(4, 332)) + 0.65;
	float day = smoothstep(-0.4, 0.45, noise(p * 0.42 + 3.0, 332) + 0.62 * exp(-0.8 * dot(m, m)) - 0.13);

	float off[5];
	float wide[5];
	float high[5];
	float top[5];
	float power[5];
	float glow[5];
	float most = -9.0;
	float edge = parting(first - 2.0, s.x);

	for (int i = 0; i < 5; i++) {
		float k = first + float(i) - 2.0;
		int id = int(k) + 500;
		float next = parting(k + 1.0, s.x);
		off[i] = v - 0.5 * (edge + next);
		wide[i] = max(0.5 * (next - edge), 0.0) + 0.06;
		edge = next;
		high[i] = 0.3 * wide[i] + 0.3 * noise(vec2(s.x * 0.45, k * 3.71), 329);
		float x = abs(off[i]) / wide[i];
		float height = x < 1.0 ? sqrt(1.0 - x * x) : -3.0 * (x - 1.0);
		top[i] = high[i] + wide[i] * mix(height, 1.0 - x * x, blur);
		most = max(most, top[i]);
		// Each has its own color, and gleams in its own place.
		float gleam = day * (0.8 + 0.6 * noise(vec2(s.x * 0.7, k * 6.31), 333));
		power[i] = mix(0.48, 1.05, chance(id, 331)) * mix(0.16, 1.0, gleam);
		glow[i] = 0.35 * smoothstep(0.66, 0.95, chance(id, 335)) * gleam;
	}

	float all = 0.0;
	float t = 0.0;
	float gloss = 0.0;
	float shade = 0.0;
	float skin = 0.0;

	for (int i = 0; i < 5; i++) {
		float share = exp((top[i] - most) / (0.01 + fine + 0.6 * blur));
		if (share < 0.004) {
			continue;
		}
		float x = clamp(off[i] / wide[i], -1.0, 1.0) * (1.0 - 0.6 * blur);
		vec3 n = vec3(g * x, sqrt(1.0 - x * x * 0.98));
		float lit = smoothstep(-0.05 - 0.45 * blur, 1.03 + 0.1 * blur, dot(n, l));
		float open = mix(0.22 + 0.5 * blur, 1.0, smoothstep(0.0, 0.92, n.z));
		float bounce = 0.0;
		// The two beside it stand over it and in its light, and light it from the side.
		for (int j = i - 1; j < i + 2; j += 2) {
			if (j < 0 || j > 4) {
				continue;
			}
			float over = (high[j] + wide[j] - top[i]) / max(abs(off[j]), 0.05);
			open *= 1.0 - (0.6 - 0.45 * blur) * smoothstep(-0.3, 1.5, over);
			float side = j > i ? 1.0 : -1.0;
			lit *= 1.0 - 0.75 * smoothstep(0.1, 1.2, over * max(side * lx, 0.0));
			bounce += (power[j] * (0.5 - 0.5 * side * lx) + 2.0 * glow[j]) * smoothstep(0.1, 0.95, side * x);
		}
		float facing = dot(n, halfway);
		float narrow = exp((facing - 1.0) / (0.015 + 0.1 * blur));
		float broad = exp((facing - 1.0) / (0.1 + 0.15 * blur));
		t += share * (0.02 + open * (power[i] * (0.1 + 0.6 * lit + 0.14 * broad * lit) + glow[i] * n.z * n.z) + 0.16 * bounce);
		gloss += share * (narrow + 0.35 * broad) * open * lit * power[i];
		shade += share * min(open * (0.35 + 0.65 * lit) * mix(0.55, 1.0, day) + 0.5 * bounce * power[i] + glow[i] * n.z, 1.0);
		skin += share * facing;
		all += share;
	}

	// Fine threads along them, that only show where they shine.
	float thread = noise(vec2(s.x * 0.6, v * 11.0), 334) + 0.5 * noise(vec2(s.x * 0.8, v * 27.0), 336);
	gloss *= 1.0 + 0.55 * (1.0 - 0.8 * blur) * thread * (1.0 - smoothstep(0.02, 0.06, fine));
	t /= all;
	gloss /= all;
	shade /= all;
	t += 0.36 * light * gloss;
	t = t < 0.55 ? t : 0.55 + 0.45 * (1.0 - exp((0.55 - t) / 0.45));
	vec3 c = at(t);
	// What light there is in the grooves has gone from cord to cord, and is all the richer.
	vec3 rich = c / max(max(c.r, max(c.g, c.b)), 0.001);
	c *= mix(0.22 * rich * rich, vec3(1.0), smoothstep(0.0, 0.85, shade));
	c += shine() * light * 0.5 * gloss * smoothstep(0.3, 0.95, t);
	float iris = film * 0.9 * smoothstep(0.05, 0.4, t) * mix(0.4, 1.0, smoothstep(0.05, 0.5, gloss));
	return c * mix(vec3(1.0), 0.45 + 1.15 * rainbow(1.7 * skin / all + 0.25 * s.x), iris);
}`;
