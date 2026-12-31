/** Silk wound round one place, which sinks away in its middle. */
export const WHIRL = `
vec2 heart() {
	return vec2(1.1, 0.7) * vec2(chance(1, 620) - 0.5, chance(2, 620) - 0.5);
}

vec3 shape(vec2 p) {
	vec2 q = p - heart();
	// The farther out, the wider everything is.
	float far = 1.0 + 0.3 * length(q);
	q += (0.1 + 0.35 * folds) * far * noise2(q * 0.55 / far, 621) * smoothstep(0.0, 1.2, length(q));
	float r2 = dot(q, q) + 0.0004;
	float r = sqrt(r2);
	float lr = 0.5 * log(r2 + 0.01);
	float side = chance(3, 620) > 0.5 ? 1.0 : -1.0;
	float twist = side * mix(0.7, 2.6, folds) * mix(0.75, 1.3, chance(4, 620));
	vec2 u = q / r;
	vec2 dir = turned(u, twist * lr);
	vec2 past = vec2(-dir.y, dir.x);
	vec3 a = noiseSlope(dir * 0.95 + vec2(lr * 0.45, chance(5, 620) * 9.0), 623);
	vec3 b = noiseSlope(dir * 2.1 + vec2(lr * 0.8 + 3.0, 5.0) + 0.35 * a.x, 624);
	vec3 c = noiseSlope(dir * 5.2 + vec2(lr * 1.1 + 8.0, 2.0) + 0.5 * b.x, 625);
	float h = a.x + 0.42 * b.x + 0.16 * detail * c.x;
	float around = dot(a.yz, past) * 0.95 + 0.42 * 2.1 * dot(b.yz, past) + 0.16 * detail * 5.2 * dot(c.yz, past);
	float outward = twist * around + a.y * 0.45 + 0.42 * 0.8 * b.y;
	vec2 g = (around * vec2(-u.y, u.x) + outward * u) * mix(1.05, 0.5, softness);
	// The middle sinks away like a funnel.
	float room = 0.05 + 0.1 * chance(6, 620);
	float fall = r2 / (r2 + room);
	g += u * 0.9 * (1.0 - fall);
	vec2 toLight = turned(vec2(0.0, 1.0), 1.2 * (chance(7, 620) - 0.5));
	float s = dot(g, toLight);
	float lit = 0.5 + 0.5 * s / sqrt(0.4 + s * s);
	float deep = smoothstep(-0.8, 0.6, h) * mix(0.12, 1.0, fall);
	float day = mix(0.25, 1.0, smoothstep(-0.55, 0.35, noise(p * 0.5 + 3.0, 628)));
	float t = 0.02 + 0.2 * deep + 0.58 * smoothstep(0.1, 1.0, lit) * mix(0.3, 1.0, deep) * mix(0.4, 1.0, day);
	float wide = mix(0.12, 0.5, softness);
	float glint = bump(s - 1.05, wide);
	float sheen = bump(s - 0.75, wide * 2.2);
	float strength = light * day * mix(0.1, 1.0, deep);
	t += strength * (0.3 * sheen + 0.26 * glint);
	vec3 silk = at(t) + shine() * strength * 0.24 * glint * glint * smoothstep(0.55, 0.95, t);
	return silk * mix(vec3(1.0), 0.5 + 1.1 * rainbow(s * 0.45 + h * 0.6), film * 0.8 * smoothstep(0.08, 0.6, t));
}`;
