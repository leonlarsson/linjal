/** Long soft fur in light wind, with light through its tips. */
export const PLUME = `
/** The hairs across a lock: how high each stands, how far it reaches and the finest alone. None is thinner than a pixel. */
vec3 hairs(vec2 q, float thin, float layer, float blur) {
	// They wander a little as they go, so they gather and part, and the finest cross over the rest.
	float astray = noise(vec2(q.x * 0.8 + layer, q.y * 2.3), 485);
	float a = noise(vec2(q.x * 0.4 + layer, (q.y + 0.1 * astray) * 3.2), 486);
	float b = noise(vec2(q.x * 0.55 + layer, (q.y + 0.07 * astray) * 13.0), 487) * (1.0 - smoothstep(0.2, 0.5, 13.0 * thin));
	float c = noise(vec2(q.x * 0.8 + layer, (q.y - 0.05 * astray) * 74.0), 488) * (1.0 - smoothstep(0.2, 0.5, 74.0 * thin));
	c *= (0.15 + 0.85 * detail) * (1.0 - blur);
	b *= 1.0 - 0.6 * blur;
	return vec3(0.5 + 0.42 * a + 0.2 * b + 0.32 * c, 0.5 + 0.42 * a + 0.2 * b + 0.5 * c, c + 0.35 * b);
}

vec3 shape(vec2 p) {
	float thin = 1.0 / (unit * size);
	float way = 6.2831853 * chance(0, 480);
	vec2 along = vec2(cos(way), sin(way));
	vec2 across = vec2(-along.y, along.x);
	vec2 toLight = across * (chance(4, 480) > 0.5 ? 1.0 : -1.0);
	// The light is behind the ends of the first, and all that's far from it is in shade.
	vec2 first = turned(vec2(0.5 * sqrt(chance(1, 480)), 0.0), 6.2831853 * chance(2, 480));
	vec2 sun = first + 0.4 * along + 0.25 * toLight;
	sun *= 0.55 / max(0.55, length(sun));
	first = sun - 0.4 * along - 0.25 * toLight;
	// Where more of them are seen, the light reaches as much farther.
	float near = exp(-dot(p - sun, p - sun) * 0.6 * min(size * size, 1.0));
	// The first stays where the light is, however much it all bends.
	float bend = 0.08 + 0.8 * folds;
	vec2 held = bend * noise2(first * 0.4, 490);
	float glow = 0.55 + 0.6 * light;
	vec3 c = vec3(0.0);
	float open = 1.0;
	float day = 1.0;

	for (int i = 0; i < 6; i++) {
		float f = float(i);
		float side = chance(i, 481) > 0.5 ? 1.0 : -1.0;
		vec2 m = across * (mod(f * 2.0 + 0.5 + floor(f / 3.0), 6.0) / 6.0 - 0.5 + 0.14 * (chance(i, 482) - 0.5)) * 3.6;
		m += along * (chance(i, 483) - 0.35) * 1.5;
		m = i == 0 ? first : m;
		float angle = way + (chance(i, 484) - 0.5) * (i == 0 ? 0.3 : 1.2);
		float r = mix(1.4, 3.4, chance(i, 485));
		float widest = mix(0.6, 1.1, chance(i, 486));
		// Each goes along part of a large circle, and nothing is to be done where it can't reach.
		vec2 middle = m + r * side * vec2(-sin(angle), cos(angle));
		if (abs(length(p - middle) - r) > 1.3 * widest + 0.45 + bend) {
			continue;
		}
		vec2 w = p + bend * noise2(p * 0.4 + f * 5.3, 490) - (i == 0 ? held : vec2(0.0));
		vec2 d = turned(w - m, -angle);
		d.y *= side;
		float turnedBy = atan(d.x, r - d.y);
		float a = turnedBy * r;
		float len = length(vec2(d.x, r - d.y));
		float b = r - len;
		float u = a / 4.4 + 0.7;
		float wide = widest * (0.3 + 0.7 * smoothstep(0.0, 0.85, u));
		// Toward its end it curls in more.
		float up = clamp(u, 0.0, 1.5);
		b -= 0.45 * chance(i, 487) * up * up * up * up;
		float k = b / wide;
		float body = 1.0 - k * k - 1.1 * pow(up, 5.0);
		body = min(body, min(u * 4.0, 4.0 * len / r - 1.2));
		if (body < -0.7 || abs(turnedBy) > 2.9) {
			continue;
		}
		// Those farthest off are out of focus, and so is what's behind another, or their hairs would cross as a grid.
		float blur = clamp(softness * 0.7 + 0.5 * smoothstep(2.5, 5.0, f) + 1.3 * (1.0 - day), 0.0, 1.0);
		float spread = k / (0.7 + 0.7 * up * up);
		vec3 h = hairs(vec2(a, spread), thin / wide, f * 7.3, blur);
		float loose = mix(0.35, 1.15, smoothstep(0.1, 1.0, u));
		float cover = smoothstep(0.0, mix(0.35, 1.0, blur), body * 1.2 + 0.12 - (1.0 - h.y) * loose);
		float root = smoothstep(0.0, 0.35, u);
		cover *= root * (1.0 - 0.5 * smoothstep(0.55, 1.1, u));
		vec2 tangent = turned(vec2(cos(turnedBy), sin(turnedBy) * side), angle);
		float leans = dot(vec2(-tangent.y, tangent.x) * side, toLight);
		float rounded = smoothstep(-0.9, 0.9, k * leans + (h.x - 0.5) * 0.9);
		float grown = smoothstep(0.1, 0.95, u);
		float sheen = bump(dot(tangent, toLight) * 0.5 + (u - 0.72) * 1.7 + (h.x - 0.5) * 0.7, mix(0.24, 0.42, blur));
		float by = near * (1.0 - 0.09 * f);
		float t = 0.02 + 0.5 * grown * mix(0.25, 1.0, rounded) * mix(0.4, 1.0, by);
		t += (i == 0 ? 0.85 : 0.72) * glow * sheen * rounded * mix(0.2, 1.0, by);
		t += 0.95 * glow * grown * (1.0 - smoothstep(0.0, 0.8, body)) * by * h.y;
		t *= mix(0.6, 1.3, h.x) * mix(0.35, 1.0, day);
		// Where they thin out they keep their color, and only the thick of them gets near white.
		t = min(1.08 * (1.0 - exp(-1.35 * t)) * mix(0.8, 1.0, cover), mix(0.56, 1.1, cover));
		t *= 1.0 + 0.8 * h.z;
		vec3 lit = at(t);
		lit += shine() * (1.0 - 0.8 * clamp(lit, 0.0, 1.0)) * light * 0.7 * sheen * h.x * smoothstep(0.65, 1.0, t);
		lit *= mix(vec3(1.0), 0.5 + 1.1 * rainbow(u * 1.3 + k * 0.35 + h.x * 0.4), film * 0.85 * smoothstep(0.1, 0.6, t));
		c += open * cover * lit;
		open *= 1.0 - cover;
		day *= 1.0 - 0.7 * root * smoothstep(-0.5, 0.7, body);
		if (open < 0.01) {
			break;
		}
	}
	// Behind them all are others so far off that only their light and shade is left.
	vec2 q = vec2(dot(p, along) * 0.35, dot(p, across) * 0.7 + 0.8 * noise(p * 0.45, 492));
	float far = noise(q, 493) + 0.5 * noise(q * vec2(1.3, 4.5), 494);
	c += open * at(0.012 + (0.23 * near + 0.05) * mix(0.35, 1.0, day) * max(1.0 + 1.1 * far, 0.0));
	c += at(0.6) * near * near * 0.1 * light;
	return c;
}`;
