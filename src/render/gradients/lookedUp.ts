/** What two of the shaders look the drawn shape up with: how light a color is, and the shape at a place. */
export const LOOKED_UP = `
float sq(float x) {
	return x * x;
}

float lightness(vec3 c) {
	return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

/**
 * A place of the shape, or of the one it comes out of.
 * Its own share of it is beside its color, for one that opens up inside another.
 * Where one goes over into the other the lighter of them counts for more, so neither looks like a veil.
 */
vec3 lookedUp(vec2 at, float blur) {
	vec4 come = textureLod(scene, at, blur);
	float share = arrived * come.a;

	if (share > 0.999) {
		return come.rgb;
	}

	vec3 then = textureLod(before, at, blur).rgb;
	float left = sq((1.0 - share) * (lightness(then) + 0.12));
	float right = sq(share * (lightness(come.rgb) + 0.12));
	return mix(then, come.rgb, right / (left + right));
}
`;
