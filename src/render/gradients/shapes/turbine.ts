/** Blades of light round an opening, each lying over the next. */
export const TURBINE = `
vec2 heart() {
	float side = chance(0, 141) > 0.5 ? 1.0 : -1.0;
	return vec2(side * mix(0.0, 1.0, chance(1, 141)), mix(-1.0, 0.1, chance(2, 141)));
}

vec3 shape(vec2 p) {
	vec2 w = p - heart();
	float hole = mix(0.12, 0.85, sq(chance(3, 141))) * (1.0 + 0.1 * sway * sin(turn));
	float r = max(length(w), 0.0001);
	float fine = 1.5 / (unit * size);
	float count = 6.0 + floor(detail * 20.0 + 0.5);
	float way = chance(4, 141) > 0.5 ? 1.0 : -1.0;
	// Straight blades begin along the opening's edge, and curl past that.
	float lean = acos(clamp(hole / r, 0.0, 1.0)) + folds * 0.9 * log(max(r / hole, 1.0));
	// It goes on by one blade each time round, so it's back where it was.
	float s = (way * atan(w.y, w.x) + lean + 0.3 * sway * sin(turn)) / 6.2831853 * count;
	float f = fract(s + step(0.001, sway) * turn / 6.2831853);
	float far = max(r - hole, 0.0) / mix(0.9, 1.9, chance(5, 141));
	// A blade is lit along its edge and gets darker toward the one that lies over it.
	float lit = mix(pow(1.0 - f, 1.4), 1.0 - f, softness);
	float reach = far * mix(1.5, 0.8, lit) * (1.0 + 0.12 * noise(p * 0.6, 143));
	float t = 0.03 + 0.95 * exp(-pow(reach, 1.7)) * mix(0.62, 1.0, lit);
	t *= mix(1.0, smoothstep(-0.25, 0.7, far), 0.45 * chance(6, 141));
	vec3 c = at(t);
	c *= mix(1.0 - 0.5 * (1.0 - softness), 1.0, lit);
	c += shine() * light * 0.5 * exp(-f * 6.2831853 / count * r / mix(0.02, 0.14, softness)) * t * t;
	c *= mix(vec3(1.0), 0.5 + 1.1 * rainbow(f * 0.7 + far * 1.3), film * 0.7);
	// Where one blade ends and the next begins, both within a pixel.
	float edge = min(f, 1.0 - f) * 6.2831853 / count * r;
	c = mix(at(0.5 * t), c, smoothstep(0.0, fine * 1.2, edge + fine * 0.5));
	return mix(at(0.0), c, smoothstep(-fine, fine, r - hole));
}`;
