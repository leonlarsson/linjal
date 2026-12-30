/** Ribs side by side, each lit along one edge. */
export const PLEATS = `
vec3 shape(vec2 p) {
	vec2 w = p + folds * 0.95 * noise2(p * vec2(0.5, 0.42), 101);
	float x = w.x * mix(2.2, 6.5, detail) + 1.5 * folds * noise(w * vec2(0.45, 0.7), 103);
	float f = fract(x);
	float fine = clamp(fwidth(x), 0.0, 0.5);
	float body = 0.5 + 0.75 * noise(w * vec2(0.5, 0.6), 102);
	float curve = pow(f, mix(1.1, 2.3, light));
	float end = smoothstep(1.0, 1.0 - fine * 1.6 - softness * 0.32, f);
	float start = smoothstep(0.0, softness * 0.22 + fine, f);
	float t = mix(body * 0.3, min(body + 0.36, 1.04), curve * end * mix(0.8, 1.0, start));
	vec3 c = at(t) + shine() * 0.34 * light * pow(curve * end, 5.0) * smoothstep(0.3, 1.0, body);
	return c * mix(vec3(1.0), 0.5 + 1.1 * rainbow(f * 0.8 + body * 0.5), film * 0.8);
}`;
