/** What two of the shaders look the drawn shape up with: how light a color is, and the shape at a place. */
export const LOOKED_UP = `
float sq(float x) {
	return x * x;
}

float lightness(vec3 c) {
	return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

/** Where one goes over into the other the lighter of them counts for more, so neither looks like a veil. */
vec3 lookedUp(vec2 at, float blur) {
	vec3 now = textureLod(scene, at, blur).rgb;

	if (arrived >= 1.0) {
		return now;
	}

	vec3 then = textureLod(before, at, blur).rgb;
	float left = sq((1.0 - arrived) * (lightness(then) + 0.12));
	float come = sq(arrived * (lightness(now) + 0.12));
	return mix(then, now, come / (left + come));
}
`;
