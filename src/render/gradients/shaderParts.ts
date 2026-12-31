/** What several of the shaders need, each written once here. */

export const SQUARED = `
float sq(float x) {
	return x * x;
}
`;

export const LIGHTNESS = `
float lightness(vec3 c) {
	return dot(c, vec3(0.2126, 0.7152, 0.0722));
}
`;

/** Numbers that look like chance, from whole ones. */
export const MIXED = `
uint mixed(uint x) {
	x ^= x >> 16;
	x *= 0x7feb352du;
	x ^= x >> 15;
	x *= 0x846ca68bu;
	x ^= x >> 16;
	return x;
}
`;

export const TURNED = `
vec2 turned(vec2 p, float angle) {
	float c = cos(angle), s = sin(angle);
	return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
}
`;

/**
 * A small picture between its pixels, as a smooth curve through 16 of them.
 * Straight blends would show as facets.
 */
export const CUBIC = `
vec4 cubicAt(sampler2D from, vec2 at, float level) {
	vec2 size = vec2(textureSize(from, int(level)));
	vec2 p = at * size - 0.5;
	vec2 f = fract(p);
	vec2 i = p - f;
	vec2 first = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0;
	vec2 second = (4.0 + f * f * (3.0 * f - 6.0)) / 6.0;
	vec2 last = f * f * f / 6.0;
	vec2 low = first + second;
	vec2 a = (i - 0.5 + second / low) / size;
	vec2 b = (i + 1.5 + last / (1.0 - low)) / size;
	return mix(
		mix(textureLod(from, b, level), textureLod(from, vec2(a.x, b.y), level), low.x),
		mix(textureLod(from, vec2(b.x, a.y), level), textureLod(from, a, level), low.x),
		low.y
	);
}
`;
