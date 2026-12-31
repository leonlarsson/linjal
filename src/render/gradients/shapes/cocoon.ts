/** Large round bodies that lie over and inside each other, each lit from within. */
export const COCOON = `
/** How far something has swayed by now, by when it does: nothing where the loop begins. */
float swayed(float when) {
	float beat = 6.2831853 * when;
	return sway * (sin(turn + beat) - sin(beat));
}

vec3 shape(vec2 p) {
	float side = chance(0, 640) > 0.5 ? 1.0 : -1.0;
	// They all bend a little together, as if they lay in the same slow water.
	vec2 w = p + folds * vec2(0.5, 0.42) * noise2(p * 0.42 + 0.12 * swayed(chance(1, 640)), 641);
	w += 0.035 * noise2(p * 1.15 + 4.0, 643);
	float far = noise(p * 0.5 + 9.0, 645);
	// The light comes from one side, and each body is turned a little out of it.
	float lamp = 6.2831853 * chance(2, 640);
	float deep = 0.5 + 0.5 * dot(p, vec2(cos(lamp), sin(lamp))) / 1.6;
	float t = 0.02 + 0.16 * smoothstep(0.1, 1.1, deep + 0.5 * far);
	float hot = 0.0;
	float tint = 0.0;
	// From the farthest and largest to the nearest, each somewhat inside or over the one before.
	vec2 m = vec2(cos(lamp), sin(lamp)) * -0.35;
	float walk = lamp + 1.2 * side;
	for (int i = 0; i < 5; i++) {
		float k = float(i);
		float a = chanceOf(i, 646, 5);
		float b = chanceOf(i, 647, 5);
		float c = chanceOf(i, 648, 5);
		float r = mix(1.8, 0.78, k / 4.0) * mix(0.85, 1.2, a);
		vec2 o = w - m - 0.09 * vec2(swayed(b), swayed(c + 0.3));
		vec2 q = turned(o, 3.1415927 * c + 0.12 * swayed(a));
		vec2 radii = r * vec2(1.0, mix(0.55, 0.95, b));
		float k0 = length(q / radii);
		vec2 slope = q / (radii * radii);
		float k1 = length(slope) + 1e-4;
		float d = k0 * (k0 - 1.0) / k1;
		vec2 outward = turned(slope / sqrt(k1 * k1 + 0.12 / (r * r)), -(3.1415927 * c + 0.12 * swayed(a)));
		float faces = lamp + 2.2 * (a - 0.5);
		float lit = 0.5 + 0.5 * dot(outward, vec2(cos(faces), sin(faces)));
		lit = lit * lit * (3.0 - 2.0 * lit);
		// Its edge is sharp where the light meets it, and goes off into nothing on the other side.
		float wide = mix(0.004, 0.03, softness) + mix(0.12, 0.75, softness) * r * sq(1.0 - lit) + 0.05 * softness * max(far, 0.0);
		// The last ones come one by one, by how many are asked for.
		float here = smoothstep(k - 0.65, k - 0.35, 2.0 + 2.2 * detail);
		float inside = here * smoothstep(wide, -wide, d);
		float depth = 0.85 * r * max(1.0 - sqrt(k0 * k0 + 0.03), 0.0);
		// Light gathers inside the edge and thins out toward the middle.
		float glow = exp(-depth * mix(5.0, 1.7, softness) / r) * lit;
		float thin = exp(-depth * mix(42.0, 14.0, softness)) * lit * lit;
		float own = 0.03 + 0.26 * a * a + (0.76 - 0.2 * a * a) * mix(0.7, 1.06, light) * glow;
		// What spills out over the ones behind it.
		float spill = here * exp(-max(d, 0.0) * mix(9.0, 3.5, softness)) * lit;
		t *= 1.0 - 0.4 * here * exp(-max(d, 0.0) * 3.2) * (1.0 - lit) * (1.0 - inside);
		t += 0.16 * light * spill * (1.0 - inside);
		t = mix(t, own + 0.22 * t, inside);
		hot = mix(hot, thin * (0.6 + 0.4 * b), inside);
		tint = mix(tint, depth, inside);
		walk += side * mix(0.5, 1.9, a);
		m = 0.9 * m + 0.42 * r * vec2(cos(walk), sin(walk));
	}
	t += 0.2 * light * hot;
	vec3 c = at(t) + shine() * light * 0.3 * hot * hot * smoothstep(0.55, 1.0, t);
	return c * mix(vec3(1.0), 0.5 + 1.1 * rainbow(tint * 1.1 + 0.3 * far), film * 0.8 * smoothstep(0.08, 0.6, t));
}`;
