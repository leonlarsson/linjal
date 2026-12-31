/** Hills in a mist, each with light along its top. */
export const HAZE = `
vec3 shape(vec2 p) {
	vec3 c = vec3(0.0);
	float open = 1.0;
	int i = 6;
	// The nearest first: what's behind it is never worked out.
	do {
		float f = float(i);
		float y = 1.05 - f * 0.36 + (0.25 + 0.5 * folds) * noise(vec2(p.x * 0.5 + f * 2.3, f * 0.73 + 0.2 * p.y), 42);
		y += 0.16 * detail * noise(vec2(p.x * 1.5 + f, p.y * 0.8 + f), 43);
		float d = y - p.y;
		float blur = softness * mix(0.25, 1.0, chanceOf(i, 44, 7));
		float covers = smoothstep(-mix(0.004, 0.16, blur), mix(0.008, 0.24, blur), d);
		float lit = exp(-max(d, 0.0) * mix(6.5, 2.4, chanceOf(i, 45, 7)));
		float base = mix(0.02, 0.62, chanceOf(i, 46, 7)) + 0.14 * noise(p * vec2(0.6, 0.9) + f, 47);
		vec3 hill = at(mix(base, 0.96, lit * 0.78));
		hill += shine() * exp(-max(d, 0.0) * mix(38.0, 13.0, blur)) * 0.3 * light;
		hill *= mix(vec3(1.0), 0.5 + rainbow(d * 1.1 + f * 0.2), film * 0.7 * lit);
		c += open * covers * 0.92 * hill;
		open *= 1.0 - covers * 0.92;
		i--;
	} while (i >= 0 && open > 0.001);
	return c + open * at(0.7 + 0.22 * p.y + 0.18 * noise(p * 0.5, 41));
}`;
