/** Streams of light that part round openings and meet again, with others behind them. */
export const DELTA = `
/**
 * Where a stream goes round an opening: how far across it a place is, how squeezed it is there,
 * how far from an edge, and how much of the light it catches. Those of one layer never run into each other.
 */
vec4 parted(vec4 s, float x, int k) {
	float sways = sin(turn + 6.28318 * chanceOf(k, 625, 9));
	float middle = (chanceOf(k, 620, 9) - 0.5) * 2.8 + 0.14 * sway * sways;
	float across = 0.84 * float(k % 3 - 1) + 0.3 * (chanceOf(k, 621, 9) - 0.5) + 0.05 * sway * cos(turn + 6.28318 * chanceOf(k, 626, 9));
	float wide = (0.17 + 0.26 * chanceOf(k, 622, 9)) * (0.6 + 0.55 * folds) * (1.0 + 0.1 * sway * sways);
	// Blunter where they part and long where they meet.
	float reach = x < middle ? 1.0 + 0.7 * chanceOf(k, 623, 9) : 1.5 + 1.5 * chanceOf(k, 624, 9);
	float near = 1.06 * max(exp(-sq((x - middle) / reach)) - 0.057, 0.0);
	float open = wide * wide * near * near * near;
	float d = s.x - across;
	float past = d * d - open;
	float r = max(past, 0.0);
	float squeezed = sqrt((d * d + 0.006) / (r + 0.006));
	float side = d > 0.0 ? 1.0 : 0.12;
	return vec4(across + sign(d) * sqrt(r), s.y * squeezed, min(s.z, past), s.w + side * (1.0 - 1.0 / squeezed));
}

/** How far the bends of the bed carry a place across. */
float carried(vec2 p) {
	return (0.15 + 0.6 * folds) * noise(p * vec2(0.42, 0.3), 627);
}

/** The middle of the nearest opening: one that zooms goes on into that. */
vec2 heart() {
	vec2 h = vec2((chance(1, 620) - 0.5) * 2.8, 0.3 * (chance(1, 621) - 0.5));
	float across = h.y;
	h.y = across - carried(h);
	h.y = across - carried(h);
	h.y = across - carried(h);
	return h;
}

vec3 shape(vec2 p) {
	p.y += carried(p);
	float thin = 1.0 / (unit * size);
	float edge = mix(0.004, 0.045, softness);
	vec3 c = vec3(0.0);
	float open = 1.0;
	float day = 1.0;
	for (int i = 0; i < 3 && open >= 0.01; i++) {
		float f = float(i);
		float tilt = f == 0.0 ? 0.0 : (f == 1.0 ? 0.5 : -0.42);
		vec2 q = vec2(p.x + tilt * p.y, p.y - tilt * p.x);
		vec4 s = parted(parted(parted(vec4(q.y, 1.0, 1.0, 0.0), q.x, 3 * i), q.x, 3 * i + 1), q.x, 3 * i + 2);
		float cover = i == 2 ? 1.0 : smoothstep(0.0, 1.0, 1.0 + s.z / edge);
		float own = f * 5.3;
		float squeezed = 1.0 - 1.0 / s.y;
		float broad = noise(vec2(q.x * 0.36 + own, s.x * 1.0), 630);
		float middle = noise(vec2(q.x * 0.42 + own, s.x * 3.6 + broad), 631);
		float melts = smoothstep(-0.35, 0.45, noise(q * vec2(0.6, 0.8) + own, 632));
		float blur = clamp(softness * 0.6 + 0.3 * f + 0.6 * melts, 0.0, 1.0);
		// Right at an edge they'd be thinner than any pixel.
		float fineness = detail * (1.0 - blur) * (0.35 + squeezed) * smoothstep(0.0, 0.4 * edge, s.z);
		float hairs = fineness * (1.0 - smoothstep(0.15, 0.45, 17.0 * thin * s.y));
		float finest = fineness * (1.0 - smoothstep(0.15, 0.45, 52.0 * thin * s.y));
		hairs *= hairs > 0.0 ? noise(vec2(q.x * 0.5 + own, s.x * 17.0 + middle), 633) : 0.0;
		finest *= finest > 0.0 ? noise(vec2(q.x * 0.6 + own, s.x * 52.0 + 2.0 * middle), 634) : 0.0;
		float lit = smoothstep(-0.5, 0.5, broad);
		float t = 0.03 + 0.42 * lit * (0.75 + 0.9 * middle);
		// Where streams crowd round an opening their light adds up, and a long glint lies along the fullest of them.
		t += light * (min(s.w, 1.0) * (0.25 + 0.95 * lit) + 0.75 * lit * lit * bump(middle - 0.38, 0.24));
		t *= 1.0 + 1.3 * hairs + 1.1 * finest;
		t *= day * (1.0 - 0.18 * f);
		t = 1.1 * (1.0 - exp(-1.5 * max(t, 0.0)));
		vec3 one = at(t) + shine() * light * 0.3 * smoothstep(0.7, 1.05, t) * min(s.w, 1.0);
		one *= mix(vec3(1.0), 0.5 + 1.1 * rainbow(s.x * 0.9 + squeezed * 0.7), film * 0.8 * smoothstep(0.08, 0.6, t));
		c += open * cover * one;
		open *= 1.0 - cover;
		// What's seen through an opening is in the shade of its edge.
		day *= mix(0.3, 1.0, smoothstep(0.0, 0.09, -s.z));
	}
	return c;
}`;
