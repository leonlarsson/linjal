import { expect, it } from "vitest";

import { loadBlocks } from "#/doc/pixels/block/blockLoader";

import { builtOfBytes, bytesOfBuilt } from "./builtImage";

it("gives a built block back exactly as it was", async () => {
	const kit = await loadBlocks();
	const look = {
		block: "timber-house",
		version: "",
		seed: 3,
		size: 0.5,
		isFlipped: false,
		sets: {},
	};
	const key = kit.keyIfUnbuilt(look);
	expect(key).not.toBeNull();
	const image = kit.drawLook(look);

	if (!image) {
		throw new Error("no house");
	}

	const back = builtOfBytes(bytesOfBuilt(image).buffer);
	expect(back).toEqual(image);
	// Taken in, it's what a picture is drawn with, and nothing is built.
	kit.keepBuilt(look, back);
	expect(kit.keyIfUnbuilt(look)).toBeNull();
	expect(kit.imageOfPlaced(look)).toBe(back);
});
