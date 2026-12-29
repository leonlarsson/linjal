import { CUT_GLASSES, type TCutGlass } from "#/doc/finishes/glass/glassCuts";

/** `doc/finishes/glass/glassCuts.ts` as the graphics card reads it, line for line: change both together. */
export const GLASS_CUTS = `
uniform int cutSeed;
uniform float phase;
uniform float variety;
uniform float edgeWidth;
uniform float rowShift;
uniform float pointedness;
uniform float facetCount;
uniform float rainAmount;
uniform float wind;
uniform vec2 light;

const float TAU = 6.283185307;

struct Seen {
	vec2 move;
	float shine;
	float shade;
};

float thrown(int x, int y, int nth, int seed) {
	uint h = uint(x) * 0x9e3779b1u ^ uint(y) * 0x85ebca77u ^ uint(seed) * 0xc2b2ae3du
		^ uint(nth) * 0x27d4eb2fu;
	h ^= h >> 15u;
	h *= 0x2c1b3c6du;
	h ^= h >> 12u;
	h *= 0x297a2d39u;
	h ^= h >> 15u;
	return float(h >> 8u) / 16777216.0;
}

float soft(float from, float to, float value) {
	return smoothstep(from, to, value);
}

float signOf(float value) {
	return value < 0.0 ? -1.0 : 1.0;
}

Seen lighted(vec2 move, float toLight) {
	return Seen(move, clamp(toLight, 0.0, 1.0), clamp(-toLight, 0.0, 1.0));
}

float waveOf(float t, float quick, float start) {
	return sin(t * mix(1.2, 2.6, quick) + (start + phase) * TAU);
}

Seen blocksAt(vec2 p) {
	float row = floor(p.y);
	float along = p.x + mod(row, 2.0) * rowShift;
	float column = floor(along);
	vec2 at = vec2(along - column, p.y - row) * 2.0 - 1.0;
	int x = int(column);
	int y = int(row);
	float edge = max(edgeWidth, 0.02);
	vec2 q = abs(at) - 1.0 + 0.24;
	bool isCorner = q.x > 0.0 && q.y > 0.0;
	float away = (isCorner ? length(q) : max(q.x, q.y)) - 0.24;
	vec2 side = vec2(signOf(at.x), signOf(at.y));
	vec2 way = isCorner ? normalize(q) * side : q.x > q.y ? vec2(side.x, 0.0) : vec2(0.0, side.y);
	float steep = clamp(1.0 + (away + 0.035) / edge, 0.0, 1.0);
	float poured = variety * 0.22 * (1.0 - steep);
	vec2 move = at * 0.45 * (1.0 - steep * steep) - way * steep * steep * 0.95 + poured * vec2(
		waveOf(at.y + at.x * 0.7, thrown(x, y, 1, cutSeed), thrown(x, y, 2, cutSeed)),
		waveOf(at.x - at.y * 0.6, thrown(x, y, 3, cutSeed), thrown(x, y, 4, cutSeed))
	);
	float joint = soft(-0.035, -0.0105, away);
	Seen seen = lighted(move, dot(way, light) * sin(steep * TAU * 0.4) * 1.1
		+ waveOf(at.x + at.y, thrown(x, y, 5, cutSeed), thrown(x, y, 6, cutSeed)) * poured * 0.8);
	seen.move *= 1.0 - joint;
	seen.shine *= 1.0 - joint;
	seen.shade = max(seen.shade, joint * 1.8);
	return seen;
}

vec2 middleOf(ivec2 at, float spread, float turned, int seed) {
	float angle = (thrown(at.x, at.y, 1, seed) + turned) * TAU;
	float off = sqrt(thrown(at.x, at.y, 2, seed)) * 0.5 * spread;
	return vec2(at) + 0.5 + vec2(cos(angle), sin(angle)) * off;
}

struct Nearest {
	vec2 away;
	ivec2 at;
	float toEdge;
};

Nearest nearestOf(vec2 p, float spread, float turned, int seed) {
	ivec2 cell = ivec2(floor(p));
	Nearest best = Nearest(vec2(0.0), cell, 9.0);
	float least = 99.0;
	for (int j = -1; j <= 1; j++) {
		for (int i = -1; i <= 1; i++) {
			ivec2 at = cell + ivec2(i, j);
			vec2 off = p - middleOf(at, spread, turned, seed);
			float away = dot(off, off);
			if (away < least) {
				least = away;
				best.away = off;
				best.at = at;
			}
		}
	}
	for (int j = -2; j <= 2; j++) {
		for (int i = -2; i <= 2; i++) {
			// The corners are too far off to be next to it.
			if ((i == 0 && j == 0) || abs(i * j) == 4) {
				continue;
			}
			vec2 apart = middleOf(best.at + ivec2(i, j), spread, turned, seed) - (p - best.away);
			float far = max(length(apart), 1e-4);
			best.toEdge = min(best.toEdge, far / 2.0 - dot(best.away, apart) / far);
		}
	}
	return best;
}

Seen hammeredAt(vec2 p) {
	Nearest at = nearestOf(p, mix(0.25, 1.0, variety), phase, cutSeed);
	float deep = mix(1.0, 0.5 + thrown(at.at.x, at.at.y, 3, cutSeed), variety);
	float steepness = 1.0 - soft(0.0, 0.32, at.toEdge);
	Seen seen = lighted(
		-at.away * (0.75 + steepness * 0.9) * deep,
		dot(at.away, light) * (1.1 + steepness * 1.3) * deep - steepness * 0.12
	);
	float dent = exp(-pow(at.toEdge / 0.045, 2.0));
	seen.shine *= 1.0 - dent;
	seen.shade = max(seen.shade, dent * 0.75);
	return seen;
}

/** Which column of a row of scales a place is in, and where in it from its middle. */
vec3 scaleAt(vec2 p, float row) {
	float x = p.x + mod(row, 2.0) * 0.5;
	return vec3(x - floor(x) - 0.5, p.y - row / 2.0, floor(x));
}

Seen scalesAt(vec2 p) {
	float own = floor(p.y * 2.0);
	vec3 at = scaleAt(p, own);
	vec2 off = vec2(abs(at.x), max(at.y, 0.0)) * 2.0;
	float past = mix(length(off), off.x + off.y, pointedness);
	bool isAbove = past <= 1.0;
	if (!isAbove) {
		own += 1.0;
		at = scaleAt(p, own);
	}
	int column = int(at.z);
	float angle = (thrown(column, int(own), 1, cutSeed) + phase) * TAU;
	float tilt = variety * (0.25 + thrown(column, int(own), 2, cutSeed) * 0.6);
	float rim = isAbove ? soft(0.8, 0.97, past) * (1.0 - soft(0.975, 1.0, past)) : 0.0;
	float under = isAbove ? 0.0 : exp(-(past - 1.0) * 5.5);
	Seen seen = lighted(
		vec2(-at.x * 1.2, -(at.y + 0.1) * 1.5) + vec2(cos(angle), sin(angle)) * tilt,
		cos(angle) * tilt * 0.6 + at.x * light.x * 0.5
	);
	seen.shine = max(seen.shine, rim);
	seen.shade = max(seen.shade * 0.6, under * 0.9);
	return seen;
}

Seen prismAt(vec2 p) {
	float a = p.x + p.y;
	float b = p.x - p.y;
	float s = a - floor(a) - 0.5;
	float t = b - floor(b) - 0.5;
	vec2 off = vec2(s + t, s - t) / 2.0;
	bool isSide = abs(off.x) > abs(off.y);
	int face = isSide ? (off.x > 0.0 ? 0 : 1) : (off.y > 0.0 ? 2 : 3);
	int x = int(floor(a)) * 4 + face;
	int y = int(floor(b));
	vec2 way = isSide ? vec2(signOf(off.x), 0.0) : vec2(0.0, signOf(off.y));
	float lean = mix(1.0, 0.35 + thrown(x, y, 1, cutSeed) * 1.3, variety);
	float angle = (thrown(x, y, 2, cutSeed) + phase) * TAU;
	float stray = variety * 0.55;
	return lighted(
		way * lean * 1.1 + vec2(cos(angle), sin(angle)) * stray - off * 0.5,
		dot(way, light) * 0.85 * lean + sin(angle) * stray * 0.4
	);
}

Seen crackleAt(vec2 p) {
	Nearest piece = nearestOf(p, mix(0.45, 1.0, variety), 0.0, cutSeed);
	int own = int(floor(thrown(piece.at.x, piece.at.y, 4, cutSeed) * 9973.0));
	float many = max(facetCount, 1.0);
	Nearest facet = piece;
	facet.toEdge = 9.0;
	if (many > 1.0) {
		facet = nearestOf(p * many, 1.0, 0.0, cutSeed + own);
	}
	int seed = cutSeed + own + 7;
	float angle = (thrown(facet.at.x, facet.at.y, 1, seed) + phase) * TAU;
	float lean = (0.25 + thrown(facet.at.x, facet.at.y, 2, seed)) * mix(0.6, 1.2, variety);
	vec2 way = vec2(cos(angle), sin(angle)) * lean;
	float wide = edgeWidth * 0.1;
	float crack = wide > 0.0 ? 1.0 - soft(wide * 0.4, wide, piece.toEdge) : 0.0;
	float seam = 1.0 - soft(0.02, 0.07, facet.toEdge);
	Seen seen = lighted(way * 1.1, dot(way, light) * 0.75);
	seen.shine = max(max(seen.shine * 0.8, crack), seam * 0.25);
	seen.shade *= 1.0 - crack;
	return seen;
}

Seen rainAt(vec2 p) {
	float slanted = p.x - p.y * wind * 0.6;
	Seen seen = Seen(vec2(0.0), 0.0, 0.0);
	for (int sheet = 0; sheet < 3; sheet++) {
		bool stays = sheet == 2;
		float wide = stays ? 0.9 : sheet == 0 ? 1.7 : 0.8;
		float far = stays ? 0.9 : sheet == 0 ? 9.0 : 5.0;
		float along = floor(slanted / wide);
		int column = int(along);
		float laps = stays ? 0.0 : 1.0 + float(sheet) * floor(thrown(column, sheet, 1, cutSeed) * 2.0);
		float run = p.y / far - phase * laps * 4.0 + thrown(column, sheet, 2, cutSeed) * 7.0;
		float row = floor(run);
		int mine = int(stays ? row : mod(row, 4.0));
		int nth = sheet * 10;
		if (thrown(column, mine, 3 + nth, cutSeed) > rainAmount * (stays ? 0.75 : 1.0)) {
			continue;
		}
		float halfWide = mix(0.2, 0.46, thrown(column, mine, 4 + nth, cutSeed))
			* (stays ? thrown(column, mine, 6 + nth, cutSeed) * 0.7 + 0.25 : 1.0);
		float meander = stays ? 0.0
			: sin(p.y * 0.9 + thrown(column, mine, 7 + nth, cutSeed) * TAU) * 0.08;
		float lx = slanted / wide - along - 0.5
			- (thrown(column, mine, 5 + nth, cutSeed) - 0.5) * (1.0 - halfWide * 2.0) - meander;
		float down = run - row;
		if (stays) {
			vec2 off = vec2(lx, down - 0.5);
			float past = length(off) / max(halfWide * 0.8, 0.05);
			if (past < 1.0) {
				float low = 1.0 - sqrt(1.0 - past * past);
				seen.move = -off * 3.4;
				seen.shine = clamp(dot(off, light) * 5.0 * low + low * 0.2, 0.0, 1.0);
				seen.shade = clamp(-dot(off, light) * 4.0 * low, 0.0, 1.0);
			}
			continue;
		}
		float tail = soft(0.0, 0.9, down) * (1.0 - soft(0.93, 1.0, down));
		float width = halfWide * mix(0.25, 1.0, tail) * (down < 0.04 ? down / 0.04 : 1.0);
		float past = abs(lx) / max(width, 0.001);
		if (past < 1.0) {
			float bump = sqrt(1.0 - past * past);
			seen.move += vec2(
				-lx * wide * 2.2,
				-bump * (0.8 + thrown(column, mine, 8 + nth, cutSeed) * 2.4) * mix(0.4, 1.0, tail)
			);
			float side = sign(lx) * (1.0 - bump) * light.x * 1.3;
			seen.shine = max(seen.shine, clamp(side, 0.0, 1.0));
			seen.shade = max(seen.shade, clamp(-side, 0.0, 1.0));
		}
	}
	return seen;
}

Seen seenThroughCut(int cut, vec2 p) {
	if (cut == 1) {
		return blocksAt(p);
	}
	if (cut == 2) {
		return hammeredAt(p);
	}
	if (cut == 3) {
		return scalesAt(p);
	}
	if (cut == 4) {
		return prismAt(p);
	}
	if (cut == 5) {
		return crackleAt(p);
	}
	if (cut == 6) {
		return rainAt(p);
	}
	return Seen(vec2(0.0), 0.0, 0.0);
}
`;

/** Which one it is there, 0 being ribs. */
export const cutNumberOf = (glass: TCutGlass | undefined) =>
	glass ? CUT_GLASSES.indexOf(glass) + 1 : 0;
