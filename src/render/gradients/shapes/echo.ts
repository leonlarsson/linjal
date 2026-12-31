/** One outline over and over, going in like a tunnel. */
export const ECHO = `
bool isFar() {
	return chance(19, 440) > 0.78;
}

/** Where the steps end, far inside: mostly in the picture, now and then past its edge. */
vec2 heart() {
	vec2 near = vec2(mix(-0.75, 0.75, chance(0, 440)), mix(-0.48, 0.48, chance(1, 440)));
	float angle = 6.2831853 * chance(0, 440);
	return isFar() ? mix(0.95, 1.2, chance(1, 440)) * vec2(cos(angle), sin(angle)) : near;
}

vec3 shape(vec2 p) {
	vec2 w = p - heart();
	// It bends less and less the farther out it is, so it stays as calm there.
	w += (0.1 + 0.62 * folds) * noise2(p * 0.4 / sqrt(1.0 + 0.1 * dot(w, w)), 444) * smoothstep(0.0, 1.3, length(w));
	// All of it is drawn out one way, more for one seed than for another.
	float lie = 3.1415927 * chance(20, 440);
	vec2 along = vec2(cos(lie), sin(lie));
	float drawn = 0.75 * sq(chance(21, 440));
	w += drawn * along * dot(w, along);
	float r = max(length(w), 0.0005);
	float angle = atan(w.y, w.x + 0.000001);

	// The outline: longer one way, a little pinched, and off to one side of the one before.
	float shrink = mix(0.42, 0.17, detail) * (isFar() ? 0.75 : 1.0);
	float calm = 0.5 + 0.6 * folds;
	vec3 high = calm * vec3(mix(0.2, 0.6, chance(2, 440)), mix(0.2, 0.42, chance(3, 440)), mix(0.04, 0.13, chance(4, 440)));
	high *= 1.0 + 0.3 * vec3(noise(vec2(0.5, 0.5), 441), noise(vec2(3.5, 0.5), 441), noise(vec2(6.5, 0.5), 441));
	vec3 phase = 6.2831853 * vec3(chance(5, 440), chance(6, 440), chance(7, 440));
	phase += vec3(0.4, 0.55, 0.6) * vec3(noise(vec2(0.5, 4.5), 441), noise(vec2(3.5, 4.5), 441), noise(vec2(6.5, 4.5), 441));
	// How far it turns from step to step: never so far that one would cross the next.
	float way = chance(8, 440) > 0.5 ? 1.0 : -1.0;
	vec3 turns = way * vec3(0.15, 1.0, 0.7) * mix(0.35, 1.45, chance(9, 440)) * shrink / dot(high, vec3(0.15, 2.0, 2.1));

	// How deep in it is: a guess that gets better each time.
	float u = -log(r) / shrink;
	float slope = shrink;
	float bent = 0.0;
	for (int i = 0; i < 5; i++) {
		vec3 a = vec3(1.0, 2.0, 3.0) * angle + turns * u + phase;
		bent = dot(high * vec3(1.0, 2.0, 3.0), sin(a));
		slope = shrink + dot(high * turns, sin(a));
		u -= (log(r) + shrink * u - dot(high, cos(a))) / slope;
	}
	vec2 out_ = w / r;
	vec2 n = out_ + bent * vec2(-out_.y, out_.x);
	n += drawn * along * dot(n, along);
	float steep = length(n);
	n /= steep;
	float inward = shrink * u;

	// Some steps are far wider than others.
	float beat = mix(0.45, 0.85, chance(10, 440));
	float v = u + 0.75 * sin(u * beat + 6.28 * chance(11, 440)) + 40.0;
	float dense = steep / (r * slope) * (1.0 + 0.75 * beat * cos(u * beat + 6.28 * chance(11, 440)));
	float fine = 1.5 / (unit * size) * dense;
	float f = fract(v);

	// The lamp is where there's more of the picture to light, and its light winds as it goes in.
	vec2 toLamp = turned(-normalize(heart() + vec2(0.0003, 0.0)), 3.6 * (chance(12, 440) - 0.5));
	float side = clamp(0.5 + 0.5 * dot(n, turned(toLamp, 1.5 * (chance(16, 440) - 0.5) * clamp(inward, -1.5, 3.0))), 0.0, 1.0);
	// It lights one part most, and leaves the rest calm.
	vec2 from = p - heart() - toLamp * mix(0.35, 1.25, chance(18, 440));
	float day = smoothstep(-0.3, 0.6, 0.8 * noise(p * 0.4 + 5.0, 448) + 1.05 * exp(-0.8 * dot(from, from)) - 0.36);

	// The last step has an opening in it, that light comes from or all of it goes into.
	bool isBright = chance(13, 440) > 0.45;
	float last = mix(2.0, 3.1, chance(14, 440));
	float deep = last - inward;
	float glow = exp(-max(deep, 0.0) * 1.35);

	// What's nearest is out of focus, and so is what lies in the shade.
	float near = smoothstep(0.6, 2.2, r);
	float blur = clamp(fine + softness * (0.07 + 0.4 * near + 0.3 * (1.0 - side)), 0.0, 0.92);
	float fall = pow(1.0 - f, mix(1.9, 1.05, softness));
	float lit = mix(fall, 1.0, smoothstep(1.0 - blur, 1.0, f));
	// Some steps catch more of the light than others.
	float caught = 0.76 + 0.24 * sin(u * mix(0.5, 1.1, chance(15, 440)) + 6.2831853 * chance(17, 440));
	float key = smoothstep(0.14, 0.92, side) * mix(0.3, 1.0, day) * caught;
	// A weaker light from the other side keeps the shade alive.
	float back = smoothstep(0.4, 1.0, 1.0 - side) * mix(0.05, 0.3, chance(15, 440)) * day;
	float top = 0.11 + mix(0.72, 1.06, light) * key + back;
	// Near the lamp light goes through it, so its shade is full of color there.
	float low = 0.012 + 0.05 * day + 0.3 * key * key;
	if (isBright) {
		top += 0.45 * light * glow * (1.35 - top);
		low += 0.3 * light * glow;
	} else {
		top *= 1.0 - glow;
		low *= 1.0 - glow;
	}
	float t = mix(low, top, lit);
	// Where an edge faces the lamp it shines.
	float gleam = pow(lit, 5.0) * pow(side, 7.0) * day * caught * (isBright ? 1.0 : 1.0 - sqrt(glow));
	vec3 c = at(t) + shine() * light * (0.65 * gleam + 0.2 * pow(lit, 6.0) * smoothstep(0.6, 1.0, top));
	c *= mix(vec3(1.0), 0.4 + 1.25 * rainbow(f * 0.9 + 0.45 * inward + 0.5 * side), film * 0.9 * smoothstep(0.03, 0.4, t));
	if (isBright) {
		// The last steps go out in the light, and it hangs in the air round them.
		float core = exp(-1.1 * exp(2.0 * min(deep, 3.0)));
		vec3 end = at(mix(0.6, 1.0, core)) + 0.45 * light * core * shine();
		c = mix(c, end, smoothstep(0.3, -0.8, deep));
		c += 0.34 * light * at(0.6) * exp(-2.4 * max(deep, 0.0));
	} else {
		c = mix(c, at(0.0), smoothstep(0.7, -0.5, deep));
	}
	return c;
}`;
