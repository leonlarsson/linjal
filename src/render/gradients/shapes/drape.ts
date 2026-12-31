/** Cloth hung in long folds, lit from one side. */
export const DRAPE = `
float cloth(vec2 p) {
	vec2 w = p + folds * vec2(1.25, 0.5) * noise2(p * vec2(0.4, 0.34), 1);
	float large = noise(vec2(w.x * 0.78, w.y * 0.24), 3);
	float middle = noise(vec2(w.x * 1.6 + large * 2.6 * folds, w.y * 0.36), 4);
	float small = noise(vec2(w.x * 3.7 + middle * 1.8, w.y * 0.5 + large), 5);
	return large + 0.42 * middle + 0.12 * detail * small * (0.5 + large);
}

vec3 shape(vec2 p) {
	// Some of it hangs farther off, and is out of focus there.
	float far = smoothstep(-0.35, 0.45, noise(p * vec2(0.5, 0.38), 7));
	float e = mix(0.01, 0.2, softness * mix(0.2, 1.0, far));
	float h = cloth(p);
	vec2 g = vec2(cloth(p + vec2(e, 0.0)) - cloth(p - vec2(e, 0.0)), cloth(p + vec2(0.0, e)) - cloth(p - vec2(0.0, e))) / (2.0 * e);
	float s = g.x * 0.94 + g.y * 0.34;
	float lit = 0.5 + 0.5 * s / sqrt(0.4 + s * s);
	float deep = smoothstep(-0.7, 0.45, h);
	// Whole parts of it are out of the light, which is what gives the rest its depth.
	float day = smoothstep(-0.55, 0.3, noise(p * vec2(0.4, 0.22) + 3.0, 8));
	float t = 0.02 + 0.2 * day * deep + 0.52 * smoothstep(0.12, 1.0, lit) * mix(0.28, 1.0, day) * mix(0.55, 1.0, deep);
	float wide = mix(0.14, 0.5, softness * mix(0.3, 1.0, far));
	float strength = light * mix(0.1, 1.0, day) * mix(0.3, 1.0, deep);
	// Where a fold leans just so it catches the light, and beside that a broader, weaker one.
	float glint = bump(s - 1.05, wide);
	float sheen = bump(s - 0.8, wide * 2.2);
	float back = bump(s + 1.05, 0.34) * day * day;
	t += strength * (0.3 * sheen + 0.26 * glint) + 0.13 * light * back;
	vec3 c = at(t) + shine() * strength * 0.24 * glint * glint * smoothstep(0.55, 0.95, t);
	return c * mix(vec3(1.0), 0.5 + 1.1 * rainbow(s * 0.45 + h * 0.6), film * 0.8 * smoothstep(0.08, 0.6, t));
}`;
