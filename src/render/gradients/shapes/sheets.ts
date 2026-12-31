/** Large curved sheets one over the other, each with a lit edge and a soft shadow. */
export const SHEETS = `
/** Four numbers from 0 to 1 for one of several, by the seed. */
vec4 chances(int i, int layer) {
	return fract(chance(i, layer) * vec4(1.0, 59.0, 977.0, 7919.0));
}

/** How high and how steep each edge is at a place: near one another at one, and wide apart beside it. */
vec2[6] edgesAt(float x, float count) {
	// Here, and a little way on.
	vec2 xs = vec2(x, x + 0.05);
	vec2 far = sqrt(xs * xs + mix(0.3, 0.12, folds));
	vec2 right = 0.5 * (xs + far);
	vec2 left = right - xs;
	vec4 own = chances(0, 301);
	float bow = (own.x > 0.5 ? 1.0 : -1.0) * mix(0.9, 2.1, own.y);
	vec2 bent = vec2(noise(vec2(xs.x * 0.3 + 3.0, 0.5), 301), noise(vec2(xs.y * 0.3 + 3.0, 0.5), 301));
	vec2 along = folds * (bow * (sqrt(1.0 + 0.6 * xs * xs) - 1.0) + 0.75 * bent);
	vec2[6] e;
	vec2 y = vec2(0.0);
	vec2 middle = vec2(0.0);
	for (int i = 0; i < 6; i++) {
		float f = float(i);
		if (i > 0 && f < count) {
			// The last of them comes in from outside as there get to be more.
			float here = min(count - f, 1.0);
			vec4 lots = chances(i, 302);
			vec2 wide = mix(0.035, 0.12, lots.x) + right * mix(0.03, 0.75, sq(lots.y)) + left * mix(0.03, 0.75, sq(lots.z));
			wide *= 1.0 + 0.6 * noise(vec2(x * 0.36 + f * 3.7, f * 1.3), 305);
			y += wide + 2.6 * sq(1.0 - here);
			middle += wide * here;
		}
		e[i] = y;
	}
	along -= middle * mix(0.3, 0.7, own.z);
	for (int i = 0; i < 6; i++) {
		vec2 high = e[i] + along;
		e[i] = vec2(high.x, (high.y - high.x) * 20.0);
	}
	return e;
}

vec3 shape(vec2 p) {
	float count = 3.0 + 3.0 * detail;
	float fine = 1.5 / (unit * size);
	vec2 sun = normalize(vec2(-0.5, 0.8));
	vec4 lots = chances(0, 300);
	vec2 up = turned(sun, (lots.x - 0.5) * 2.0);
	vec2 across = vec2(up.y, -up.x);
	vec2 pinch = vec2(mix(-0.7, 0.7, lots.y), mix(-0.4, 0.4, lots.z));
	vec2 q = vec2(dot(p - pinch, across), dot(p - pinch, up));
	vec2[6] e = edgesAt(q.x, count);
	// In some, the lowest comes from the other side, and there's a cleft between it and the rest.
	bool isCleft = lots.w > 0.5;
	// It's sharp where the edges meet, and out of focus far from there.
	float blurred = fine + 0.09 * softness * smoothstep(0.35, 1.9, length(q));
	// The light falls mostly on one part of it.
	vec2 lamp = p - 0.6 * pinch - vec2(-0.35, 0.3);
	float day = mix(0.62, 1.12, exp(-0.32 * dot(lamp, lamp)));

	// Colors that never get dark have shadows of their own darkest one.
	vec3 low = at(0.0);
	float most = max(low.r, max(low.g, low.b));
	vec3 dim = mix(vec3(1.0), 0.72 * mix(vec3(1.0), low / max(most, 0.001), 0.6), smoothstep(0.05, 0.4, most));

	// Tones are blended, not colors, so a blurred edge never goes through grey.
	float tone = 0.0;
	vec3 tint = vec3(0.0);
	float white = 0.0;
	float open = 1.0;
	float shade = 1.0;
	// From the top one down, so each is in the shadow of all that lie over it.
	for (int i = 5; i >= -1; i--) {
		float f = float(i);
		if (f >= count) {
			continue;
		}
		float d = 9.0;
		vec2 inward = up;
		if (i >= 0) {
			float steep = sqrt(1.0 + e[i].y * e[i].y) * (i == 0 && isCleft ? -1.0 : 1.0);
			d = (q.y - e[i].x) / steep;
			inward = (up - across * e[i].y) / steep;
		}
		// Too far from its edge to be in its shadow.
		if (d < -1.0) {
			continue;
		}
		float toSun = dot(inward, sun);
		// How far off the one below its edge has come.
		float lift = 0.05 + 0.95 * smoothstep(-0.6, 0.6, noise(vec2(q.x * 0.4 + f * 2.3, f * 1.7), 306));
		float covers = i < 0 ? 1.0 : smoothstep(-blurred, blurred, d);
		if (covers > 0.0) {
			float in_ = max(d, 0.0);
			float s = (0.3 + 1.1 * lift) * exp(-in_ / mix(0.14, 0.55, lift));
			float lit = (0.8 + s * toSun) / sqrt(1.0 + s * s);
			// Its own colors go from one side of it to the other, some way across and some way along.
			vec2 own = 6.2832 * chances(i + 1, 308).xy;
			float sweep = 0.5 + 0.5 * sin(dot(p, vec2(cos(own.x), sin(own.x))) * 1.1 + own.y + noise(p * 0.5 + f, 307));
			float t = mix(0.1, 0.84, sweep) * mix(0.35, 1.0, lit) * mix(0.2, 1.0, shade) * day;
			float sheen = light * bump(s * toSun - 0.75, mix(0.12, 0.4, softness)) * shade;
			float glow = light * (0.4 + 0.6 * smoothstep(-0.2, 0.9, toSun)) * mix(0.4, 1.0, shade) * day;
			float thick = 0.0045 + fine;
			float thin = i < 0 ? 0.0 : exp(-in_ / 0.07);
			float rim = i < 0 ? 0.0 : exp(-in_ / (thick + blurred * 0.7)) * thick / (thick + 0.4 * (blurred - fine));
			// Light gets into its edge, and glows a little way inside.
			t += 0.25 * sheen * day + glow * (0.2 * thin + 0.5 * rim);
			// What's very bright comes near the lightest color, and never lies flat in it.
			t = min(t, 0.65) + 0.35 * (1.0 - exp(-max(t - 0.65, 0.0) / 0.35));
			vec3 hues = 0.4 + 1.2 * rainbow(0.7 * exp(-in_ * 2.5) + s * toSun * 0.5 + 0.3 * f + 0.15 * q.x);
			hues = mix(vec3(1.0), hues, film * clamp(0.3 + sheen + glow * thin, 0.0, 0.9));
			float share = open * covers;
			tone += share * t;
			tint += share * hues * mix(dim, vec3(1.0), shade);
			white += share * glow * 0.6 * rim * rim * smoothstep(0.25, 0.9, t);
			open *= 1.0 - covers;
		}
		if (open < 0.003) {
			break;
		}
		float blur = mix(0.06, 0.4, lift) * mix(0.5, 1.3, softness);
		shade *= mix(mix(0.5, 0.15, light), 1.0, smoothstep(-blur, blur, -d - lift * 0.225 * (toSun + sqrt(toSun * toSun + 0.03))));
		// Right beside its edge hardly any light gets in.
		shade *= 1.0 - 0.45 * exp(min(d, 0.0) / (0.025 + 0.07 * lift));
	}
	return (at(tone) + shine() * white) * tint;
}`;
