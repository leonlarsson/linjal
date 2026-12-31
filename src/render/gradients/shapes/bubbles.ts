/** Soap bubbles adrift, thin enough to color the light. */
export const BUBBLES = `
vec3 shape(vec2 p) {
	vec2 bent = p + folds * 0.3 * noise2(p * 0.5, 231);
	vec3 c = at(0.38 + 0.26 * bent.y + 0.24 * noise(bent * 0.55, 233));
	int count = 5 + int(detail * 13.0);
	float fine = 1.5 / (unit * size);
	int i = 0;
	// Goes from one that's here to the next: small and far ones first, so the large ones are in front.
	do {
		float f, near, blur;
		vec2 q;
		bool isHere;
		do {
			f = float(i);
			near = (f + 0.5) / float(count);
			float r = mix(0.09, 0.78, near * near) * (0.75 + 0.5 * chanceOf(i, 234, 18));
			vec2 m = (vec2(chanceOf(i, 235, 18), chanceOf(i, 236, 18)) * 2.0 - 1.0) * vec2(2.0, 1.35);
			m += 0.16 * sway * vec2(sin(turn + f * 2.1) - sin(f * 2.1), cos(turn + f * 1.3) - cos(f * 1.3));
			q = (p - m) / r;
			blur = fine / r + softness * 0.28 * abs(near - 0.6);
			// However it wobbles, it's no larger than this.
			isHere = length(q) * (1.0 - 0.075 * folds) < 1.0 + blur;
			i++;
		} while (!isHere && i < count);

		if (isHere) {
			q *= 1.0 + 0.07 * folds * noise(q * 0.9 + f * 3.0, 237);
			float d = length(q);
			float inside = smoothstep(1.0 + blur, 1.0 - blur, d);
			float rim = pow(clamp(d, 0.0, 1.0), 5.0);
			float high = sqrt(max(1.0 - d * d, 0.0));
			// The skin runs down, so it's thinner at the top, and swirls as it does.
			float thick = 0.9 - 0.55 * q.y + 0.55 * noise(q * 1.5 + f * 7.0, 238) + 0.8 * rim;
			vec3 skin = mix(at(0.35 + 0.6 * rim), at(0.85) * (0.4 + 1.3 * rainbow(thick)), 0.25 + 0.75 * film);
			vec3 q3 = c * (1.0 - 0.3 * rim) + skin * (0.07 + 0.75 * rim);
			// A window's light on its front, and again upside down on its back.
			float lamp = exp(-dot(q - vec2(-0.42, 0.52), q - vec2(-0.42, 0.52)) * mix(70.0, 14.0, softness));
			float behind = exp(-dot(q - vec2(0.4, -0.55), q - vec2(0.4, -0.55)) * mix(34.0, 9.0, softness));
			q3 += shine() * light * (1.1 * lamp + 0.32 * behind + 0.2 * rim * rim * smoothstep(-0.4, 0.9, q.y)) * (0.35 + 0.65 * high + 0.3);
			c = mix(c, q3, inside);
		}
	} while (i < count);
	return c;
}`;
