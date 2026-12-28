import { expect, it } from "vitest";

import { checkDoc } from "../checking/check";

import { loadBlocks } from "./block/blockLoader";
import { newPaint } from "./paint/paint";
import { drawPixels, newUnderlay } from "./picture/draw";
import { docOfScene, PIXEL_SCENES } from "./scenes";

it("every scene opens, with nothing in it dropped or missing", async () => {
	await loadBlocks();

	for (const scene of PIXEL_SCENES) {
		const { errors, warnings } = checkDoc(JSON.parse(JSON.stringify(docOfScene(scene))));
		expect({ id: scene.id, errors, warnings }).toEqual({
			id: scene.id,
			errors: [],
			warnings: [],
		});
	}
});

// The castle is drawn whole three times, which takes a busy machine more than the usual 5 seconds.
it("a stroke looks the same drawn over what's kept of the layers under it", {
	timeout: 20_000,
}, async () => {
	await loadBlocks();
	const castle = PIXEL_SCENES.find(({ id }) => id === "castle") ?? PIXEL_SCENES[0];
	const pixels = docOfScene(castle).shapes.find((shape) => shape.pixels)?.pixels;

	if (!pixels) {
		throw new Error("The scene has no picture");
	}

	const { width, height, layers } = pixels;
	const layer = layers[Math.floor(layers.length / 2)];
	const underlay = newUnderlay(layer.id, width, height);
	const into = drawPixels(pixels);
	const box = { left: 90, top: 200, right: 390, bottom: height };
	const whole = into.at.slice();

	for (const paint of [newPaint(width, height), newPaint(width, height)]) {
		into.at.fill(7, 200 * width + 90, 200 * width + 390);
		drawPixels(pixels, { into, box, underlay, inHand: { layerId: layer.id, paint } });
		expect(into.at).toEqual(whole);
	}
});
