/** Curtains of light that hang in a night sky. */
export const AURORA = `
vec3 shape(vec2 p) {
	float up = 0.5 + 0.35 * p.y;
	vec3 c = at(0.03 + 0.05 * up) * (0.7 + 0.5 * noise(p * 0.4, 141));
	int count = 3 + int(detail * 3.0);
	for (int i = 0; i < count; i++) {
		float f = float(i);
		vec2 w = p + folds * 0.55 * noise2(p * vec2(0.55, 0.3) + f * 3.1, 142);
		float foot = 0.35 - f * 0.34 + (0.2 + 0.55 * folds) * noise(vec2(w.x * 0.6 + f * 2.7, f * 1.3), 144) + 0.12 * w.x;
		float d = w.y - foot;
		float along = w.x + 0.35 * noise(vec2(w.x * 1.1 + f, f), 145);
		float rays = 0.6 + 0.55 * noise(vec2(along * 5.0 + f * 9.0, 0.35 * d + f), 146);
		rays += 0.4 * (1.0 - 0.7 * softness) * noise(vec2(along * 17.0, 0.25 * d + f), 147);
		float tall = 0.65 + 0.55 * noise(vec2(along * 0.9 + f * 5.0, f), 148) + 0.3 * softness;
		float body = d > 0.0 ? exp(-d / tall * 1.9) : exp(d * mix(30.0, 6.0, softness));
		float strength = body * max(rays, 0.0) * (0.55 + 0.6 * noise(vec2(w.x * 0.5 + f * 4.0, f), 149) + 0.35);
		// Its foot is the brightest, and the colors go on toward the dark ones as it rises.
		vec3 lit = at(0.74 - 0.42 * smoothstep(0.0, 1.0, max(d, 0.0) / tall) + 0.1 * strength);
		lit *= mix(vec3(1.0), 0.45 + 1.1 * rainbow(d * 1.1 + f * 0.2), film * 0.9);
		c += lit * strength * 0.95 + shine() * strength * strength * exp(-abs(d) * 11.0) * 0.26 * light;
	}
	return c / (1.0 + 0.25 * c);
}`;
