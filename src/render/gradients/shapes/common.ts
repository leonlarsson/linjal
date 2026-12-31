import { DROP_PAST } from "../bendShader";
import { LATTICE_SIDE } from "../lattice";
import { MIXED, SQUARED, TURNED } from "../shaderParts";

/** A triangle that covers everything, with no points to hand over. */
export const COVER = `#version 300 es
void main() {
	vec2 corner = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
	gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

/** What a second shape has for how far it's opened, which is never below nothing otherwise but for -1. */
export const SECOND = -2;

/** What every shape has at hand: the colors, noise, where a pixel is and what bends did to it. */
export const COMMON = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform sampler2D ramp;
uniform sampler2D lattice;
/** The whole picture's size and one unit's, in this drawing's pixels. */
uniform vec2 whole;
uniform float unit;
/** How far off its place this look at it is. */
uniform vec2 nudge;
uniform vec2 shift;
uniform float size;
uniform vec2 heading;
/** How much larger one that zooms is by now, as a share of that; and how far it's opened inside another. */
uniform float gone;
uniform float opened;
/**
 * Where a second shape is in the picture: on which side, how far over it, and how its edge waves.
 * It's told apart by an \`opened\` of ${SECOND}.
 */
uniform vec4 melts;
uniform float seed;
/** How far round the loop it is, as an angle. */
uniform float turn;
uniform float sway;
uniform float softness;
uniform float folds;
uniform float detail;
uniform float light;
uniform float film;
/** Where each place was before the picture was bent, and how large that is; nothing if it never was. */
uniform highp usampler2D bent;
uniform vec2 bentSize;
out vec4 color;

/** The colors as light, from the darkest to the lightest. */
vec3 at(float t) {
	return textureLod(ramp, vec2((clamp(t, 0.0, 1.0) * 255.0 + 0.5) / 256.0, 0.5), 0.0).rgb;
}

/** A highlight's color: the lightest one, and on toward white. */
vec3 shine() {
	vec3 top = at(1.0);
	return mix(top, vec3(max(top.r, max(top.g, top.b))), 0.35);
}

/** The colors of a thin film, by how thick it is. */
vec3 rainbow(float thick) {
	return 0.5 + 0.5 * cos(6.28318 * (thick + vec3(0.0, 0.33, 0.67)));
}
${MIXED}
/** A number from 0 to 1 for one of several, by the seed. */
float chance(int i, int layer) {
	return float(mixed(uint(i) + mixed(uint(layer) + uint(seed) * 977u)) >> 8) / 16777216.0;
}

float chanceAt(ivec2 i, int layer) {
	return chance(i.x + int(mixed(uint(i.y)) >> 9), layer);
}

vec2 directionAt(ivec2 i) {
	return texelFetch(lattice, i & ${LATTICE_SIDE - 1}, 0).rg;
}

/** The direction at a place, and the one at the next. */
vec4 directionsAt(ivec2 i) {
	return texelFetch(lattice, i & ${LATTICE_SIDE - 1}, 0);
}

/** Smooth noise, about -1 to 1. Each layer is another part of the same lattice. */
float noise(vec2 p, int layer) {
	vec2 i = floor(p);
	vec2 f = p - i;
	vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
	ivec2 o = ivec2(i) + ivec2(layer * 37 + 11, layer * 59 + 5);
	vec4 low = directionsAt(o);
	vec4 high = directionsAt(o + ivec2(0, 1));
	float a = dot(low.xy, f);
	float b = dot(low.zw, f - vec2(1.0, 0.0));
	float c = dot(high.xy, f - vec2(0.0, 1.0));
	float d = dot(high.zw, f - vec2(1.0, 1.0));
	return mix(mix(a, b, u.x), mix(c, d, u.x), u.y) * 1.5;
}

/** The same noise, and beside it how steep it is each way. */
vec3 noiseSlope(vec2 p, int layer) {
	vec2 i = floor(p);
	vec2 f = p - i;
	vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
	vec2 steep = 30.0 * f * f * (f - 1.0) * (f - 1.0);
	ivec2 o = ivec2(i) + ivec2(layer * 37 + 11, layer * 59 + 5);
	vec4 low = directionsAt(o);
	vec4 high = directionsAt(o + ivec2(0, 1));
	float a = dot(low.xy, f);
	float b = dot(low.zw, f - vec2(1.0, 0.0));
	float c = dot(high.xy, f - vec2(0.0, 1.0));
	float d = dot(high.zw, f - vec2(1.0, 1.0));
	vec2 slope = mix(mix(low.xy, low.zw, u.x), mix(high.xy, high.zw, u.x), u.y);
	slope += steep * vec2(mix(b - a, d - c, u.y), mix(c - a, d - b, u.x));
	return vec3(mix(mix(a, b, u.x), mix(c, d, u.x), u.y), slope) * 1.5;
}

vec2 noise2(vec2 p, int layer) {
	return vec2(noise(p, layer), noise(p + 17.3, layer + 1));
}

/** The nearest of many scattered places: which way its face leans, how much nearer it is than the next, and how near. */
vec4 face(vec2 p, int layer) {
	vec2 cell = floor(p);
	float nearest = 1e9;
	float next = 1e9;
	vec2 lean = vec2(0.0);
	for (int j = -1; j <= 1; j++) {
		for (int i = -1; i <= 1; i++) {
			vec2 o = cell + vec2(float(i), float(j));
			vec2 way = directionAt(ivec2(o) + ivec2(layer * 31, layer * 47));
			vec2 m = o + 0.5 + 0.42 * way - p;
			float d = dot(m, m);
			if (d < nearest) {
				next = nearest;
				nearest = d;
				lean = vec2(way.y, -way.x) * 0.8 + m * 0.75;
			} else if (d < next) {
				next = d;
			}
		}
	}
	return vec4(lean, sqrt(next) - sqrt(nearest), nearest);
}
${TURNED}${SQUARED}
/** A bump of a height of 1 round nothing, so wide. */
float bump(float x, float wide) {
	return exp(-sq(x / wide));
}

vec2 bentAt(ivec2 i) {
	return uintBitsToFloat(texelFetch(bent, clamp(i, ivec2(0), ivec2(bentSize) - 1), 0).rg);
}
`;

