/** One slow blend from dark to light. */
export const FADE = `
vec3 shape(vec2 p) {
	vec2 w = p + folds * 0.7 * noise2(p * vec2(0.42, 0.36), 71);
	// A swell goes through it also where it has no folds to move.
	float along = w.x * 1.5 + 6.28318 * chance(1, 75);
	w.y += sway * (0.55 - 0.25 * folds) * (sin(turn + along) - sin(along));
	float y = 0.5 + 0.4 * w.y + folds * 0.16 * noise(w * vec2(0.6, 0.4), 73);
	y += 0.09 * detail * noise(w * vec2(0.9, 2.2), 74);
	y = mix(smoothstep(0.02, 0.98, y), y, softness);
	vec2 sun = vec2(mix(-0.8, 0.8, chance(0, 75)), 0.45);
	float glow = exp(-dot(w - sun, w - sun) * 1.7);
	vec3 c = at(y + 0.22 * light * glow) + shine() * glow * glow * 0.16 * light;
	return c * mix(vec3(1.0), 0.55 + rainbow(y * 1.2), film * 0.7);
}`;
