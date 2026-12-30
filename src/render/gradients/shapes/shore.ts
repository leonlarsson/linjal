/** A far view out of focus: a sky, its light, and what lies under it. */
export const SHORE = `
vec3 shape(vec2 p) {
	float y = p.y + 0.3 * folds * noise(vec2(p.x * 0.45, p.y * 1.1), 91);
	float t = 0.62 + 0.34 * y;
	t += 0.24 * noise(vec2(p.x * 0.33, y * 2.3), 92) + 0.14 * detail * noise(vec2(p.x * 0.6, y * 6.5), 93);
	vec3 c = at(1.0 - abs(t - 0.86) * 1.15);
	vec2 sun = vec2(mix(-0.7, 0.7, chance(0, 97)), 0.02);
	float land = -0.36 + 0.16 * noise(vec2(p.x * 0.65, 1.0), 94) + 0.03 * detail * noise(vec2(p.x * 3.1, 2.0), 98);
	float edge = mix(0.006, 0.2, softness);
	vec2 s = (vec2(p.x, y) - sun) * vec2(0.8, 1.25);
	c += shine() * exp(-dot(s, s) * 5.0) * 0.6 * light;
	float below = smoothstep(edge, -edge, y - land);
	float glade = bump(p.x - sun.x + 0.08 * noise(vec2(p.x * 2.0, y * 13.0), 96), 0.28 - 0.2 * (y - land));
	vec3 ground = at(0.1 + 0.36 * exp((y - land) * 2.4) + 0.14 * noise(vec2(p.x * 0.45, y * 5.5), 95));
	ground += at(0.9) * glade * exp((y - land) * 1.6) * 0.5 * light;
	c = mix(c, ground, below);
	return c * mix(vec3(1.0), 0.6 + 0.9 * rainbow(t), film * 0.6);
}`;
