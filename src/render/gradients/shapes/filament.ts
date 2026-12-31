/** Fine glowing threads side by side in broad ribbons, which turn over and cross. */
export const FILAMENT = `
vec3 shape(vec2 p) {
	const float APART = 0.66;
	float fine = 1.0 / (unit * size);
	// All of them sway together, and each a little on its own.
	float bend = 0.25 + 0.9 * folds;
	vec3 together = noiseSlope(p * vec2(0.36, 0.2) + 3.0, 600) * bend * 0.7;
	// The first goes through the picture near its middle, however large it's seen.
	float held = 0.7 * bend * noise(vec2(3.0), 600) + 0.55 * bend * noise(vec2(0.0, 0.4), 602);
	float y = p.y - together.x + held + (0.5 * chance(0, 601) - 0.25) / max(size, 1.0);
	float steep = 1.0 - 0.2 * together.z;
	float first = floor(y / APART - 1.0);
	float count = floor(mix(9.0, 44.0, detail));
	// Wider ones or more of them are each weaker, so all together are about as light.
	float each = 0.75 * mix(1.35, 0.5, softness) * mix(1.25, 0.8, detail);
	float glow = 0.0;
	float tone = 0.0;
	float hot = 0.0;
	float haze = 0.0;
	for (float k = 0.0; k < 4.0; k++) {
		float lane = first + k;
		int id = int(lane) + 100;
		float f = lane * 7.7;
		vec3 way = noiseSlope(vec2(p.x * 0.44 + f, f * 1.7 + 0.4), 602);
		vec3 wide = noiseSlope(vec2(p.x * 0.4 + f * 1.3, f * 0.9 + 0.7), 603);
		float r = 0.42 + 0.3 * wide.x;
		float v = (y - lane * APART - 0.55 * bend * way.x) / r;
		float past = abs(v) - 1.0;
		if (past > 1.4) {
			continue;
		}
		float turns = (0.5 + 1.3 * folds) * mix(0.6, 1.2, chance(id, 604)) * (chance(id, 605) > 0.5 ? 1.0 : -1.0);
		float phase = 6.2831853 * chance(id, 606) + turns * p.x + 3.0 * wide.x + 1.2 * way.x;
		// How fast the middle, the width and the turn go as x does.
		vec3 fast = vec3(0.36 * together.y + 0.55 * bend * 0.44 * way.y, 0.3 * 0.4 * wide.y, turns + 1.2 * wide.y + 0.53 * way.y);
		float broad = mix(0.75, 1.4, chance(id, 607));
		// Some are farther off than others, and out of focus.
		float off = lane == 0.0 ? 0.0 : smoothstep(0.35, 1.0, chance(id, 608));
		float blur = mix(0.0016, 0.015, softness) * (1.0 + 2.5 * off * softness) + 0.7 * fine;
		float strength = mix(1.0, 0.5, off) * (0.7 + 0.7 * noise(vec2(p.x * 0.5 + f * 2.1, f + 0.2), 609));
		haze += strength * exp(-2.2 * v * v);
		float hue = 0.35 * (chance(id, 610) - 0.5);
		// Light gathers where a ribbon turns over, and spills past its edge.
		float edge = (v > 0.0 ? 1.5707963 : -1.5707963) - phase;
		edge -= 6.2831853 * floor(edge / 6.2831853 + 0.5);
		float spill = strength * smoothstep(1.05, 0.7, abs(edge / broad)) * exp(-abs(past) * r / mix(0.03, 0.1, softness));
		glow += 0.22 * spill;
		hot += 0.25 * spill * spill;
		if (past >= 0.0) {
			continue;
		}
		// Its edge is as soft as a pixel, so it has no steps while it plays.
		strength *= smoothstep(0.0, 1.6 * fine, -past * r);
		float cosine = sqrt(1.0 - v * v);
		float base = asin(v);
		for (int side = 0; side < 2; side++) {
			float from = (side == 0 ? base : 3.1415927 - base) - phase;
			from -= 6.2831853 * floor(from / 6.2831853 + 0.5);
			float s = from / broad;
			if (abs(s) > 1.0) {
				continue;
			}
			float slope = fast.x + fast.y * v + (side == 0 ? 1.0 : -1.0) * r * cosine * fast.z;
			float u = (s * 0.5 + 0.5) * count;
			float index = floor(u + 0.5);
			float gap = r * max(cosine, 0.03) * 2.0 * broad / count / sqrt(sq(steep) + slope * slope);
			float line = exp(-sq((u - index) * gap / blur));
			// Closer together than they're wide, only their light together is seen.
			float many = min(1.7725 * blur / gap, 2.2);
			line = mix(line, many, smoothstep(0.35, 0.8, blur / gap));
			float own = chance(int(index) + id * 50, 611);
			own = (0.25 + 1.1 * own * own) * (0.8 + 0.35 * sin(p.x * 2.1 + 40.0 * own));
			float a = smoothstep(1.0, 0.7, abs(s)) * strength;
			a *= each * line * own + 0.075 * min(0.4 / max(cosine, 0.12), 1.6);
			glow += a;
			tone += a * (hue + 0.2 * s);
			hot += 0.5 * a * many;
		}
	}
	tone /= glow + 0.05;
	float t = 1.0 - exp(-1.25 * glow - 0.13 * haze);
	t = clamp(t * (1.0 + tone), 0.0, 1.0);
	vec3 c = at(0.01 + t) + shine() * light * 0.8 * min(hot * hot, 1.0);
	return c * mix(vec3(1.0), 0.5 + 1.1 * rainbow(t * 0.7 + tone * 2.0 + p.x * 0.12), film * 0.8 * smoothstep(0.05, 0.4, t));
}`;
