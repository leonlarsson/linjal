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
