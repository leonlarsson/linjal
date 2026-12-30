/** A cut stone, each face of it leaning its own way. */
export const CRYSTAL = `
vec3 shape(vec2 p) {
	vec2 w = p + folds * 0.7 * noise2(p * 0.5, 211);
	vec4 large = face(w * mix(0.75, 1.7, detail), 1);
	vec4 small = face(w * mix(1.6, 3.8, detail) + large.xy * 0.6, 2);
	vec2 lean = large.xy + 0.45 * small.xy;
	float lit = 0.5 + 0.5 * dot(normalize(vec3(lean, 0.9)), normalize(vec3(-0.5, 0.7, 0.35)));
	float inside = noise(w * 0.7 + lean * 0.7, 213);
	float t = 0.02 + 0.78 * lit * lit + 0.24 * inside;
	float blur = mix(0.02, 0.3, softness);
	float edge = exp(-large.z / blur * 1.4);
	float fine = exp(-small.z / blur * 2.4);
	float flash = pow(max(lit, 0.0), 9.0);
	t += (0.2 * edge + 0.1 * fine) * light;
	vec3 c = at(t) + shine() * light * (0.7 * flash + 0.3 * edge * edge * lit + 0.12 * fine * fine);
	return c * mix(vec3(1.0), 0.4 + 1.2 * rainbow(lit * 1.3 + small.w * 0.35 + inside * 0.4), film * 0.85);
}`;
