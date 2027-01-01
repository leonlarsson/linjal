/** A sea of clouds from above, with the sun low behind it. */
export const CLOUDS = `
/** Round billows pressed together: which way each leans, and how high it stands there. */
vec3 billows(vec2 p, int layer, float crisp) {
	ivec2 cell = ivec2(floor(p));
	vec2 f = p - vec2(cell);
	float sum = 0.0;
	vec2 lean = vec2(0.0);
	// Three beside one another at a time.
	for (int j = -1; j <= 1; j++) {
		ivec2 o = cell + ivec2(layer * 31 - 1, layer * 47 + j);
		vec4 two = directionsAt(o);
		vec2 last = directionAt(o + ivec2(2, 0));
		vec3 across = vec3(two.xz, last.x);
		vec3 x = f.x + vec3(0.5, -0.5, -1.5) - 0.32 * across;
		vec3 y = f.y - float(j) - 0.5 - 0.32 * vec3(two.yw, last.y);
		vec3 near = exp(-crisp * (x * x + y * y + 0.24 * across));
		sum += near.x + near.y + near.z;
		lean += vec2(dot(near, x), dot(near, y));
	}
	return vec3(lean / sum, log(sum) / crisp);
}

vec3 shape(vec2 p) {
	float horizon = mix(-0.15, 1.0, chance(0, 380));
	vec2 sun = vec2(mix(-1.2, 1.2, chance(1, 380)), horizon + mix(0.0, 0.3, chance(2, 380)));
	float behind = chance(3, 380);
	vec3 c = vec3(0.0);
	float open = 1.0;
	int tall = 2 + int(chance(4, 380) * 3.0);
	float tower = mix(-1.0, 1.0, chance(5, 380));
	float day = smoothstep(-0.5, 0.45, noise(p * vec2(0.55, 0.8) + 4.0, 389));

	// The nearest first: what's behind a full one is never worked out.
	// On to the next that reaches up here is a loop of its own, which is quicker without a graphics card.
	// Counted from what differs by pixel: some graphics cards take a plain 0 for the same in a whole block.
	int i = p.x > 1e6 ? 1 : 0;
	do {
		float f, far, calm, fine, body, edge;
		vec2 w;
		vec3 a;
		bool isHere;
		do {
			f = float(i);
			far = f / 7.0;
			float s = 2.9 * pow(0.6, f);
			vec2 q = vec2(p.x / s + 9.0 * chanceOf(i, 381, 8), (p.y - horizon) / s + 1.0);
			float rise = mix(0.1, 0.45 + 0.35 * folds, chanceOf(i, 382, 8)) * (1.0 - 0.35 * far);
			if (i == tall) {
				rise += (0.35 + 0.55 * folds) * exp(-sq((p.x - tower) / (0.8 * s + 0.2)));
			}
			isHere = q.y < rise + 1.2;
			if (isHere) {
				w = q + 0.14 * noise2(q * 0.8 + f * 5.0, 383);
				float top = rise + (0.15 + 0.55 * folds) * (0.6 + 0.3 * far) * noise(vec2(w.x * mix(0.8, 0.4, far), f * 3.7), 385);
				// Far ones are seen from the side, so they lie flat.
				w *= vec2(mix(1.0, 0.7, far), 1.0) * (1.0 + 0.5 * max(1.0 - 0.5 * f, 0.0));
				a = billows(w * vec2(1.7, 2.0) + f * 7.0, 386, 5.5);
				// Full of small ones in some places, smooth and blown soft in others.
				calm = smoothstep(-0.35, 0.4, noise(q * 1.1 + f * 4.0, 395));
				fine = mix(0.35, 1.15, detail) * mix(1.3, 0.5, calm) * mix(1.15, 0.7, softness);
				body = 1.32 * (top - q.y) + 0.6 * (a.z - 0.3 * max(a.z, 0.0)) + 0.14;
				edge = (0.05 * far * far + mix(0.008, 0.13, softness)) * mix(1.0, 1.8, far) * mix(0.6, 1.8, calm);
				// Small ones that stand off by themselves are only wisps.
				edge += 2.0 * clamp(-body, 0.0, 0.08);
				isHere = body + 0.18 * fine > -0.5 * edge;
			}
			i++;
		} while (!isHere && i < 8);

		if (isHere) {
			vec3 b = billows(w * vec2(4.3, 4.8) + f * 3.0, 387, 6.0);
			vec3 e = f > 5.0 ? vec3(0.0) : billows(w * 11.0 + f * 2.0, 388, 5.0);
			float wool = f > 4.0 ? 0.0 : noise(w * 25.0, 396);
			// Finer ones the larger the picture is, each only once it has the pixels to be seen.
			float room = 2.9 * pow(0.6, f) * unit / (1.0 + 0.5 * max(1.0 - 0.5 * f, 0.0));
			float finer = smoothstep(7.0, 22.0, room / 27.0);
			float finest = smoothstep(5.0, 16.0, room / 64.0) * smoothstep(620.0, 900.0, unit);
			vec2 curled = w + 0.012 * vec2(wool, b.z * 3.0);
			vec3 g = finer > 0.0 ? finer * billows(curled * 27.0 + f * 5.0, 397, 5.0) : vec3(0.0);
			vec3 h = finest > 0.0 ? finest * billows(curled * 64.0 + f * 6.0, 398, 4.5) : vec3(0.0);
			float small = (0.32 + 0.05 * far) * b.z + 0.17 * e.z + 0.03 * wool + 0.1 * g.z + 0.05 * h.z;
			// Held back past the edge of the large one they sit on, so none of them floats.
			float d = body + fine * (small - 0.35 * min(small, 0.0)) * (1.0 - 0.6 * smoothstep(0.05, 0.13, -body));
			float covers = smoothstep(-0.5 * edge, 1.5 * edge, d);
			float deep = exp(-max(d, 0.0) * 1.3);
			vec2 n = 1.5 * a.xy + fine * mix(0.3, 1.0, deep) * (0.95 * b.xy + 0.7 * e.xy + 0.42 * g.xy + 0.28 * h.xy);
			vec2 toSun = sun - p;
			float near = exp(-dot(toSun, toSun) * 0.8);
			vec2 l = toSun + vec2(0.0, 0.6);
			l /= max(length(l), 0.001);
			float toward = dot(n, l);
			float k = toward - mix(-0.05, 0.4, behind) + 0.4 * a.z + fine * (0.25 * b.z + 0.12 * wool);
			float lit = 0.5 + 0.5 * k / sqrt(mix(0.1, 0.4, softness) + k * k);
			float t = 0.01 + 0.17 * deep + 0.78 * lit * mix(0.3, 1.0, deep) * mix(0.35, 1.0, day) * mix(0.75, 1.1, near);
			// Where it's thin the sun comes through it.
			float thin = exp(-max(d + edge, 0.0) / (mix(0.04, 0.11, day) + edge)) * smoothstep(-0.3, 0.8, toward) * mix(0.08, 1.25, day) * smoothstep(0.1, 0.7, covers);
			t += light * thin * (0.12 + 0.6 * near);
			// Air between here and there takes on the light of the horizon.
			t = mix(t, 0.6 + 0.34 * near, 0.9 * pow(far, 1.8));
			vec3 cloud = at(t) + shine() * light * 0.5 * near * thin * smoothstep(0.5, 1.0, t);
			cloud *= mix(vec3(1.0), 0.45 + 1.1 * rainbow(0.8 * a.z + 0.9 * d + 0.25 * p.x), 0.85 * film * smoothstep(0.15, 0.7, t));
			cloud = mix(cloud, at(0.64 + 0.32 * near), 0.75 * smoothstep(0.5, 1.0, far));
			c += open * covers * cloud;
			open *= 1.0 - covers;
		}
	} while (i < 8 && open > 0.02);

	if (open < 0.02) {
		return c / (1.0 - open);
	}
	if (open > 0.0) {
		float up = max(p.y - horizon, 0.0);
		vec2 toSun = (p - sun) * vec2(0.45, 1.0);
		float far = dot(toSun, toSun);
		float t = 0.05 + 0.56 * exp(-up * 1.5) + 0.36 / (1.0 + 4.0 * far);
		// High and thin ones, drawn out by the wind.
		vec2 w = p * vec2(0.5, 1.7) + 0.5 * noise2(p * vec2(0.6, 1.1), 391);
		float high = noise(w, 393) + 0.3 * noise(w * vec2(2.0, 2.6), 394);
		t += (0.1 + 0.16 * chance(6, 380)) * high * smoothstep(0.0, 0.5, up);
		vec3 sky = at(t) + shine() * light * 0.7 * exp(-13.0 * (far + 0.3 * sq(toSun.x)));
		sky *= mix(vec3(1.0), 0.5 + 1.05 * rainbow(1.1 * sqrt(far + 0.01) + 0.3 * high), 0.7 * film * smoothstep(0.25, 0.8, t));
		c += open * sky;
	}
	return c;
}`;
