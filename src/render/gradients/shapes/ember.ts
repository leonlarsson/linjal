/** Something burning from within, brightest along its edge. */
export const EMBER = `
vec3 shape(vec2 p) {
	vec2 w = p + folds * 1.05 * noise2(p * vec2(0.5, 0.45), 31);
	w += folds * 0.3 * noise2(w * 1.1, 37);
	float h = noise(w * 0.58, 33) + 0.24 * detail * noise(w * 1.5, 34) + 0.24 * p.y - 0.06;
	float wide = mix(0.022, 0.1, softness);
	float edge = exp(-abs(h) / wide);
	float inside = 0.88 * exp(-max(h, 0.0) * mix(4.6, 2.2, softness));
	float outside = 0.86 * exp(-max(-h, 0.0) * mix(24.0, 6.5, softness));
	float t = mix(outside, inside, smoothstep(-0.004, 0.004, h));
	t += 0.2 * noise(w * vec2(0.8, 1.1), 35) * smoothstep(0.02, 0.35, h);
	t += 0.1 * light * smoothstep(-0.9, 0.1, h) * (0.5 + noise(p * 0.5, 36));
	vec3 c = at(t) + shine() * edge * edge * 0.75 * light;
	return c * mix(vec3(1.0), 0.45 + 1.1 * rainbow(h * 1.6), film * 0.8 * smoothstep(0.05, 0.4, t));
}`;
