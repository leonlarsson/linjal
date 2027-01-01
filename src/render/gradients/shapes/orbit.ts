/** The edge of a planet with the sun behind it. */
export const ORBIT = `
vec3 shape(vec2 p) {
	float r = 2.3;
	vec2 middle = vec2(mix(-0.6, 0.6, chance(0, 57)), -r - 0.15);
	vec2 w = p + folds * 0.42 * vec2(0.0, noise(vec2(p.x * 0.55, 2.0), 51));
	w += detail * 0.05 * noise2(p * vec2(1.6, 0.9), 58);
	float d = length(w - middle) - r;
	float way = chance(1, 57) > 0.5 ? 1.0 : -1.0;
	// The light goes along the edge and back.
	float start = 6.28318 * chance(2, 57);
	float lit = 0.9 * sway * (sin(turn + start) - sin(start));
	float side = smoothstep(-1.7, 0.9, way * p.x + lit + 0.45 * noise(p * 0.4, 52));
	float air = d > 0.0 ? exp(-d * mix(5.2, 1.5, softness)) : exp(d * mix(34.0, 8.0, softness));
	float far = exp(-abs(d) * 0.9);
	float t = 0.03 + 0.8 * air * mix(0.1, 1.0, side) + 0.12 * far * side;
	t += 0.13 * noise(p * vec2(0.7, 1.4), 53) * smoothstep(0.0, 0.7, d);
	float rim = exp(-abs(d) * mix(110.0, 24.0, softness));
	vec3 c = at(t) + shine() * rim * side * side * 1.25 * light;
	c *= mix(vec3(1.0), 0.5 + 1.1 * rainbow(d * 1.4), film * 0.8 * air);
	// Stars, faint against the light.
	vec2 g = p * 30.0;
	ivec2 cell = ivec2(floor(g));
	float bright = chanceAt(cell, 56);
	if (d > 0.0 && bright > 0.9) {
		vec2 star = vec2(chanceAt(cell, 54), chanceAt(cell, 55)) * 0.7 + 0.15;
		float glow = smoothstep(0.075 * bright, 0.0, length(fract(g) - star));
		float twinkle = 1.0 + 0.5 * sway * (sin(turn * 2.0 + bright * 900.0) - sin(bright * 900.0));
		c += shine() * glow * (bright - 0.88) * 7.0 * twinkle * detail * 2.0 * exp(-air * 5.0);
	}
	return c;
}`;
