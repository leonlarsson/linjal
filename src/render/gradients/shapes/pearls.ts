/** Smooth balls in soft light, near ones and far ones out of focus. */
export const PEARLS = `
vec3 shape(vec2 p) {
	vec2 bent = p + folds * 0.45 * noise2(p * 0.45, 261);
	vec3 c = at(0.42 + 0.3 * bent.y + 0.16 * noise(bent * 0.5, 263));
	int count = 3 + int(detail * 9.0);
	float fine = 1.5 / (unit * size);
	int i = 0;
	// Goes from one that's here to the next, and what's between them only takes its light.
	do {
		float f, d, blur;
		vec2 q;
		bool isHere;
		do {
			f = float(i);
			float near = (f + 0.5) / float(count);
			float r = mix(0.16, 0.86, near * sqrt(near)) * (0.75 + 0.5 * chanceOf(i, 264, 12));
			vec2 m = (vec2(chanceOf(i, 265, 12), chanceOf(i, 266, 12)) * 2.0 - 1.0) * vec2(1.75, 1.15);
			m += 0.14 * sway * vec2(sin(turn + f * 1.7) - sin(f * 1.7), cos(turn + f * 2.3) - cos(f * 2.3));
			q = (p - m) / r;
			d = length(q);
			blur = fine / r + softness * 0.5 * abs(near - 0.62);
			// What a ball keeps from what's behind it: the light, a little below it.
			vec2 low = (p - m - vec2(0.12, -0.2) * r) / r;
			c *= 1.0 - 0.42 * light * exp(-max(dot(low, low) - 0.55, 0.0) * 2.6);
			isHere = d < 1.0 + blur;
			i++;
		} while (!isHere && i < count);

		if (isHere) {
			float inside = smoothstep(1.0 + blur, 1.0 - blur, d);
			float high = sqrt(max(1.0 - min(d * d, 1.0), 0.0));
			vec3 n = vec3(q, high);
			float lit = dot(n, normalize(vec3(-0.5, 0.68, 0.55)));
			float base = 0.16 + 0.6 * chanceOf(i - 1, 267, 12);
			// Light that went in comes out again near where the shade begins.
			float t = mix(base - 0.24, base + 0.4, smoothstep(-0.65, 0.95, lit));
			float bounce = pow(1.0 - high, 2.5) * smoothstep(0.2, -0.9, q.y);
			t += 0.3 * bounce + 0.05 * noise(q * 1.2 + f * 5.0, 268);
			vec3 ball = at(t) * mix(0.72, 1.06, smoothstep(-0.7, 0.7, lit));
			float glint = pow(max(lit, 0.0), mix(90.0, 14.0, softness));
			ball += shine() * light * (0.95 * glint + 0.16 * pow(1.0 - high, 4.0));
			ball *= mix(vec3(1.0), 0.45 + 1.15 * rainbow(high * 1.1 + f * 0.23 + lit * 0.35), film * 0.85);
			c = mix(c, ball, inside);
		}
	} while (i < count);
	return c;
}`;
