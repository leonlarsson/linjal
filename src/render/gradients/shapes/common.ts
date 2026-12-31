import { LATTICE_SIDE } from "../lattice";

/** A triangle that covers everything, with no points to hand over. */
export const COVER = `#version 300 es
void main() {
	vec2 corner = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
	gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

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
uniform vec2 shift;
uniform float size;
uniform vec2 heading;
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
	return texture(ramp, vec2((clamp(t, 0.0, 1.0) * 255.0 + 0.5) / 256.0, 0.5)).rgb;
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

uint mixed(uint x) {
	x ^= x >> 16;
	x *= 0x7feb352du;
	x ^= x >> 15;
	x *= 0x846ca68bu;
	x ^= x >> 16;
	return x;
}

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

/** Smooth noise, about -1 to 1. Each layer is another part of the same lattice. */
float noise(vec2 p, int layer) {
	vec2 i = floor(p);
	vec2 f = p - i;
	vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
	ivec2 o = ivec2(i) + ivec2(layer * 37 + 11, layer * 59 + 5);
	float a = dot(directionAt(o), f);
	float b = dot(directionAt(o + ivec2(1, 0)), f - vec2(1.0, 0.0));
	float c = dot(directionAt(o + ivec2(0, 1)), f - vec2(0.0, 1.0));
	float d = dot(directionAt(o + ivec2(1, 1)), f - vec2(1.0, 1.0));
	return mix(mix(a, b, u.x), mix(c, d, u.x), u.y) * 1.5;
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

vec2 turned(vec2 p, float angle) {
	float c = cos(angle), s = sin(angle);
	return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
}

float square(float x) {
	return x * x;
}

/** A bump of a height of 1 round nothing, so wide. */
float bump(float x, float wide) {
	return exp(-square(x / wide));
}

vec2 bentAt(ivec2 i) {
	return uintBitsToFloat(texelFetch(bent, clamp(i, ivec2(0), ivec2(bentSize) - 1), 0).rg);
}

/** Where what's seen here was before the picture was bent. */
vec2 unbent() {
	if (bentSize.x < 1.0) {
		return (gl_FragCoord.xy - 0.5 * whole) / unit;
	}
	vec2 p = gl_FragCoord.xy / whole * bentSize - 0.5;
	ivec2 i = ivec2(floor(p));
	vec2 f = p - vec2(i);
	vec2 low = mix(bentAt(i), bentAt(i + ivec2(1, 0)), f.x);
	vec2 high = mix(bentAt(i + ivec2(0, 1)), bentAt(i + ivec2(1, 1)), f.x);
	return mix(low, high, f.y);
}
`;

/** The most looks taken for one pixel, where much of the picture was squeezed into it. */
const MOST_LOOKS = 10;

export const MAIN = `
vec3 seen(vec2 q) {
	vec2 p = (q - shift) / size;
	return max(shape(vec2(heading.x * p.x + heading.y * p.y, heading.x * p.y - heading.y * p.x)), 0.0);
}

void main() {
	vec2 q = unbent();
	vec2 across = dFdx(q);
	vec2 up = dFdy(q);
	// Stirred, threads get thinner than a pixel: that one is then all of those that go through it.
	vec2 way = 1.6 * (dot(across, across) > dot(up, up) ? across : up);
	int looks = bentSize.x < 1.0 ? 1 : int(clamp(length(way) * unit / 1.2, 1.0, ${MOST_LOOKS}.0));
	vec3 sum = vec3(0.0);
	for (int i = 0; i < looks; i++) {
		sum += seen(q + way * ((float(i) + 0.5) / float(looks) - 0.5));
	}
	color = vec4(sum / float(looks), 1.0);
}`;
