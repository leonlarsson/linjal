import { TAU } from "#/lib/math";

import type { TChanceAt } from "./known";

/** How far out of focus each of them is, the nearest first. */
const OUT_OF_FOCUS = [0, 0, 0, 0.052, 0.324, 0.5];

/** Which way they go, where the light is, and then where each of the six lies: all that's settled by the seed. */
export const feathersOf = (chance: TChanceAt) => {
	const way = TAU * chance(0, 480);
	const [x, y] = [Math.cos(way), Math.sin(way)];
	/** So far along the way they all go, and so far across it. */
	const placeOf = (along: number, across: number) => [
		along * x - across * y,
		along * y + across * x,
	];
	const lit = chance(4, 480) > 0.5 ? 1 : -1;
	// The light is behind the ends of the first, and all that's far from it is in shade.
	const [out, round] = [0.5 * Math.sqrt(chance(1, 480)), TAU * chance(2, 480)];
	const [beyondX, beyondY] = placeOf(0.4, 0.25 * lit);
	const [farX, farY] = [out * Math.cos(round) + beyondX, out * Math.sin(round) + beyondY];
	const nearer = 0.55 / Math.max(0.55, Math.hypot(farX, farY));
	const [sunX, sunY] = [farX * nearer, farY * nearer];
	const first = [sunX - beyondX, sunY - beyondY];

	return [
		...[x, y, -y * lit, x * lit],
		...[sunX, sunY, ...first],
		...Array.from({ length: 6 }, (_, i) => {
			const side = chance(i, 481) > 0.5 ? 1 : -1;
			const row = ((i * 2 + 0.5 + Math.floor(i / 3)) % 6) / 6 - 0.5;
			const [placeX, placeY] =
				i === 0
					? first
					: placeOf((chance(i, 483) - 0.35) * 1.5, (row + 0.14 * (chance(i, 482) - 0.5)) * 3.6);
			const angle = way + (chance(i, 484) - 0.5) * (i === 0 ? 0.3 : 1.2);
			const [alongX, alongY] = [Math.cos(angle), Math.sin(angle)];
			const r = 1.4 + 2 * chance(i, 485);

			// Each goes along part of a large circle.
			return [
				...[placeX - r * side * alongY, placeY + r * side * alongX, alongX, alongY],
				...[r * side, 0.6 + 0.5 * chance(i, 486), 0.45 * chance(i, 487), OUT_OF_FOCUS[i]],
			];
		}).flat(),
	];
};

