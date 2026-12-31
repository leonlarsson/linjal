/** Ribs that wind in on a point, each a little smaller than the one before. */
export const SHELL = `
/** What it winds round. */
vec2 heart() {
	return vec2(mix(-0.5, 0.5, chance(0, 271)), mix(-0.3, 0.3, chance(1, 271)));
}

vec3 shape(vec2 p) {
	vec2 w = p - heart();
	w += folds * 0.45 * noise2(p * 0.6, 272) * smoothstep(0.0, 0.9, length(w));
	float r = max(length(w), 0.0005);
	float angle = atan(w.y, w.x) / 6.28318;
	float wound = log(r) * mix(0.22, 0.6, chance(2, 271)) * (chance(3, 271) > 0.5 ? 1.0 : -1.0);
	float ribs = floor(mix(5.0, 19.0, detail));
	float x = (angle + wound) * ribs + 0.7 * folds * noise(w * 0.9, 274);
	float f = fract(x);
	float fine = clamp(ribs * 0.7 / (r * unit * size), 0.0, 0.5);
	float inward = smoothstep(0.0, 1.5, r);
	float body = 0.16 + 0.62 * inward + 0.3 * noise(w * vec2(0.6, 0.7), 275);
	float curve = pow(f, mix(0.9, 2.2, light));
	float end = smoothstep(1.0, 1.0 - fine - softness * 0.38, f);
	float start = smoothstep(0.0, softness * 0.2 + fine, f);
	float t = mix(body * 0.26, min(body + 0.32, 1.02), curve * end * mix(0.75, 1.0, start));
	// Growth lines across the ribs.
	t += 0.05 * detail * sin(log(r) * 34.0 + f * 2.5) * smoothstep(0.1, 0.6, r);
	t = mix(body * 0.62, t, smoothstep(0.5, 0.1, fine));
	vec3 c = at(t) + shine() * 0.36 * light * pow(curve * end, 5.0) * smoothstep(0.35, 1.0, body);
	c = mix(c, at(0.9) + shine() * 0.3 * light, exp(-r * r * mix(90.0, 26.0, softness)));
	return c * mix(vec3(1.0), 0.45 + 1.15 * rainbow(f * 0.7 + log(r) * 0.6), film * 0.85);
}`;
