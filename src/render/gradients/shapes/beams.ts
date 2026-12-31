/** Planes of light that cross in the dark. */
export const BEAMS = `
vec3 shape(vec2 p) {
	vec3 c = at(0.02 + 0.07 * noise(p * 0.5, 131));
	int count = 3 + int(detail * 6.0);
	for (int i = 0; i < count; i++) {
		float f = float(i);
		float angle = (chanceOf(i, 132, 9) - 0.5) * 2.6 + 0.5 * folds * noise(p * 0.36 + f, 134);
		vec2 q = turned(p, -angle);
		float d = q.y - (chanceOf(i, 133, 9) * 2.0 - 1.0);
		d += 0.3 * folds * sin(q.x * 0.9 + f * 2.0) + 0.12 * sway * (sin(turn + f * 1.7) - sin(f * 1.7));
		float wide = 0.4 + 0.8 * chanceOf(i, 135, 9);
		float fall = d > 0.0 ? exp(-d / wide * 2.3) : exp(d * mix(180.0, 12.0, softness));
		float fades = smoothstep(-1.9, 1.1, q.x * (chanceOf(i, 136, 9) > 0.5 ? 1.0 : -1.0));
		float edge = exp(-abs(d) * mix(190.0, 34.0, softness));
		vec3 plane = at(0.26 + 0.72 * fall * (0.5 + 0.5 * chanceOf(i, 137, 9)));
		plane *= mix(vec3(1.0), 0.45 + 1.1 * rainbow(d * 1.6 + f * 0.31), film * 0.9);
		c += plane * fall * fades * 0.8 + shine() * edge * fades * 0.55 * light;
	}
	return c / (1.0 + 0.32 * c);
}`;
