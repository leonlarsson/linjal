/** Poured metal that mirrors a bright sky over a dark floor. */
export const MERCURY = `
float poured(vec2 p) {
	vec2 w = p * 0.8 + vec2(chance(5, 25), chance(6, 25)) * 9.0;
	w += (0.25 + folds) * 0.85 * noise2(w * vec2(0.5, 0.62), 21);
	w += (0.1 + folds) * 0.42 * noise2(w * vec2(0.95, 0.8), 27);
	// Long waves in it, all of them bent by the same flow.
	float wave = sin(w.x * 1.5 + w.y * 2.3);
	return 0.34 * wave + 0.55 * noise(w * vec2(0.55, 0.75), 23) + 0.07 * detail * noise(w * 2.4, 24);
}

vec3 shape(vec2 p) {
	float e = mix(0.015, 0.15, softness);
	float h = poured(p);
	vec2 g = vec2(poured(p + vec2(e, 0.0)) - poured(p - vec2(e, 0.0)), poured(p + vec2(0.0, e)) - poured(p - vec2(0.0, e))) / (2.0 * e);
	vec3 n = normalize(vec3(-g * 1.05, 1.0));
	vec3 r = reflect(vec3(0.0, 0.0, -1.0), n);
	float y = r.y * 0.8 + r.x * 0.55 + 0.08 * p.y;
	float edge = mix(0.025, 0.24, softness);
	float sky = mix(1.0, 0.4, smoothstep(0.0, 0.62, y)) + 0.45 * smoothstep(0.55, 0.98, y);
	float ground = mix(0.0, 0.62, smoothstep(0.03, 0.72, -y)) - 0.3 * smoothstep(0.7, 1.0, -y);
	float t = mix(ground, sky, smoothstep(-edge, edge, y));
	t += 0.4 * light * bump(y + 0.42, mix(0.03, 0.1, softness));
	vec3 c = at(t) + shine() * light * 0.45 * pow(clamp(t, 0.0, 1.15), 8.0);
	return c * mix(vec3(1.0), 0.45 + 1.15 * rainbow(y * 0.75 + h * 0.5), film * 0.85);
}`;
