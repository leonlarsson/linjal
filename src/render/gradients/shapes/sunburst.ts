/** Rays out of one place, each as long as it likes. */
export const SUNBURST = `
vec2 heart() {
	return vec2(mix(-1.0, 1.0, chance(0, 151)), mix(-0.75, 0.75, chance(1, 151)));
}

vec3 shape(vec2 p) {
	vec2 w = p - heart();
	float r = max(length(w), 0.0001);
	vec2 d = turned(w / r, folds * 1.1 * (r - 0.4) * (chance(2, 151) > 0.5 ? 1.0 : -1.0));
	// Looked up on a circle, so the rays meet again all the way round.
	float broad = noise(d * 1.7 + 3.0, 152);
	float rays = noise(d * mix(4.0, 9.0, detail) + vec2(0.35 * r, 0.0), 153);
	float thin = noise(d * mix(9.0, 34.0, detail) + vec2(0.0, 0.5 * r), 154);
	float n = 0.55 * broad + 0.6 * rays + mix(0.35, 0.1, softness) * thin;
	float reach = mix(0.75, 1.35, chance(3, 151)) * exp(0.85 * n);
	float t = exp(-pow(r / reach, mix(2.2, 1.25, softness)));
	t += 0.1 * noise(p * 0.6, 155) * smoothstep(0.2, 1.4, r);
	vec3 c = at(0.02 + 0.96 * t);
	c *= 1.0 + 0.4 * (n - 0.1) * smoothstep(0.05, 0.6, r);
	c += shine() * light * 0.95 * exp(-sq(r / 0.3)) * (0.7 + 0.5 * n);
	return max(c * mix(vec3(1.0), 0.5 + 1.1 * rainbow(r * 0.9 + 0.25 * n), film * 0.75), 0.0);
}`;
