import { MOST_SPOTS } from "#/doc/gradients/gradientSchema";

/** Each color where it was put, running into those beside it. */
export const MESH = `
/** Where each is, its tone, and how far it reaches. */
uniform vec4 spots[${MOST_SPOTS}];
uniform float spotWays[${MOST_SPOTS}];
uniform int spotCount;

vec3 shape(vec2 p) {
	vec2 bend = p + 0.5 * folds * noise2(p * 0.9, 109);
	vec2 wave = noise2(bend * 0.7, 101) + 0.45 * detail * noise2(bend * 1.9, 105);
	float sharp = mix(8.0, 1.7, sqrt(softness));
	vec3 sum = vec3(0.0);
	float all = 0.0;
	for (int i = 0; i < spotCount; i++) {
		vec4 spot = spots[i];
		float f = spotWays[i] * 6.28318;
		vec2 m = spot.xy + 0.35 * sway * vec2(sin(turn + f) - sin(f), cos(turn + f * 3.0) - cos(f * 3.0));
		vec2 from = p - m;
		// Waves change how far a color goes each way, never where it is, or it would leave its handle.
		float far = dot(from, from) / (spot.w * spot.w) * exp(3.2 * folds * dot(wave, vec2(cos(f * 5.0), sin(f * 5.0))));
		float strength = pow(1.0 + 1.6 * far, -sharp);
		// Mixed as roots of light, which is close to how even it looks.
		sum += sqrt(at(spot.z)) * strength;
		all += strength;
	}
	vec3 c = sum / all;
	c *= c;
	float lift = noise(bend * vec2(0.6, 0.85) + 0.6 * wave, 111);
	c *= exp(0.9 * light * lift);
	return c * mix(vec3(1.0), 0.6 + 0.9 * rainbow(p.x * 0.4 + p.y * 0.3 + lift), film * 0.6);
}`;
