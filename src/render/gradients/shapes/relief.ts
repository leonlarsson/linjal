/** Paper cut in layers, each hole larger than the one below it. */
export const RELIEF = `
float height(vec2 p) {
	vec2 w = p + folds * 0.8 * noise2(p * 0.55, 251);
	return 0.5 + 0.62 * noise(w * 0.62, 253) + 0.2 * detail * noise(w * 1.6, 254) + 0.05 * p.y;
}

vec3 shape(vec2 p) {
	int count = 4 + int(detail * 7.0);
	float n = float(count);
	float h = clamp(height(p), 0.0, 0.999) * n;
	float e = 0.012;
	vec2 g = vec2(height(p + vec2(e, 0.0)) - height(p - vec2(e, 0.0)), height(p + vec2(0.0, e)) - height(p - vec2(0.0, e))) / (2.0 * e) * n;
	float steep = max(length(g), 0.001);
	float level = floor(h);
	float over = (h - level) / steep;
	float under = (level + 1.0 - h) / steep;
	float fine = 1.5 / (unit * size);
	float t = level / (n - 1.0);
	// The next layer up casts its shadow on this one, away from the light.
	vec2 way = normalize(vec2(-0.55, 0.8));
	float higher = clamp(height(p + way * 0.07), 0.0, 0.999) * n;
	float wide = mix(0.12, 0.7, softness);
	float shade = smoothstep(0.0, wide, higher - level - 1.0);
	float near = level < n - 1.5 ? exp(-under * mix(26.0, 9.0, softness)) : 0.0;
	vec3 c = at(mix(0.03, 0.97, t) + 0.05 * noise(p * 0.8, 256));
	c *= 1.0 - light * (0.55 * shade + 0.3 * near);
	// The cut edge catches the light on the side that faces it.
	float rim = exp(-over / max(fine * 1.6, 0.006)) * step(0.5, level) * clamp(0.5 - 0.8 * dot(g / steep, way), 0.0, 1.0);
	c += shine() * rim * 0.45 * light;
	c = mix(at(mix(0.03, 0.97, max(level - 1.0, 0.0) / (n - 1.0))), c, smoothstep(0.0, fine, over + fine * 0.5));
	return c * mix(vec3(1.0), 0.55 + rainbow(t * 1.3 + 0.5 * (1.0 - exp(-over * 3.0))), film * 0.8);
}`;
