/** A bending band of light that comes apart into rows of dots, fanned out across its bends. */
export const FRINGE = `
/** The way the band goes: how high it is, how steep and how bent. */
vec3 course(float x) {
	float tall = 0.1 + 0.42 * folds;
	float k = mix(1.15, 1.75, chance(0, 700));
	float a = k * (x - 0.8 * chance(1, 700) + 0.4) + 0.3 * sway * sin(turn);
	float b = 1.83 * k * x + 6.2831853 * chance(2, 700) + 0.55 * sway * sin(turn + 2.0);
	float low = 0.24 * tall;
	return vec3(
		tall * (cos(a) - 0.5) + low * sin(b),
		-k * tall * sin(a) + 1.83 * k * low * cos(b),
		-k * k * tall * cos(a) - 3.349 * k * k * low * sin(b));
}

/** Where a place is along the band and how far off it, with the rows straight across where they leave it. */
vec2 laid(vec2 p) {
	float s = p.x;
	float across = 0.0;
	for (int i = 0; i < 3; i++) {
		vec3 c = course(s);
		float flat_ = inversesqrt(1.0 + c.y * c.y);
		vec2 off = p - vec2(s, c.x);
		across = (off.y - c.y * off.x) * flat_;
		float bent = abs(c.z) * flat_ * flat_ * flat_;
		// Rows never meet: past the middle of a bend they go on side by side.
		s += (off.x + c.y * off.y) * flat_ * flat_ / (1.0 + 1.6 * abs(across) * bent);
	}
	return vec2(s, across);
}

vec2 heart() {
	float x = 0.8 * chance(1, 700) - 0.4;
	return vec2(x, course(x).x);
}

vec3 shape(vec2 p) {
	const float STEP = 0.002;
	float fine = 1.0 / (unit * size);
	float side = chance(3, 700) > 0.5 ? 1.0 : -1.0;
	vec3 under = course(p.x);
	// How far into the glow it is; the dots are on the other side.
	float deep = -side * (p.y - under.x) * inversesqrt(1.0 + under.y * under.y);
	float smoke = noise(p * vec2(0.9, 1.1) + 4.0, 702) + 0.45 * noise(p * 2.1 + 9.0, 703);

	// The glow: sharper toward the dots, and long and smoky the other way.
	float wide = mix(0.2, 0.5, softness) * max(1.0 + 0.8 * smoke, 0.3);
	float into = max(deep, 0.0) / wide;
	float edge = mix(0.045, 0.085, softness) * (1.0 + 0.4 * smoke);
	float cut = 1.0 / (1.0 + exp(-(deep - 0.015) / edge));
	float glow = (0.75 + 0.3 * noise(p * 0.7 + 21.0, 706)) * exp(-into * (0.55 + 0.45 * into)) * cut;
	glow += 0.16 * exp(-abs(deep + 0.1 * smoke) / 0.34);
	// Behind it a wash of the same light, which goes far and drifts like mist.
	float mist = 0.5 + 0.5 * noise(p * vec2(0.55, 0.75) + 31.0, 708) + 0.35 * smoke;
	glow += 0.34 * max(mist, 0.0) * cut * exp(-sq(max(deep, 0.0) / mix(0.7, 1.15, softness)));

	float dots = 0.0;
	float warm = 0.0;
	if (abs(deep) < 1.1) {
		vec2 here = laid(p);
		vec2 right = (laid(p + vec2(STEP, 0.0)) - here) / STEP;
		vec2 up = (laid(p + vec2(0.0, STEP)) - here) / STEP;
		vec3 way = course(here.x);
		float n = inversesqrt(1.0 + way.y * way.y);
		float bent = abs(way.z) * n * n * n;
		float z = -side * here.y;
		float rows = mix(8.0, 30.0, detail);
		float apart = 1.0 / rows;
		float gap = apart * 0.55;
		float gone = exp(-sq(z / 0.62));
		// The dots come where it bends, and a little of them anywhere.
		float open = 0.06 + 0.94 * smoothstep(0.1, 0.95, bent + 0.55 * noise(vec2(here.x * 0.8, 1.3), 701));
		// Some rows are stronger than others, and their light reaches farther.
		float strong = 0.5 + 0.75 * noise(vec2(here.x * rows * 0.43, 0.5), 704) + 0.35 * noise(vec2(here.x * 2.3, 2.5), 705);
		strong = clamp(strong, 0.06, 1.3);
		// Some of it is out of focus, and its dots are larger and fainter.
		float blur = smoothstep(0.1, 0.9, 1.6 * abs(noise(vec2(here.x * 0.6 + 5.0, 0.6), 707))) * softness;
		float melt = mix(0.06, 0.2, softness);
		float soft = smoothstep(-melt, melt, z);
		float round_ = mix(0.17, 0.28, soft) * gap * (1.0 + 0.9 * blur);
		float long_ = max(mix(round_, gap, soft * soft), 0.7 * fine);
		float thick = max(round_ + 0.16 * max(z + 0.02, 0.0), 0.7 * fine);
		float det = right.x * up.y - right.y * up.x;
		vec2 middle = floor(vec2(here.x / apart, here.y / gap) + 0.5);
		for (int j = -1; j <= 1; j++) {
			for (int i = -1; i <= 1; i++) {
				vec2 o = middle + vec2(float(i), float(j));
				vec2 m = here - o * vec2(apart, gap);
				// How far that is in the picture itself, so dots stay round where rows crowd together.
				vec2 off = vec2(m.x * up.y - m.y * up.x, m.y * right.x - m.x * right.y) / det;
				float a = (off.x + way.y * off.y) * n;
				float b = (off.y - way.y * off.x) * n;
				float far = -side * o.y * gap;
				float run = 0.5 + 0.5 * sin(far * 8.0 - turn * 2.0 + 6.2831853 * chance(int(o.x) + 400, 705));
				dots += exp(-sq(a / thick) - sq(b / long_)) * (0.55 + 0.75 * run);
			}
		}
		float lit = z < 0.0 ? 0.72 * exp(z / 0.11) + 0.28 * exp(z / 0.4) : exp(-sq(z / 0.26)) / (1.0 + sq(z / mix(0.07, 0.13, softness)));
		dots *= open * (0.35 + strong) * lit * mix(1.0, 0.6, blur) * gone;
		// They're warmest just before they melt.
		warm = smoothstep(0.06, 0.4, dots) * smoothstep(0.11, 0.0, z);
		// Past there the rows are long rays, which lose themselves in the glow.
		float reach = mix(0.1, 0.4, clamp(strong, 0.0, 1.0)) * (0.8 + 0.7 * softness);
		float rays = z > 0.0 ? exp(-z / reach) * smoothstep(0.0, 0.13, z) : 0.0;
		glow += open * gone * (1.5 * strong * rays + 0.35 * light * exp(-abs(z) / 0.09));
	}
	float t = 1.0 - exp(-1.1 * glow);
	vec3 col = at(0.02 + t * (0.8 + 0.12 * smoke)) * (0.6 + 0.5 * smoothstep(0.0, 0.5, t));
	vec3 dot_ = at(0.56 + 0.18 * min(dots, 1.0) + 0.26 * warm);
	return col * (1.0 - 0.35 * min(dots, 1.0)) + dot_ * (0.85 + 0.75 * light) * (1.0 - 0.25 * warm) * dots;
}`;
