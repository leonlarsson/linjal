/** The inside of a shell, where thin bands of color flow. */
export const NACRE = `
/** How high the shell is at a place, in wide hollows with soft ridges between them. */
float hollowed(vec2 p) {
	vec2 w = p * 0.52 + vec2(chance(1, 520), chance(2, 520)) * 9.0;
	w += (0.15 + folds) * 0.7 * noise2(w * vec2(0.7, 0.8), 521);
	float large = noise(w * vec2(0.95, 0.8), 523);
	float ridge = noise(w * vec2(0.8, 1.2) + 4.0, 524);
	return large + (0.2 + 0.75 * folds) * (0.6 - sqrt(ridge * ridge + mix(0.035, 0.12, softness)) * 1.5);
}

vec3 shape(vec2 p) {
	float e = mix(0.03, 0.16, softness);
	float h = hollowed(p);
	vec2 g = vec2(hollowed(p + vec2(e, 0.0)) - h, hollowed(p + vec2(0.0, e)) - h) / e;
	vec3 toLight = normalize(vec3(-0.5, 0.62, 0.62));
	vec3 n = normalize(vec3(-g * 0.95, 1.0));
	float lit = dot(n, toLight);
	// Some light comes back up from the other side, so no hollow is lost in the dark.
	float back = smoothstep(-0.1, 0.9, dot(n, vec3(0.6, -0.55, 0.3)));
	// A ridge between here and the light keeps some of it off.
	float shade = smoothstep(-0.1, 0.65, hollowed(p + 0.42 * toLight.xy) - h);
	float deep = smoothstep(-0.75, 0.6, h);

	// It grew out from one place in layers, thicker in some parts than in others.
	float angle = 6.28318 * chance(4, 520);
	vec2 from = p - (2.4 + chance(5, 520)) * vec2(cos(angle), sin(angle));
	float busy = smoothstep(-0.4, 0.3, noise(p * 0.5 + 6.0, 528));
	float thick = 0.72 * sqrt(dot(from, from) + 0.2) + 0.55 * noise(p * 0.42 + 3.0, 526) + 0.3 * h + 0.1 * noise(p * 1.2, 527);
	// Some layers are much wider than others.
	float around = thick * mix(1.0, 2.6, detail) + mix(0.5, 1.2, detail) * noise(vec2(thick * 1.25 + 5.0, 0.4), 529);
	float fine = 1.5 / (unit * size);
	float soft = max(mix(0.03, 0.6, min(softness * mix(1.3, 0.35, busy), 1.0)), fine * 12.0 * detail);
	float band = fract(around);
	float past = smoothstep(1.0 - soft, 1.0, band);
	float rise = band * (1.0 - past);
	float under = max(exp(-band * 4.0), past);
	// Between the edges there are only bands of color, with no edge of their own.
	float ripple = sin(6.28318 * (around * 2.0 + 0.4 * noise(p * 0.9, 530))) * busy * detail;
	// Each layer leans a little toward the light at its edge, so the sheen breaks from one to the next.
	lit += mix(0.08, 0.24, busy) * (rise - 0.4) + 0.03 * ripple;

	float day = smoothstep(-0.25, 1.05, lit) * (1.0 - 0.55 * shade);
	float t = 0.6 * day * mix(0.45, 1.0, deep) + 0.13 * deep + mix(0.05, 0.12, busy) * (rise - 0.6 * under);
	t += (0.03 + 0.24 * back) * (1.0 - day) * (0.45 + 0.55 * rise);
	float wide = mix(0.1, 0.28, softness);
	float sheen = bump(lit - 0.98, wide) * (1.0 - 0.7 * shade);
	t = max(t, 0.0) + 0.26 * light * sheen;
	vec3 c = at(t);
	float most = max(c.r, max(c.g, c.b));
	float warm = clamp((c.r - c.b) / (most + 0.001), 0.0, 1.0);

	// The pearl's colors go round by how thick it is and how it leans, and each layer has its own part of them.
	float way = thick * mix(0.75, 1.35, detail) + 0.45 * lit + chance(3, 520) + 0.1 * ripple;
	way += 0.32 * rise * (chance(int(floor(around)) + 50, 525) - 0.3);
	way += 0.1 * sin(6.28318 * (way - 0.83));
	// Over a warm color they only go from rose to cream and lilac, as green would turn it brown.
	vec3 pearl = 0.5 + 0.5 * cos(6.28318 * (way + mix(vec3(0.0, 0.33, 0.67), vec3(0.0, 0.14, 0.4), smoothstep(0.15, 0.6, warm) * (1.0 - 0.75 * smoothstep(0.7, 1.0, most)))));
	// Pearl has no yellow in it: that's cream here. And no part of it is dark.
	pearl.b += 0.6 * min(pearl.r, pearl.g);
	pearl = 0.12 + 0.88 * pearl / (max(pearl.r, max(pearl.g, pearl.b)) + 0.05);

	float plain = min(c.r, min(c.g, c.b)) / (most + 0.001);
	float much = (mix(0.75, 0.3, most) + 0.35 * film) * smoothstep(0.02, 0.35, t + 0.4 * most);
	c *= mix(vec3(1.0), 0.25 + 1.2 * pearl, clamp(much, 0.0, 1.0));
	// Beside the sheen the pearl shows its own colors, whatever lies under them.
	float beside = bump(lit - 0.68, 0.26) * smoothstep(0.1, 0.5, t);
	c = mix(c, pearl * (0.1 + 0.95 * most), mix(0.6, 0.36, most) * beside * (0.5 + 0.5 * light));
	c += c * pearl * light * 0.35 * beside;
	// Where the two cancel out they'd be grey: it turns to white there, as pearl does.
	most = max(c.r, max(c.g, c.b));
	float pale = clamp(min(c.r, min(c.g, c.b)) / (most + 0.001) - plain, 0.0, 1.0);
	c *= 1.0 + 1.6 * pale * smoothstep(0.04, 0.3, most) * (1.0 - 0.6 * most);
	// What's in shade goes toward the darker colors, not toward grey.
	vec3 dusk = at(0.22);
	dusk /= max(dusk.r, max(dusk.g, dusk.b)) + 0.001;
	c *= mix(vec3(1.0), dusk, clamp(0.4 * shade + 0.35 * (1.0 - day) + 0.3 * mix(0.3, 1.0, busy) * under, 0.0, 0.8));
	c += shine() * light * 0.42 * sheen * sheen * (0.75 + 0.5 * pearl);
	most = max(c.r, max(c.g, c.b));
	return c / pow(1.0 + pow(most, 8.0), 0.125);
}`;
