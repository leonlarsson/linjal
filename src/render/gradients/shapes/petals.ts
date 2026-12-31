/** A flower seen from very near, its petals one under another. */
export const PETALS = `
vec2 middle() {
	return 0.55 * vec2(chance(0, 221) - 0.5, chance(1, 221) - 0.5);
}

/** Where all petals come from, wherever that's swayed to: a guess that gets better each time. */
vec2 heart() {
	vec2 p = middle();
	for (int i = 0; i < 4; i++) {
		p = middle() - folds * 0.42 * noise2(p * 0.7, 222);
	}
	return p;
}

vec3 shape(vec2 p) {
	vec2 w = p - middle();
	w += folds * 0.42 * noise2(p * 0.7, 222);
	float r = length(w);
	float angle = atan(w.y, w.x);
	vec3 c = vec3(0.0);
	float open = 1.0;
	const int rings = 6;
	// The innermost first: what's under a petal is never worked out.
	for (int i = rings - 1; i >= 0; i--) {
		float f = float(i) / float(rings);
		float reach = mix(2.4, 0.3, pow(f, 0.75));
		float parts = floor(mix(5.0, 11.0, detail)) - float(i / 2);
		float around = angle / 6.28318 * parts + 0.5 * float(i) + 0.35 * chanceOf(i, 223, 6);
		around += 0.05 * sway * (sin(turn + f * 9.0) - sin(f * 9.0));
		float which = floor(around);
		float across = (fract(around) - 0.5) * 2.0;
		int id = int(mod(which, parts)) + i * 17;
		float tall = reach * (0.86 + 0.24 * chance(id, 225));
		float edge = tall * pow(max(1.0 - pow(abs(across), 2.4), 0.0), 0.42);
		float d = edge - r;
		float blur = mix(1.5 / (unit * size), 0.12, softness * (1.0 - f));
		float covers = smoothstep(-blur, blur, d);
		if (covers <= 0.0) {
			open *= 1.0 - 0.62 * light * exp(d * 6.5);
			continue;
		}
		float along = clamp(r / tall, 0.0, 1.0);
		float curl = 0.5 + 0.5 * across * (chance(id, 226) > 0.5 ? 1.0 : -1.0);
		float t = 0.1 + 0.62 * pow(along, 1.5) + 0.16 * curl * along + 0.12 * noise(vec2(across * 2.0 + float(id), r * 1.6), 227);
		t += 0.05 * detail * noise(vec2(across * 11.0 + float(id) * 3.0, r * 1.1), 228);
		vec3 petal = at(t) + shine() * light * 0.42 * exp(-max(d, 0.0) * mix(26.0, 9.0, softness)) * along;
		petal *= mix(vec3(1.0), 0.5 + rainbow(along * 0.9 + f), film * 0.8);
		float shade = 1.0 - 0.62 * light * exp(-max(-d, 0.0) * 6.5);
		c += open * covers * petal;
		if (covers >= 1.0) {
			return c;
		}
		open *= (1.0 - covers) * shade;
	}
	return c + open * at(0.06 + 0.1 * noise(p * 0.5, 224));
}`;
