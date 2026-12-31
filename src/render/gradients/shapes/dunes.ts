/** Sheets laid over one another, each with a shadow on the one under it. */
export const DUNES = `
vec3 shape(vec2 p) {
	vec3 c = vec3(0.0);
	float open = 1.0;
	float lean = 0.5 * (chance(0, 122) - 0.5);
	int i = 6;
	// The uppermost first: what lies under it is never worked out.
	do {
		float f = float(i);
		float y = 1.1 - f * 0.36 + lean * p.x;
		y += (0.12 + 0.52 * folds) * noise(vec2(p.x * 0.52 + f * 0.37, f * 0.47 + 0.12 * p.y), 121);
		y += 0.1 * detail * noise(vec2(p.x * 1.4 + f * 1.7, f * 1.3), 123);
		float d = y - p.y;
		float blur = mix(1.5 / (unit * size), 0.09, softness * chanceOf(i, 124, 7));
		float covers = smoothstep(-blur, blur, d);
		float base = fract(f * 0.236 + chance(0, 125));
		float t = mix(mix(1.0, 0.78, base), mix(0.06, 0.55, base), 1.0 - exp(-max(d, 0.0) * mix(2.8, 1.5, softness)));
		float shadow = 1.0 - 0.5 * light * exp(-max(-d, 0.0) * 8.0) - 0.16 * light * exp(-max(-d, 0.0) * 2.0);
		vec3 sheet = at(t) + shine() * 0.12 * light * exp(-max(d, 0.0) * 26.0);
		sheet *= mix(vec3(1.0), 0.55 + rainbow(d * 0.8 + base), film * 0.7);
		c += open * covers * sheet;
		open *= (1.0 - covers) * shadow;
		i--;
	} while (i >= 0 && open > 0.001);
	return c + open * at(0.93 + 0.06 * p.y);
}`;
