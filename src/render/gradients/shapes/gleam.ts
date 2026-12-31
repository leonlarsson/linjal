/** Fans of light on finely turned metal. */
export const GLEAM = `
/** Four numbers from 0 to 1 at once, by the seed. */
vec4 chances(int i, uint layer) {
	uint h = mixed(uint(i) + mixed(layer + uint(seed) * 977u));
	return vec4(h & 255u, (h >> 8) & 255u, (h >> 16) & 255u, h >> 24) / 255.0;
}

/** Fine grooves, each its own depth: none where they're thinner than a pixel. */
float grooves(float r, float count, int layer) {
	float x = r * count;
	float i = floor(x);
	float f = x - i;
	float seen = smoothstep(1.0, 3.5, unit * size / count);
	return seen * (mix(chance(int(i), layer), chance(int(i) + 1, layer), f * f * (3.0 - 2.0 * f)) - 0.5);
}

/** How far something has swayed by now, by when it does: nothing where the loop begins. */
float swayed(float when) {
	float beat = 6.2831853 * when;
	return sway * (sin(turn + beat) - sin(beat));
}

vec3 shape(vec2 p) {
	vec4 place = chances(0, 500u);
	vec4 way = chances(1, 500u);
	// Where the metal was turned round: past the picture's edge, or just inside it.
	float side = 6.2831853 * place.x;
	vec2 m = vec2(cos(side) * 1.3, sin(side)) * mix(1.3, 2.2, place.y);
	// It's seen from a little to one side, which makes its circles narrower one way.
	float lean = 3.1415927 * place.z;
	vec2 narrower = vec2(1.0, mix(1.0, 1.55, place.w));
	vec2 w = turned(p - m, lean) * narrower;
	vec2 toUs = turned(-m, lean) * narrower;
	float away = length(toUs);
	toUs /= away;
	float r = length(w);
	float past = r - away;
	float fine = 1.5 / (unit * size);
	// Part of it is nearer than the rest, and out of focus.
	float blurred = smoothstep(-0.25, 0.5, noise(p * 0.45, 501));

	// Its face goes up and down a little on the way out, so each light is brightest somewhere along its fan.
	float slope = 0.28 * sin(past * mix(0.5, 1.2, way.x) + 0.4 * swayed(way.w));
	float bend = (way.y > 0.5 ? 1.0 : -1.0) * mix(0.2, 0.6, way.z);
	float swing = folds * (bend * past + 0.18 * sin(past * 1.3 + 6.28 * way.z) + 0.16 * noise(p * 0.34, 503));
	float rim = 0.0;
	float shade = 1.0;
	int steps = 1 + int(way.w * 1.99);
	for (int k = 0; k < steps; k++) {
		vec4 edge = chances(k, 504u);
		float d = r - max(away + (k == 0 ? -0.55 : 0.6) + 0.75 * (edge.x - 0.5), 0.8);
		float wide = mix(0.004, 0.06, softness) + 0.06 * blurred * (0.2 + softness) + fine;
		float s = smoothstep(-wide, wide, d);
		// Nothing is changed where the picture's middle is, so there's always a fan there.
		float other = k == 0 ? s - 1.0 : s;
		// Past each edge the light has gone round by some, and one side lies lower, in the other's shade.
		float turns = edge.y * 2.0 - 1.0;
		float down = edge.w > 0.4 ? 1.0 : -1.0;
		swing += (sign(turns) * 0.14 + 0.3 * turns) * other;
		slope += (edge.z - 0.5) * 0.8 * other;
		shade *= 1.0 - 0.55 * (down > 0.0 ? s : 1.0 - s) * exp(-abs(d) / 0.085);
		rim += bump(d + down * 0.5 * wide, wide * 0.6);
	}

	// In the very middle the grooves go every way at once, so no fan is any stronger there.
	vec2 u = turned(w / sqrt(r * r + 0.012), swing);
	float groove = (0.35 * grooves(r, 170.0, 507) + 0.65 * grooves(r, 390.0, 508)) * detail * (1.0 - 0.85 * blurred);
	float dark = 1.0;
	float hot = 0.0;
	for (int i = 0; i < 4; i++) {
		vec4 lamp = chances(i, 505u);
		bool isFirst = i == 0;
		// The first fan always comes toward the picture, the second goes the other way, and the rest between.
		float angle = isFirst ? 0.6 * (lamp.x - 0.5) : i == 1 ? 3.1 + 0.5 * lamp.x : (i == 2 ? 1.0 : -1.0) * mix(0.75, 2.1, lamp.x);
		angle += 0.14 * swayed(lamp.z);
		float narrow = mix(26.0, 8.0, softness) * (isFirst ? mix(0.6, 1.6, lamp.y) : mix(0.6, 3.0, lamp.y));
		float off = 1.0 - dot(u, turned(toUs, angle));
		// Close about its line it's bright, and a weak light goes on far to both sides.
		float fan = 1.0 / sq(1.0 + 0.55 * off * narrow);
		float strength = isFirst ? 1.0 : mix(0.3, 0.9, lamp.w);
		strength *= exp(-sq((slope - (isFirst ? 0.0 : lamp.z - 0.5)) / 0.6)) * (1.0 + groove * (1.3 - fan));
		dark *= 1.0 - clamp(0.94 * strength * fan, 0.0, 0.97);
		hot += strength * fan * fan * fan;
	}
	float t = 0.01 + 0.97 * (1.0 - dark) * shade;
	hot *= hot * shade;
	t += (0.35 * rim * t + 0.1 * hot) * light;
	vec3 c = at(t) + shine() * light * 0.35 * hot * smoothstep(0.6, 1.0, t);
	// As on a disc, its rainbow goes across each fan and a little along it.
	float across = u.x * toUs.y - u.y * toUs.x;
	return c * mix(vec3(1.0), 0.45 + 1.2 * rainbow(across * 1.25 + r * 0.22), film * 0.85 * smoothstep(0.05, 0.5, t));
}`;
