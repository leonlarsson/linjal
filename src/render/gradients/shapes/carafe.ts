/** Large curves of clear glass, dark and bright along their edges, with much room beside them. */
export const CARAFE = `
/** What's seen through glass that turns away so much, 0 flat to 1 at its edge: a tone, and how much light is on it. */
vec2 through(float k, float side, float ground) {
	float t = ground + (0.5 - ground) * 0.5 * smoothstep(0.08, 0.5, k) * (0.55 + 0.45 * side);
	float dark = bump(k - 0.7, mix(0.07, 0.12, softness)) * (0.55 + 0.45 * side);
	dark = max(dark, 0.75 * bump(k - 0.995, 0.02));
	t = mix(t, ground > 0.5 ? 0.0 : 0.62, dark);
	float lit = bump(k - 0.52, mix(0.05, 0.1, softness)) * (0.35 + 0.65 * side);
	lit += 0.8 * bump(k - 0.88, 0.05) * (0.7 - 0.3 * side);
	return vec2(t, lit);
}

vec3 shape(vec2 p) {
	bool isDark = chance(9, 161) > 0.62;
	float ground = isDark ? 0.04 : 0.9;
	vec3 c = at(ground + (isDark ? 0.05 : -0.07) * (1.0 + noise(p * 0.45, 162)));
	float fine = 1.5 / (unit * size);

	for (int i = 0; i < 3; i++) {
		float f = float(i);
		float angle = 6.2831853 * (chanceOf(i, 163, 3) * 0.45 + f * 0.36 + chance(8, 163));
		float r = mix(1.1, 2.3, chanceOf(i, 164, 3));
		vec2 m = vec2(cos(angle), sin(angle)) * (r + mix(0.15, 0.95, chanceOf(i, 165, 3)));
		vec2 w = p + (0.12 + 0.75 * folds) * noise2(p * 0.5 + f * 4.0, 166 + i * 3);
		vec2 from = w - m;
		float d = r - length(from);
		float inside = smoothstep(-fine, fine, d);

		if (inside <= 0.0) {
			continue;
		}

		// In its middle it faces no way at all.
		vec2 out_ = from / max(length(from), 0.0001) * smoothstep(0.0, 0.8, length(from));
		float side = 0.5 + 0.5 * dot(out_, normalize(vec2(-0.45, 0.85)));
		// Thicker in some places than in others, as blown glass is.
		float wide = mix(0.25, 0.95, detail) * (0.55 + 0.75 * side) * (1.0 + 0.5 * noise(w * 0.7 + f, 175));
		float k = pow(clamp(1.0 - d / wide, 0.0, 1.0), 1.4);
		// Each color is bent a little more than the last, so what's dark and bright has a fringe.
		vec3 bent = k * (1.0 + (0.035 + 0.13 * film) * vec3(-1.0, 0.0, 1.0));
		vec2 red = through(bent.r, side, ground);
		vec2 green = through(bent.g, side, ground);
		vec2 blue = through(bent.b, side, ground);
		vec3 q = vec3(at(red.x).r, at(green.x).g, at(blue.x).b);
		q = mix(c, q, 0.25 + 0.75 * smoothstep(0.03, 0.3, k));
		// Light gathers softly far inside it.
		float gathered = bump(d - wide * 1.5, 0.3 + 0.5 * wide) * (1.0 - side);
		q = mix(q, at(isDark ? 0.42 : 0.72), gathered * 0.55);
		q += shine() * light * vec3(red.y, green.y, blue.y) * (isDark ? 0.8 : 0.6);
		c = mix(c, q, inside);
	}

	return c;
}`;
