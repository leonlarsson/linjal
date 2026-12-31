/** Light thrown through the curved edges of thick glass, brightest where its rays meet. */
export const LENS = `
/** How far something has swayed by now, by when it does: nothing where the loop begins. */
float swayed(float when) {
	float beat = 6.2831853 * when;
	return sway * (sin(turn + beat) - sin(beat));
}

/** How much light one edge throws to a place, for three colors that it bends by more and more. */
vec3 thrown(vec2 p, int edge, int rays, float wide) {
	// The second comes from about the same side as the first, so the two flow together rather than cross.
	float side = chanceOf(edge, 700, 2);
	float lean = 6.2831853 * chance(0, 700);
	lean += edge == 0 ? 0.0 : (side > 0.5 ? 1.0 : -1.0) * mix(0.35, 0.9, fract(side * 2.0));
	vec2 middle = vec2(cos(lean), sin(lean)) * mix(1.7, 2.5, chanceOf(edge, 701, 2));
	vec2 toward = -normalize(middle);
	vec2 along = vec2(-toward.y, toward.x);
	// Its rays would meet in one point, but its face goes in and out a little.
	float meet = 1.0 / mix(1.5, 3.4, chanceOf(edge, 702, 2));
	float wave = folds * mix(0.16, 0.42, chanceOf(edge, 703, 2));
	float often = mix(1.3, 2.6, chanceOf(edge, 706, 2));
	float moved = 0.5 * swayed(chanceOf(edge, 707, 2));
	float first = 6.2831853 * chanceOf(edge, 704, 2) + moved;
	float second = 6.2831853 * chanceOf(edge, 705, 2) - moved;
	vec3 split = vec3(-1.0, 0.0, 1.0) * mix(0.0, 0.12, detail);
	vec3 sum = vec3(0.0);
	vec3 offBefore = vec3(0.0);
	vec3 litBefore = vec3(0.0);
	for (int i = 0; i <= rays; i++) {
		float s = 2.0 * float(i) / float(rays) - 1.0;
		float x = 1.5 * s;
		float bends = wave * (sin(often * x + first) + 0.45 * sin(2.3 * often * x + second)) - x * meet;
		vec2 ray = normalize(toward + along * bends);
		vec2 m = p - middle - along * x + toward * 0.35 * x * x;
		// How far the place is off this ray, in each of the three.
		vec3 off = (m.x * ray.y - m.y * ray.x + split * dot(m, ray) * (0.5 + bends)) / wide;
		vec3 near = inversesqrt(1.0 + off * off);
		vec3 lit = off * near;
		if (i > 0) {
			// All the light between two rays, worked out rather than added up, so there are no lines in it.
			vec3 gap = off - offBefore;
			vec3 isNone = step(abs(gap), vec3(0.002));
			sum += (1.0 - s * s) * mix((lit - litBefore) / mix(gap, vec3(1.0), isNone), near * near * near, isNone);
		}
		offBefore = off;
		litBefore = lit;
	}
	return sum / (float(rays) * wide);
}

vec3 shape(vec2 p) {
	vec2 w = p + folds * 0.6 * noise2(p * 0.42, 710);
	// Part of it falls farther off, and is out of focus there.
	float far = smoothstep(-0.4, 0.5, noise(p * 0.45, 712));
	float wide = mix(0.012, 0.2, softness * mix(0.3, 1.0, far));
	vec3 lit = 0.72 * thrown(w, 0, 26, wide) + 0.4 * thrown(w, 1, 12, wide * 1.8 + 0.06);
	// The dark beside the light stays dark.
	vec3 t = 0.02 + 0.95 * (1.0 - exp(-lit * mix(vec3(0.42), vec3(0.72), smoothstep(0.2, 1.6, lit))));
	vec3 c = mix(at(dot(t, vec3(0.25, 0.5, 0.25))), vec3(at(t.r).r, at(t.g).g, at(t.b).b), 0.65);
	c += shine() * light * 0.55 * smoothstep(1.5, 5.0, dot(lit, vec3(0.3333)));
	return c * mix(vec3(1.0), 0.5 + 1.1 * rainbow(lit.g * 0.35 + p.x * 0.2), film * 0.8 * smoothstep(0.08, 0.6, t.g));
}`;
