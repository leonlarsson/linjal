/** One great hoop of light, soft on one side and sharp on the other. */
export const RING = `
/** 1 for colors that never get dark: there the ring is a shade in bright air. */
float paleness() {
	return smoothstep(0.12, 0.22, dot(at(0.0), vec3(0.3, 0.6, 0.1)));
}

/** How far a place is from a tilted ring, less than nothing inside it, and which way it is from its middle. */
vec3 fromRing(vec2 o, float r, float tilt) {
	float a = dot(o, o);
	float d = 1.118 * (a - r * r) / sqrt(4.0 * (o.x * o.x + o.y * o.y / (tilt * tilt)) + r * r);
	return vec3(d, o / sqrt(a + 0.06));
}

vec2 toward(float angle) {
	return vec2(cos(angle), sin(angle));
}

vec3 shape(vec2 p) {
	float tilt = mix(0.6, 0.94, chance(2, 400));
	float r = mix(0.76, 0.94, chance(1, 400)) / sqrt(tilt);
	// It lies off the middle, and more so the way the picture is long.
	vec2 room = clamp(0.5 * whole / unit, 0.8, 1.8);
	vec2 m = room * toward(6.2831853 * chance(3, 400)) * mix(0.08, 0.32, chance(4, 400));
	m = vec2(heading.x * m.x + heading.y * m.y, heading.x * m.y - heading.y * m.x);
	// From close by it's the band that's in the middle, not the empty room inside it.
	float close = smoothstep(1.25, 2.4, size);
	vec2 w = p - m * (1.0 - close) + (0.15 + folds) * 0.3 * noise2(p * 0.34, 401);
	vec2 q = turned(w, 6.2831853 * chance(5, 400));
	q.y /= tilt;
	// Its near side is out of focus and its far side is sharp, its outer edge not quite where its inner one is.
	float angle = 1.5707963 + 1.4 * (chance(6, 400) - 0.5);
	float skew = mix(0.4, 1.2, chance(7, 400)) * (chance(8, 400) > 0.5 ? 1.0 : -1.0);
	vec2 near = toward(angle);
	vec2 nearOut = toward(angle + skew);
	vec2 nearIn = toward(angle - skew);
	// It burns brightest at one place, and is nearly out across from there.
	vec2 hottest = toward(angle + 3.1415927 + 2.2 * (chance(9, 400) - 0.5));
	q += close * r * toward(angle + 1.9 * sign(skew));
	float pale = paleness();

	float least = max(mix(0.004, 0.045, softness * softness * softness), 0.8 / (unit * size));
	float most = mix(0.14, 0.56, softness);
	float heat = 0.0;
	float edge = 0.0;
	float spill = 0.0;
	// From the farthest hoop to the nearest, which hides some of what's behind it.
	for (int i = 2; i >= 0; i--) {
		float f = float(i);
		float apart = f * mix(0.03, 0.22, detail) * mix(0.7, 1.3, chance(i, 405));
		// Each touches the last on the far side, and lies outside it on the near one.
		vec3 from = fromRing(q - near * apart * 0.9, r + apart * (i == 1 ? 0.9 : 0.55), tilt);
		vec2 u = from.yz;
		// They weave in and out of one another where they're apart.
		float loose = 0.25 + 0.75 * (0.5 + 0.5 * dot(u, near));
		float d = from.x + (0.05 + 0.26 * folds) * loose * noise(u * 0.5 + f * 11.0, 411);

		float own = 0.25 * noise(u * 0.6 + f * 5.0, 406);
		float k1 = clamp(0.5 + 0.5 * dot(u, nearOut) + own, 0.0, 1.0);
		float k2 = clamp(0.5 + 0.5 * dot(u, nearIn) - own, 0.0, 1.0);
		float outer = mix(least, most, k1 * k1 * k1);
		float inner = mix(least * 2.0, most * 1.3, k2 * k2);
		float s = d > 0.0 ? d / outer : -d / inner;
		// A hot line along its middle, in a glow that falls away for a long while.
		float body = 0.6 * exp(0.35 - sqrt(2.4 * s * s + 0.1225)) + 0.4 * exp(0.3 - sqrt(9.0 * s * s + 0.09));
		// Long threads in it, as in silk, that go round with it.
		float silk = noise(vec2(s * 2.1 * sign(d) + u.x * 0.4 + f * 3.0, u.y * 0.4 + f * 7.0), 408);
		float tone = body * exp(detail * 0.95 * silk * smoothstep(0.05, 0.7, s));

		float day = 0.5 + 0.5 * dot(u, hottest) + 0.35 * noise(u * 0.8 + f * 3.0, 409);
		float bright = mix(0.16, 1.15, smoothstep(-0.05, 1.0, day)) * mix(1.0, 0.45, k1 * k2);
		float share = i == 0 ? 1.0 : 0.7;
		heat = heat * (1.0 - 0.65 * body) + share * tone * bright;
		spill += share * bright * exp(-abs(d) * mix(3.2, 1.7, softness));
		edge += share * body * body * body * (1.0 - max(k1, k2)) * bright;
	}

	// Another one answers it, faint and farther off.
	vec2 off = toward(6.2831853 * chance(10, 400)) * mix(0.35, 0.85, chance(11, 400));
	vec3 other = fromRing(q - off, r * mix(0.9, 1.5, chance(12, 400)), mix(tilt, 1.0, 0.5));
	float faint = clamp(0.5 - 0.5 * dot(other.yz, hottest) + 0.4 * noise(other.yz * 0.8, 410), 0.0, 1.0);
	heat += 0.22 * faint * bump(other.x, mix(0.02, 0.3, faint) * mix(0.5, 1.5, softness));

	float t = 1.0 - exp(-1.6 * heat);
	t += 0.14 * light * spill * (1.0 - t);
	t = 0.02 + 0.98 * t;
	vec3 c = at(t) + shine() * edge * 0.6 * light;
	vec3 deep = at(0.0) + 0.001;
	// In bright air it takes light away instead, and most where it's deepest.
	float air = clamp(0.8 + 0.2 * noise(p * 0.5, 412) + 0.1 * dot(p, hottest) + 0.16 * light * spill, 0.6, 1.0);
	float shade = min(t * (1.5 - 0.5 * t), 1.0);
	vec3 shaded = at(air * (1.0 - shade)) * mix(vec3(1.0), deep * mix(1.0, 1.0 / max(deep.r, max(deep.g, deep.b)), 0.5), 0.75 * shade * shade);
	c = mix(c, shaded + shine() * edge * 0.3 * light, pale);

	vec3 oil = mix(c, vec3(max(c.r, max(c.g, c.b))), 0.55) * (0.4 + 1.1 * rainbow(1.1 * t + 0.3 * dot(p, near)));
	return mix(c, oil, film * mix(0.9 * smoothstep(0.05, 0.4, t), 0.45, pale));
}`;
