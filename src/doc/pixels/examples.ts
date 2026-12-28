import lighthouse from "../../../examples/pixels/lighthouse-at-dusk.json";
import traveler from "../../../examples/pixels/traveler.json";

import { docOfScene, PIXEL_SCENES } from "./scenes";

/** A pixel picture to learn from: the whole document. */
export interface IPixelExample {
	id: string;
	name: string;
	about: string;
	make: () => { shapes: { pixels?: unknown }[] };
}

/**
 * What a program that's asked for pixel art can read before it makes its own.
 * The first two are written by hand as rows of text.
 * The rest are the app's own scenes, built of blocks.
 */
export const PIXEL_EXAMPLES: readonly IPixelExample[] = [
	{
		id: "traveler",
		name: "Traveler walking",
		about: "A figure of 24 × 32 in four frames, painted as rows of text: a walk to start from.",
		make: () => traveler,
	},
	{
		id: "lighthouse-at-dusk",
		name: "Lighthouse at dusk",
		about:
			"A scene of 160 × 90, its sky, sea and land painted as rows of text, its houses, clouds and flowers blocks.",
		make: () => lighthouse,
	},
	...PIXEL_SCENES.map((scene) => ({
		id: scene.id,
		name: scene.name,
		about: `Built of blocks: ${scene.tags.split(" ").join(", ")}.`,
		make: () => docOfScene(scene),
	})),
];
