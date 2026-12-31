/** A great planet from near by, with bands of cloud that flow round it and thin air at its edge. */
export const GLOBE = `
vec3 shape(vec2 p) {
	float r = mix(1.4, 2.3, chance(1, 660));
	float from = 6.2831853 * chance(2, 660);
	vec2 toEdge = vec2(cos(from), sin(from));
	// Its edge is never far from the picture's middle, however large it's seen.
	vec2 m = toEdge * (r - mix(0.3, 0.75, chance(3, 660)) / max(size, 1.0));
	vec2 q = (p - m) / r;
	float d2 = dot(q, q);
	float len = sqrt(d2);
	float d = (len - 1.0) * r;
	float fine = 1.0 / (unit * size);
	float sunAt = from + 3.1415927 + 2.6 * (chance(4, 660) - 0.5);
	vec3 sun = normalize(vec3(cos(sunAt), sin(sunAt), mix(-0.15, 0.75, chance(5, 660))));
	vec2 u = q / (len + 0.001);
	float facing = smoothstep(-0.45, 0.95, dot(u, normalize(sun.xy)));
	float air = mix(0.012, 0.11, softness);
	float edge = smoothstep(fine + 0.12 * air, -fine - 0.12 * air, d);
	vec3 c = vec3(0.0);
	if (edge < 1.0) {
		float up = max(d, 0.0);
		float t = 0.012 + facing * (0.62 * exp(-up / air) + 0.3 * exp(-up / (air * 4.0 + 0.1)));
		t += 0.05 * smoothstep(0.0, 0.8, noise(p * 0.5, 668)) * smoothstep(0.0, 0.5, up);
		c = at(t) + shine() * light * 0.6 * facing * facing * exp(-up / (0.35 * air));
	}
	if (edge > 0.0) {
		vec3 n = vec3(q, sqrt(max(1.0 - d2, 0.0)));
		vec2 o = turned(n.xy, mix(-0.9, 0.9, chance(6, 660)));
		float lon = atan(o.x, n.z + 0.2) * r;
		float lat = o.y * r * 1.5 + 9.0 * chance(7, 660);
		// Winds that blow past each other curl the bands at their edges.
		vec2 wind = noise2(vec2(lon * 0.8, lat * 1.1), 661);
		vec2 w = vec2(lon, lat) + (0.15 + 0.75 * folds) * wind * vec2(0.8, 0.45);
		vec2 curl = noise2(w * vec2(1.7, 2.6) + 3.0, 663);
		w += (0.06 + 0.3 * folds) * curl * vec2(0.8, 0.42);
		float large = noise(vec2(w.x * 0.14, w.y * 1.15), 665);
		float middle = noise(vec2(w.x * 0.3 + 5.0, w.y * 2.9), 666);
		float small = noise(vec2(w.x * 0.7, w.y * 8.5), 667) + 0.6 * noise(vec2(w.x * 1.3, w.y * 19.0), 669);
		float bands = 0.5 + 0.62 * large + 0.3 * middle + detail * 0.2 * small;
		float lit = dot(n, sun);
		float day = smoothstep(-0.2, 0.75, lit + 0.06 * middle);
		float t = 0.015 + clamp(bands, 0.06, 1.0) * day * 0.92;
		float rim = pow(1.0 - n.z, mix(9.0, 2.6, softness));
		t = mix(t, 0.35 + 0.6 * facing, rim * facing * 0.8);
		vec3 ball = at(t) + shine() * light * facing * facing * (0.7 * rim * rim + 0.1 * day * smoothstep(0.6, 1.0, bands));
		ball *= mix(vec3(1.0), 0.5 + 1.1 * rainbow(0.9 * bands + 0.4 * lit), film * 0.8 * day);
		c = mix(c, ball, edge);
	}
	return c;
}`;
