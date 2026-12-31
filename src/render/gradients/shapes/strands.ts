/** Light drawn out along the way it flows, as combed hair or a long exposure. */
export const STRANDS = `
vec3 shape(vec2 p) {
	vec2 w = p + folds * 0.95 * noise2(p * vec2(0.5, 0.42), 111);
	float f = w.y + 0.3 * w.x * w.x * folds + 0.5 * noise(w * vec2(0.4, 0.5), 112);
	float broad = noise(vec2(w.x * 0.22, f * 3.6), 113);
	float middle = noise(vec2(w.x * 0.32, f * 13.0), 114);
	float small = noise(vec2(w.x * 0.45, f * 41.0), 115);
	float around = bump(f * 1.05 - 0.1, mix(0.62, 1.15, softness));
	float fine = detail * (1.0 - 0.7 * softness);
	float t = 0.04 + around * (0.5 + 0.52 * broad + 0.36 * middle * (0.4 + fine) + 0.32 * small * fine);
	float glint = pow(max(broad + 0.6 * middle + 0.35 * small * fine, 0.0), 2.6);
	vec3 c = at(t) + shine() * glint * around * 0.75 * light;
	return c * mix(vec3(1.0), 0.5 + 1.1 * rainbow(f * 1.3 + broad * 0.4), film * 0.8 * around);
}`;
