/** The walls of a gorge, in fine layers and lit from above. */
export const STRATA = `
/** How far inside a wall's edge a place is, and which way that grows; below nothing it's beside it. */
vec3 within(vec2 p, int i, float side, float off) {
	float f = float(i);
	vec3 large = (0.2 + 0.95 * folds) * noiseSlope(vec2(p.y * 0.62 + f * 3.7, p.x * 0.22 + f * 1.9), 460 + i);
	vec3 small = 0.22 * folds * noiseSlope(vec2(p.y * 1.3 + f * 5.3, p.x * 0.4 - f), 468);
	return vec3(side * p.x - off + large.x + small.x, side + 0.22 * large.z + 0.4 * small.z, 0.62 * large.y + 1.3 * small.y);
}

/** The hollows and swells the water left in a wall, and which way they rise. */
vec3 carved(vec2 p, int i) {
	float f = float(i);
	vec3 large = 0.66 * noiseSlope(p * vec2(0.78, 0.4) + f * 2.3, 470);
	vec3 small = mix(0.24, 0.07, softness) * noiseSlope(p * vec2(1.6, 0.8) - f * 3.1, 471);
	return vec3(large.x + small.x, large.yz * vec2(0.78, 0.4) + small.yz * vec2(1.6, 0.8));
}

/** One bed of rock after another, each even in itself, with a small step up to the next. */
float layered(float x, int layer) {
	float i = floor(x);
	float f = x - i;
	return mix(chance(int(i), layer), chance(int(i) + 1, layer), smoothstep(0.5, 1.0, f)) - 0.5;
}

vec3 shape(vec2 p) {
	float fine = 1.5 / (unit * size);
	vec2 q = p + (0.15 + 0.5 * folds) * noise2(p * 0.42, 472);
	q.x += 0.7 * (chance(0, 475) - 0.5);
	float first = chance(1, 475) > 0.5 ? 1.0 : -1.0;
	// The light comes down the gap, behind the nearest walls and before the farthest.
	vec3 sun = vec3(0.9 * (chance(2, 475) - 0.5), mix(0.35, 1.05, chance(3, 475)), mix(-1.1, -0.35, chance(4, 475)));
	// What's seen is summed up as a tone, so an edge out of focus goes through the colors and is never grey.
	float tone = 0.0;
	float thick = 0.0;
	float left = 1.0;
	float beside = 9.0;

	int i = 0;
	// Goes from one that's here to the next, the nearest first: what's behind a wall is never worked out.
	do {
		float f, side, d, depth, blur, covers, shaded;
		vec3 wall;
		bool isLast;
		do {
			f = float(i);
			isLast = i == 7;
			side = (i & 1) == 0 ? first : -first;
			float off = 1.3 - 0.19 * f + 0.25 * (chanceOf(i, 476, 8) - 0.5);
			wall = isLast ? vec3(1.4 + 0.7 * side * q.x, 0.7 * side, 0.2) : within(q, i, side, off);
			d = wall.x;
			depth = 0.45 - 0.3 * f;
			blur = fine + softness * (0.22 * sq(depth + 0.85) + 0.05 * sq(softness));
			covers = isLast ? 1.0 : smoothstep(-blur, blur, d);
			shaded = beside;
			beside = min(beside, max(-d, 0.0));
			i++;
		} while (covers <= 0.0 && i < 8);

		int which = i - 1;
		vec2 lean = wall.yz;
		vec3 hollow = carved(q, which);
		float u = hollow.x;
		vec2 swell = hollow.yz;
		// Fine layers of rock lie through all of a wall, so where it's hollow they bend round that.
		vec2 lie = vec2(0.3 * (chanceOf(which, 477, 8) - 0.5), (chanceOf(which, 478, 8) > 0.5 ? 1.0 : -1.0) * mix(0.12, 0.42, chanceOf(which, 479, 8)));
		float bed = 0.62 * d + 0.34 * u + dot(lie, q);
		// Some of them are thick and some thin, and whole parts are worn smooth.
		float worn = noise(q * 0.9 + f * 4.0, 474);
		bed += 0.12 * layered(bed * 3.0 + f * 31.0, 473) + 0.05 * worn;
		vec2 across = 0.62 * lean + 0.34 * swell + lie;
		float from = f * 23.0;
		float layers = 0.7 * layered(bed * 5.5 + from, 475) + 0.9 * layered(bed * 15.0 + from, 479) + 0.8 * layered(bed * 41.0 + from, 478);
		layers += 0.5 * layered(bed * 103.0 + from, 477) * (1.0 - smoothstep(0.004, 0.012, fine));
		// Now and then there's a dark seam.
		layers -= 0.55 * bump(layered(bed * 9.0 + from, 476), 0.03) * smoothstep(-0.2, 0.3, worn);
		layers *= detail * mix(0.65, 1.0, detail) * (1.0 - smoothstep(0.0, 0.2, blur)) * mix(0.4, 1.0, smoothstep(-0.4, 0.25, worn));
		float slope = 0.4 + 2.2 * exp(-max(d, 0.0) / mix(0.08, 0.34, softness));
		vec3 n = normalize(vec3(-lean * slope - swell * 1.5 - layers * 0.9 * across / (0.35 + length(across)), 1.0));
		// The last wall is well behind the light, so that spreads over it.
		vec3 to = sun - vec3(q, depth + 0.4 * u - (isLast ? 0.7 : 0.0));
		float far = dot(to, to) + 0.01;
		float faces = dot(n, to) / sqrt(far);
		// It goes over into the shade by degrees, as light does on something round.
		float wrap = mix(0.12, 0.4, softness);
		float direct = pow(max(faces + wrap, 0.0) / (1.0 + wrap), 1.6) * 1.35 / (0.95 + 0.5 * far / (1.0 + 0.16 * far));
		float shade = 1.0 - 0.85 * exp(-shaded / 0.3);
		float open = smoothstep(-0.6, 0.3, u) * shade;
		// What the lit walls across send back.
		float back = max(dot(n, normalize(vec3(-0.75 * side, -0.35, 0.4))) * 0.7 + 0.3, 0.0) / (0.84 + 0.18 * length(q));
		float t = direct * mix(0.9, 2.5, light) * mix(0.45, 1.0, open) * mix(0.3, 1.0, shade) + 0.5 * back * open + 0.015;
		// The air in the gap is full of light too, before what's farther off.
		t += 0.3 * exp(-1.6 * dot(to.xy, to.xy)) * smoothstep(0.0, 1.0, to.z);
		t = 1.0 - exp(-t);
		t = mix(t, t * t * (3.0 - 2.0 * t), 0.5);
		t *= 1.0 + 0.46 * layers;
		tone += left * covers * t;
		thick += left * covers * bed;
		left *= 1.0 - covers;
	} while (i < 8 && left >= 0.004);

	vec3 c = at(tone) + shine() * light * 0.5 * pow(clamp(tone, 0.0, 1.1), 6.0);
	return c * mix(vec3(1.0), 0.5 + 1.1 * rainbow(thick * 1.2 + tone * 0.4), film * 0.8 * smoothstep(0.1, 0.6, tone));
}`;
