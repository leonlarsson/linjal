import { MOST_COLORS } from "#/doc/gradients/gradientSchema";

/** Each color a light of its own, running into the others. */
export const BLOOM = `
uniform float stops[${MOST_COLORS}];
uniform int stopCount;

vec3 shape(vec2 p) {
	vec2 w = p + folds * 0.75 * noise2(p * 0.55, 83);
	w += folds * 0.22 * detail * noise2(w * 1.5, 85);
	vec3 sum = vec3(0.0);
	float all = 0.0;
	for (int i = 0; i < stopCount * 2; i++) {
		int which = i % stopCount;
		// Laid out by turns, so no two of a color are ever side by side.
		float f = (float(i) + chance(0, 80)) / float(stopCount * 2);
		float angle = f * 6.28318 * 2.0 + chance(i, 81);
		vec2 m = vec2(cos(angle) * 1.45, sin(angle) * 0.95) * (0.35 + 0.75 * chance(i, 82));
		m += 0.3 * sway * vec2(sin(turn + f * 20.0) - sin(f * 20.0), cos(turn + f * 30.0) - cos(f * 30.0));
		vec2 from = w - m;
		float strength = (0.6 + 0.8 * chance(i, 86)) / pow(0.06 + dot(from, from), mix(3.4, 1.35, softness));
		sum += at(stops[which]) * strength;
		all += strength;
	}
	vec3 c = sum / all;
	float lift = noise(w * vec2(0.7, 0.9), 88);
	c *= 1.0 + 0.5 * light * lift;
	return c * mix(vec3(1.0), 0.6 + 0.9 * rainbow(w.x * 0.4 + w.y * 0.3 + lift), film * 0.6);
}`;
