import { describe, expect, it } from "vitest";

import { drawLook } from "./blockKit";
import { keptRotation, turnedImage } from "./turnedBlock";

const table = () => {
	const image = drawLook({
		block: "laid-table",
		version: "plain",
		seed: 1,
		size: 1,
		isFlipped: false,
		sets: {},
	});

	if (!image) {
		throw new Error("There's no such block.");
	}

	return image;
};

const looksOf = ({ of, shade }: ReturnType<typeof table>) =>
	new Set([...of].flatMap((one, i) => (one < 0 ? [] : [`${one} ${Math.round(shade[i])}`])));

describe("a block that's turned", () => {
	it("has the very same pixels after four quarter turns", () => {
		const image = table();
		let turned = image;

		for (let i = 0; i < 4; i++) {
			turned = turnedImage(turned, 90);
		}

		expect([turned.width, turned.height, turned.footX, turned.footY]).toEqual([
			image.width,
			image.height,
			image.footX,
			image.footY,
		]);
		expect([...turned.of]).toEqual([...image.of]);
		expect([...turned.shade]).toEqual([...image.shade]);
	});

	it("gets no color it didn't have, and stays about as large", () => {
		const image = table();
		const turned = turnedImage(image, 33);
		const had = looksOf(image);
		expect([...looksOf(turned)].filter((look) => !had.has(look))).toEqual([]);
		const count = (of: ArrayLike<number>) => Array.from(of).filter((one) => one >= 0).length;
		expect(count(turned.of) / count(image.of)).toBeCloseTo(1, 1);
	});

	it("says its angle the short way, and none at all when it's straight", () => {
		expect([keptRotation(270), keptRotation(-190), keptRotation(360)]).toEqual([
			-90,
			170,
			undefined,
		]);
	});
});
