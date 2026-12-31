/** Paint stirred into paint, with a wet shine on it. */
export const INK = `
vec2 stirred(vec2 p) {
	vec2 w = p * 0.62;
	w += (0.25 + folds) * 0.95 * noise2(w * vec2(0.7, 0.85), 11);
	w += (0.2 + folds) * 0.75 * noise2(w * vec2(1.0, 0.8) + 5.1, 13);
	return w + (0.2 + folds) * 0.24 * noise2(w * 2.0, 15);
}

float level(vec2 p) {
	vec2 w = stirred(p);
	return noise(w * vec2(0.8, 0.5), 17) + 0.34 * w.x + 0.22 * w.y + 0.3 * detail * noise(w * vec2(2.1, 1.3), 18);
}

vec3 shape(vec2 p) {
	float e = mix(0.015, 0.07, softness);
	float h = level(p);
	vec2 g = vec2(level(p + vec2(e, 0.0)) - h, level(p + vec2(0.0, e)) - h) / e;
	// The colors come one after another and back, so none lies in one flat pool.
	float turns = h * 0.95 + chance(1, 19);
	float t = abs(fract(turns) * 2.0 - 1.0);
	t = mix(smoothstep(0.04, 0.96, t), t * t * (3.0 - 2.0 * t) * 0.4 + t * 0.6, softness);
	vec3 n = normalize(vec3(-g * 0.8 + 0.7 * vec2(cos(h * 9.0), sin(h * 9.0)) * 0.3, 1.0));
	float d = dot(n, normalize(vec3(-0.45, 0.6, 0.7)));
	float wet = pow(max(d, 0.0), 22.0);
	vec3 c = at(t) * mix(1.0, 0.42 + 0.8 * smoothstep(0.0, 1.0, d), light * 0.8);
	c += shine() * wet * 0.42 * light * smoothstep(0.12, 0.7, t);
	return c * mix(vec3(1.0), 0.45 + 1.1 * rainbow(h * 0.9 + d * 0.4), film * 0.8);
}`;
