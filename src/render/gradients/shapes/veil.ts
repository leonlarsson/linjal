/** Thin skins of glass, one before the other. */
export const VEIL = `
vec3 shape(vec2 p) {
	vec3 c = at(0.74 + 0.12 * p.y + 0.06 * noise(p * 0.5, 60));
	float fine = 1.5 / (unit * size);
	for (int i = 0; i < 4; i++) {
		float f = float(i);
		vec2 m = vec2(-1.15 + f * 0.75 + 0.7 * chanceOf(i, 61, 4), -1.7 + 0.7 * chanceOf(i, 62, 4) + 0.12 * f);
		vec2 w = p + (0.15 + folds) * 0.5 * noise2(p * 0.42 + f * 3.0, 63);
		vec2 from = (w - m) * vec2(1.0, 0.92);
		float d = length(from) - (1.35 + 0.65 * chanceOf(i, 65, 4));
		float inside = smoothstep(fine, -fine, d);
		if (inside <= 0.0) {
			continue;
		}
		// Thin where it's seen flat and thick where it turns away, so its edge swells.
		vec2 out_ = normalize(from);
		float side = 0.5 + 0.5 * dot(out_, normalize(vec2(0.8, 0.35)));
		float wide = mix(0.06, 0.55, side * side) * (1.0 + 0.8 * noise(w * 0.8 + f, 66));
		float x = max(-d, 0.0) / max(wide, 0.03);
		float dark = bump(x - 0.2, 0.13) * mix(0.3, 1.0, side);
		float lit = bump(x - 0.52, mix(0.1, 0.26, softness));
		float low = bump(x - 0.98, 0.3) * side;
		vec3 q = mix(at(0.5 + 0.25 * (1.0 - side)), c, smoothstep(0.0, 2.4, x) * 0.72 + 0.14);
		q = mix(q, at(0.0), dark * mix(0.55, 0.95, detail));
		q = mix(q, at(0.3), low * 0.42);
		q = mix(q, shine(), lit * 0.9 * light);
		vec3 fringe = rainbow(x * 1.7 + 0.1) * bump(x - 0.32, 0.2);
		q += film * (fringe - 0.35 * bump(x - 0.32, 0.2)) * mix(0.3, 1.1, side);
		q = mix(q, at(0.08), exp(-abs(d) / (fine * 1.4)) * 0.55);
		c = mix(c, q, inside);
	}
	return c;
}`;
