import { expect, it } from "vitest";

import { isBlockLayer, newBlockLayer, newPixels, type TPixels, type TPlacedBlock } from "../schema";

import { loadBlocks } from "./blockLoader";
import { withBlocksStepped } from "./blockOrder";

const placed = (id: string, block: string, x: number): TPlacedBlock => ({
	id,
	block,
	version: "plain",
	seed: 1,
	size: 1,
	isFlipped: false,
	sets: {},
	x,
	y: 90,
});
const idsOf = (pixels: TPixels | null) =>
	pixels?.layers.map((layer) => (isBlockLayer(layer) ? layer.blocks.map(({ id }) => id) : []));

it("steps a block behind what it covers, onto that layer, and back in front of it", async () => {
	await loadBlocks();
	const pixels = newPixels(300, 100);
	pixels.layers = [
		{
			...newBlockLayer("Houses"),
			blocks: [placed("house", "cottage", 60), placed("far", "cottage", 240)],
		},
		{
			...newBlockLayer("Fences"),
			blocks: [placed("barrel", "barrel", 60), placed("free", "barrel", 150)],
		},
	];
	const back = withBlocksStepped(pixels, new Set(["barrel"]), "backward");
	expect(idsOf(back)).toEqual([["barrel", "house", "far"], ["free"]]);
	expect(back && idsOf(withBlocksStepped(back, new Set(["barrel"]), "forward"))).toEqual([
		["house", "barrel", "far"],
		["free"],
	]);
	expect(withBlocksStepped(pixels, new Set(["free"]), "backward")).toBeNull();
});
