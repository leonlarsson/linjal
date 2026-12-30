/** Hills in a mist, each with light along its top. */
export const HAZE = `
vec3 shape(vec2 p) {
	vec3 c = at(0.7 + 0.22 * p.y + 0.18 * noise(p * 0.5, 41));
	for (int i = 0; i < 7; i++) {
		float f = float(i);
		float y = 1.05 - f * 0.36 + (0.25 + 0.5 * folds) * noise(vec2(p.x * 0.5 + f * 2.3, f * 0.73 + 0.2 * p.y), 42);
		y += 0.16 * detail * noise(vec2(p.x * 1.5 + f, p.y * 0.8 + f), 43);
		float d = y - p.y;
		float blur = softness * mix(0.25, 1.0, chance(i, 44));
		float covers = smoothstep(-mix(0.004, 0.16, blur), mix(0.008, 0.24, blur), d);
		float lit = exp(-max(d, 0.0) * mix(6.5, 2.4, chance(i, 45)));
		float base = mix(0.02, 0.62, chance(i, 46)) + 0.14 * noise(p * vec2(0.6, 0.9) + f, 47);
		vec3 hill = at(mix(base, 0.96, lit * 0.78));
		hill += shine() * exp(-max(d, 0.0) * mix(38.0, 13.0, blur)) * 0.3 * light;
		hill *= mix(vec3(1.0), 0.5 + rainbow(d * 1.1 + f * 0.2), film * 0.7 * lit);
		c = mix(c, hill, covers * 0.92);
	}
	return c;
}`;