/** Long soft fur in light wind, with light through its tips. */
export const PLUME = `
vec3 shape(vec2 p) {
	vec2 along = known[0].xy;
	vec2 toLight = known[0].zw;
	vec2 sun = known[1].xy;
	// Where more of them are seen, the light reaches as much farther.
	float near = exp(-dot(p - sun, p - sun) * 0.6 * min(size * size, 1.0));
	// One wind bends them all, and the first stays where the light is.
	float bend = 0.08 + 0.8 * folds;
	vec2 wind = noise2(p * 0.4, 490);
	vec2 held = noise2(known[1].zw * 0.4, 490);
	float glow = 0.55 + 0.6 * light;
	float thin = 1.0 / (unit * size);
	float fineness = 0.15 + 0.85 * detail;
	vec3 gloss = 0.7 * light * shine();
	vec3 c = vec3(0.0);
	float open = 1.0;
	float day = 1.0;
	int i = 0;

	// Goes from one whose hairs may be seen here to the next, the nearest first.
	// Without a graphics card all in a loop is worked out for every turn of it, so the hairs aren't in the inner one.
	do {
		float f, side, len, a, u, wide, up, k, body, blur, loose, root, shade;
		vec2 from;
		bool isSeen;
		do {
			vec4 lies = known[2 * i + 2];
			vec4 bent = known[2 * i + 3];
			float r = abs(bent.x);
			f = float(i);
			side = sign(bent.x);
			from = p - lies.xy + bend * (wind - (i == 0 ? held : vec2(0.0)));
			len = length(from);
			isSeen = abs(len - r + 0.22 * bent.z) < 1.225 * bent.y + 0.23 * bent.z;
			// How far along it a place is, and from 0 to 1 between its root and its end.
			a = r * atan(dot(from, lies.zw), side * (from.x * lies.w - from.y * lies.z));
			u = a / 4.4 + 0.7;
			wide = bent.y * (0.3 + 0.7 * smoothstep(0.0, 0.85, u));
			// Toward its end it curls in more.
			up = clamp(u, 0.0, 1.5);
			float most = up * up * up * up;
			k = (r - len - bent.z * most) / wide;
			body = min(1.0 - k * k - 1.1 * most * up, min(u * 4.0, 4.0 * len / r - 1.2));
			// Those farthest off are out of focus, and so is what's behind another, or their hairs would cross as a grid.
			blur = clamp(softness * 0.7 + bent.w + 1.3 * (1.0 - day), 0.0, 1.0);
			loose = mix(0.35, 1.15, smoothstep(0.1, 1.0, u));
			root = smoothstep(0.0, 0.35, u);
			shade = isSeen ? 1.0 - 0.7 * root * smoothstep(-0.5, 0.7, body) : 1.0;
			// How long a hair can be at most says whether any may be seen.
			float longest = 0.03 + 0.425 * fineness - blur * (0.1 + 0.425 * fineness);
			isSeen = isSeen && body * 1.2 + 0.12 + loose * longest > 0.0;
			day *= isSeen ? 1.0 : shade;
			i++;
		} while (!isSeen && i < 6);

		if (isSeen) {
			// The hairs wander a little as they go, so they gather and part, and the finest cross over the rest.
			float spread = k / (0.7 + 0.7 * up * up);
			float layer = f * 7.3;
			float astray = noise(vec2(a * 0.8 + layer, spread * 2.3), 485);
			float locks = 0.42 * noise(vec2(a * 0.4 + layer, (spread + 0.1 * astray) * 3.2), 486);
			// None is thinner than a pixel.
			float hairs = (1.0 - 0.6 * blur) * (1.0 - smoothstep(0.2, 0.5, 13.0 * thin / wide));
			float finest = fineness * (1.0 - blur) * (1.0 - smoothstep(0.2, 0.5, 74.0 * thin / wide));
			hairs *= hairs > 0.0 ? noise(vec2(a * 0.55 + layer, (spread + 0.07 * astray) * 13.0), 487) : 0.0;
			finest *= finest > 0.0 ? noise(vec2(a * 0.8 + layer, (spread - 0.05 * astray) * 74.0), 488) : 0.0;
			float high = 0.5 + locks + 0.2 * hairs + 0.32 * finest;
			float reach = high + 0.18 * finest;
			float cover = smoothstep(0.0, mix(0.35, 1.0, blur), body * 1.2 + 0.12 - (1.0 - reach) * loose);
			cover *= root * (1.0 - 0.5 * smoothstep(0.55, 1.1, u));
			from /= len;
			float rounded = smoothstep(-0.9, 0.9, (high - 0.5) * 0.9 - k * dot(from, toLight));
			float grown = smoothstep(0.1, 0.95, u);
			float faces = side * (from.x * toLight.y - from.y * toLight.x);
			float sheen = bump(faces * 0.5 + (u - 0.72) * 1.7 + (high - 0.5) * 0.7, mix(0.24, 0.42, blur));
			float by = near * (1.0 - 0.09 * f);
			float t = 0.02 + 0.5 * grown * mix(0.25, 1.0, rounded) * mix(0.4, 1.0, by);
			t += (f == 0.0 ? 0.85 : 0.72) * glow * sheen * rounded * mix(0.2, 1.0, by);
			t += 0.95 * glow * grown * (1.0 - smoothstep(0.0, 0.8, body)) * by * reach;
			t *= mix(0.6, 1.3, high) * mix(0.35, 1.0, day);
			// Where they thin out they keep their color, and only the thick of them gets near white.
			t = min(1.08 * (1.0 - exp(-1.35 * t)) * mix(0.8, 1.0, cover), mix(0.56, 1.1, cover));
			t *= 1.0 + 0.8 * finest + 0.28 * hairs;
			vec3 lit = at(t);
			lit += gloss * (1.0 - 0.8 * clamp(lit, 0.0, 1.0)) * sheen * high * smoothstep(0.65, 1.0, t);
			lit *= mix(vec3(1.0), 0.5 + 1.1 * rainbow(u * 1.3 + k * 0.35 + high * 0.4), film * 0.85 * smoothstep(0.1, 0.6, t));
			c += open * cover * lit;
			open *= 1.0 - cover;
			day *= shade;
		}
	} while (i < 6 && open >= 0.01);

	// Behind them all are others so far off that only their light and shade is left.
	if (open >= 0.01) {
		vec2 q = vec2(dot(p, along) * 0.35, (p.y * along.x - p.x * along.y) * 0.7 + 0.8 * wind.x);
		float far = noise(q, 493) + 0.5 * noise(q * vec2(1.3, 4.5), 494);
		c += open * at(0.012 + (0.23 * near + 0.05) * mix(0.35, 1.0, day) * max(1.0 + 1.1 * far, 0.0));
	}
	return c + at(0.6) * near * near * 0.1 * light;
}`;
