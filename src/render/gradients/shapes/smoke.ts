/** Smoke in still air, folding as it climbs, with light through it. */
export const SMOKE = `
float thickness(vec2 p) {
	vec2 w = p * 0.8;
	w += (0.3 + folds) * 0.75 * noise2(w * vec2(0.9, 0.6), 241);
	w += (0.2 + folds) * 0.45 * noise2(w * vec2(1.7, 1.1) + 3.7, 243);
	w += (0.2 + folds) * 0.2 * noise2(w * 3.1, 245);
	// Sheets of it seen edge on are its bright lines.
	float a = 1.0 - abs(noise(w * vec2(1.05, 0.55), 247)) * 1.7;
	float b = 1.0 - abs(noise(w * vec2(2.1, 1.0) + 2.0, 248)) * 1.7;
	float sharp = mix(4.2, 1.4, softness);
	float body = 0.5 + 0.8 * noise(w * 0.6, 249);
	return clamp(body, 0.0, 1.2) * (0.62 * pow(max(a, 0.0), sharp) + detail * 0.55 * pow(max(b, 0.0), sharp * 1.3) + 0.2);
}

vec3 shape(vec2 p) {
	float h = thickness(p);
	float toLight = thickness(p + vec2(-0.09, 0.12));
	float lit = clamp(0.5 + (h - toLight) * 2.4, 0.0, 1.0);
	float glow = exp(-dot(p - vec2(-0.7, 0.6), p - vec2(-0.7, 0.6)) * 0.45);
	float t = 0.04 + 0.92 * h * mix(0.6, 1.15, lit) + 0.16 * glow;
	vec3 c = at(t) + shine() * light * 0.5 * pow(clamp(h, 0.0, 1.3), 2.6) * lit * (0.4 + 0.8 * glow);
	return c * mix(vec3(1.0), 0.45 + 1.1 * rainbow(h * 0.9 + p.x * 0.2 + p.y * 0.25), film * 0.85);
}`;
