import { OVER_PARTS, SMALL_SEEN } from "./overParts";

/** How many places are looked at on the way back to where the light comes from. */
const LOOKS = 56;

/** The light a place gets from whatever is bright between it and where the rays come from. */
export const RAYS_SMALL = `${OVER_PARTS}
uniform vec4 rays;
uniform vec2 raysPlace;

void main() {
	vec2 q = (gl_FragCoord.xy - 0.5 * whole) / unit;
	vec2 back = raysPlace - q;
	float far = mix(0.35, 1.0, rays.y);
	vec3 sum = vec3(0.0);
	float all = 0.0;
	// What counts as bright goes by how bright the whole of it is.
	float middle = sqrt(lightness(seen(vec2(0.0), 20.0)));

	for (int i = 0; i < ${LOOKS}; i++) {
		float t = (float(i) + 0.5) / ${LOOKS}.0;
		float along = t * far;
		vec3 c = seen(q + back * along, levelOf(length(back) * far / ${LOOKS}.0 * 2.6 + 0.004));
		float share = pow(1.0 - t, 1.3);
		sum += c * smoothstep(middle, 0.45 + 0.6 * middle, sqrt(max(lightness(c), 0.0))) * share;
		all += share;
	}

	color = vec4(sum / all, 1.0);
}`;

/** Whatever is bright throws its light outward, away from one place, in shafts that slowly come and go. */
export const RAYS = `${OVER_PARTS}${SMALL_SEEN}
uniform vec4 rays;
uniform vec2 raysPlace;

/** How much light goes each way, round and round without a seam. */
float shaftsAt(float angle) {
	float sum = 0.5;
	sum += 0.22 * sin(angle * 7.0 + 1.3 + 0.8 * sin(turn));
	sum += 0.18 * sin(angle * 13.0 - 2.1 - 0.9 * sin(turn + 1.0));
	sum += 0.14 * sin(angle * 29.0 + 0.4 + 1.1 * sin(turn + 2.3));
	sum += 0.1 * sin(angle * 53.0 + 4.0 - 1.2 * sin(turn + 4.0));
	return clamp(sum, 0.0, 1.0);
}

void main() {
	vec2 q = (gl_FragCoord.xy - 0.5 * whole) / unit;
	vec3 c = seen(q, 0.0);
	vec3 light = smallAt(gl_FragCoord.xy / whole).rgb;
	vec2 off = q - raysPlace;
	float shaft = mix(0.6, shaftsAt(atan(off.y, off.x)), smoothstep(0.0, 0.5, length(off)));
	light *= 0.3 + 1.2 * shaft;
	// A pale picture has no room for more light, so there the shafts are what's left between deeper colors.
	float pale = smoothstep(0.5, 0.85, sqrt(lightness(seen(vec2(0.0), 20.0))));
	light *= 1.0 - 0.75 * pale;
	float isLight = smoothstep(0.45, 0.85, sqrt(max(lightness(c), 0.0)));
	c = mix(c, c * c, min(pale * isLight * rays.x * 1.5 * (1.0 - shaft), 1.0));
	// As it fades it goes down through the gradient's own colors, not to gray, and it's never its palest one.
	float much = sqrt(max(lightness(light), 0.0));
	vec3 own = toneAt(min(0.12 + 1.15 * much, 0.84)) * smoothstep(0.0, 0.25, much);
	light = mix(light * 1.6, own, 0.65) * rays.x * 1.7;
	// It rises toward the gradient's own pale color, not to white, and what was lighter before stays so.
	float most = max(lightness(toneAt(0.9)), 0.02);
	float share = max(lightness(light) / most, 0.0001);
	light *= 0.9 * (1.0 - exp(-share / 0.9)) / share;
	color = vec4(min(c + light * max(1.0 - lightness(c) / most, 0.0), max(c, 1.0)), 1.0);
}`;
