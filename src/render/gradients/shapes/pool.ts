/** Light on the floor of a pool, gathered into a net by the waves above it. */
export const POOL = `
float net(vec2 p, int layer) {
	vec2 w = p + (0.12 + 0.5 * folds) * noise2(p * 1.05, layer + 1) + 0.1 * folds * noise2(p * 2.4, layer + 3);
	vec4 near = face(w, layer - 200);
	// The lines of it are brightest where they meet, since more light goes there.
	float line = exp(-near.z * mix(9.0, 2.6, softness));
	return line * (0.45 + 0.75 * smoothstep(0.25, 0.85, near.w));
}

vec3 shape(vec2 p) {
	vec2 w = p * 1.35 + 0.35 * noise2(p * 0.45, 205);
	float large = net(w, 201);
	float small = net(w * 1.75 + 5.0, 202);
	float apart = net(w + vec2(0.05, -0.03), 201);
	float deep = 0.5 + 0.34 * p.y + 0.42 * noise(p * 0.4, 207);
	float glow = large * (0.75 + 0.5 * noise(p * 0.8, 208)) + detail * 0.6 * small * (0.4 + large);
	float t = 0.08 + 0.42 * deep + 0.42 * glow;
	vec3 c = at(t) + shine() * light * 0.95 * pow(max(glow, 0.0), 2.3) * mix(0.45, 1.0, clamp(deep, 0.0, 1.0));
	return c + film * light * 0.55 * vec3(max(large - apart, 0.0), 0.0, max(apart - large, 0.0) * 1.3);
}`;
