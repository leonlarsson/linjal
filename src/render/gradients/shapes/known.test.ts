import { describe, expect, it } from "vitest";

import { GRADIENT_SHAPES } from "#/doc/gradients/gradientSchema";

import { chanceBy, withKnown } from "./known";

import { knownBy, shaderOf } from ".";

describe("the numbers of a shape that are the same all over the picture", () => {
	it("are looked up in the shader, those of a loop one after another", () => {
		const { source, known } = withKnown(
			"float a = chance(4, 480) + chance(0, 481); for (…) b += chanceOf(i, 481, 3) * chance(4, 480);",
		);

		expect(source).toBe(
			"uniform float known[4];\nfloat a = known[3] + known[0]; for (…) b += known[0 + i] * known[3];",
		);
		const chance = chanceBy(7);
		expect(known(7)).toEqual({
			by: 1,
			values: [chance(0, 481), chance(1, 481), chance(2, 481), chance(4, 480)],
		});
	});

	it("are as the shaders work them out, in whole numbers of 32 bits", () => {
		const mixed = (from: bigint) => {
			let x = from;
			x ^= x >> 16n;
			x = (x * 0x7feb352dn) & 0xffffffffn;
			x ^= x >> 15n;
			x = (x * 0x846ca68bn) & 0xffffffffn;

			return x ^ (x >> 16n);
		};

		for (const [i, layer, seed] of [
			[0, 480, 0],
			[5, 487, 606894],
			[17, 234, 999999],
		]) {
			const inner = mixed((BigInt(layer) + BigInt(seed) * 977n) & 0xffffffffn);
			const wanted = Number(mixed((BigInt(i) + inner) & 0xffffffffn) >> 8n) / 2 ** 24;
			expect(chanceBy(seed)(i, layer)).toBe(wanted);
		}
	});

	it("leave a shape that asks for none as it is", () => {
		const own = "vec3 shape(vec2 p) { return at(p.x); }";
		expect(withKnown(own).source).toBe(own);
	});

	it("are as many as the shader of each shape has room for", () => {
		for (const shape of GRADIENT_SHAPES) {
			const [, kind, room] = shaderOf(shape).match(/uniform (float|vec4) known\[(\d+)\]/) ?? [];
			const { by, values } = knownBy(shape, 7);
			expect(values, shape).toHaveLength(Number(room ?? 0) * (kind === "vec4" ? 4 : 1));
			expect(room === undefined || by === (kind === "vec4" ? 4 : 1), shape).toBe(true);
		}
	});
});
