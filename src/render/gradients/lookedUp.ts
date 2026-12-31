import { LIGHTNESS, SQUARED } from "./shaderParts";

/** What a shader that has `sq()` looks the drawn shape up with: how light a color is, and the shape at a place. */
export const LOOKING_UP = `${LIGHTNESS}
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

export const LOOKED_UP = `${SQUARED}${LOOKING_UP}`;