/** The most looks taken for one pixel, where much of the picture was squeezed into it. */
const MOST_LOOKS = 10;

export const MAIN = `
/** Where the shape's heart is, for one that zooms or opens up. */
vec2 still = vec2(0.0);

vec3 seen(vec2 q) {
	vec2 p = (q - shift) / size;
	p = vec2(heading.x * p.x + heading.y * p.y, heading.x * p.y - heading.y * p.x);
	// One that zooms stays where it is at its heart.
	return max(shape(p + gone * still), 0.0);
}

/** How much of a second shape there is at a place, as it melts into the first. */
float meltedAt(vec2 q) {
	vec2 p = q - shift;
	float wave = 0.4 * sin(1.3 * dot(p, vec2(-melts.y, melts.x)) + melts.w + 0.4 * sin(turn));
	float farthest = dot(abs(melts.xy), 0.5 * whole / unit) + abs(dot(shift, melts.xy)) + 1.1;
	return smoothstep(-0.7, 0.7, dot(p, melts.xy) + wave + melts.z * farthest);
}

/** How much of it is seen at a place, for one that opens up inside another. */
float openedAt(vec2 q) {
	if (opened < 0.0) {
		return opened == ${SECOND}.0 ? meltedAt(q) : 1.0;
	}
	vec2 h = still * size * (1.0 - gone);
	vec2 middle = shift + vec2(heading.x * h.x - heading.y * h.y, heading.y * h.x + heading.x * h.y);
	vec2 corner = 0.5 * whole / unit;
	float nearest = length(max(abs(middle) - corner, 0.0));
	float farthest = length(abs(middle) + corner);
	float far = (length(q - middle) - nearest) / (farthest - nearest);
	return smoothstep(0.0, 1.0, (opened * 1.6 - far) / 0.6);
}

bool isDrop(vec2 place) {
	return place.x > ${DROP_PAST / 2}.0;
}

/** A drop of color, that goes toward the others at its edge as something round does in their light. */
vec3 dropped(vec2 place) {
	float tone = place.x - ${DROP_PAST}.0;
	return at(tone + (tone > 0.5 ? -0.36 : 0.36) * place.y * place.y);
}

void main() {
	if (gone != 0.0 || opened >= 0.0) {
		still = heart();
	}
	vec2 q = vec2(0.0);
	vec3 drops = vec3(0.0);
	float open = 1.0;
	float seenOf = 1.0;
	vec2 way = vec2(0.0);
	int looks = 1;
	if (bentSize.x < 1.0) {
		q = (gl_FragCoord.xy + nudge - 0.5 * whole) / unit;
	} else {
		vec2 p = (gl_FragCoord.xy + nudge) / whole * bentSize - 0.5;
		ivec2 i = ivec2(floor(p));
		vec2 f = p - vec2(i);
		vec2 places[4] = vec2[4](bentAt(i), bentAt(i + ivec2(1, 0)), bentAt(i + ivec2(0, 1)), bentAt(i + 1));
		float shares[4] = float[4]((1.0 - f.x) * (1.0 - f.y), f.x * (1.0 - f.y), (1.0 - f.x) * f.y, f.x * f.y);
		open = 0.0;
		for (int k = 0; k < 4; k++) {
			if (isDrop(places[k])) {
				drops += shares[k] * dropped(places[k]);
			} else {
				q += shares[k] * places[k];
				open += shares[k];
			}
		}
		// A second shape leaves a drop as the first one has it.
		seenOf = opened == ${SECOND}.0 ? open : 1.0;
		if (open < 0.004) {
			color = vec4(drops, seenOf);
			return;
		}
		q /= open;
		vec2 across = isDrop(places[0]) || isDrop(places[1]) ? vec2(0.0) : places[1] - places[0];
		vec2 up = isDrop(places[0]) || isDrop(places[2]) ? vec2(0.0) : places[2] - places[0];
		// Stirred, threads get thinner than a pixel: that one is then all of those that go through it.
		way = 1.6 * bentSize.x / whole.x * (dot(across, across) > dot(up, up) ? across : up);
		looks = int(clamp(length(way) * unit / 1.2, 1.0, ${MOST_LOOKS}.0));
	}
	vec3 sum = vec3(0.0);
	int n = 0;
	// The shape is asked for in this one place, since a second would take as long again to compile.
	do {
		sum += seen(q + way * ((float(n) + 0.5) / float(looks) - 0.5));
		n++;
	} while (n < looks);
	color = vec4(drops + open * sum / float(looks), seenOf * openedAt(q));
}`;
