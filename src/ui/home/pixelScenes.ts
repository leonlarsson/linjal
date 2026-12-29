/** The pixel pictures the page shows (`scripts/bake-start-page.mjs`), and what each opens as. */
const FILES = import.meta.glob<string>("./pictures/scenes/*.webp", {
	eager: true,
	import: "default",
});

const NAMES = { "lighthouse-at-dusk": "Lighthouse at dusk", "winter-night": "Winter night" };

export const pixelSceneOf = (id: keyof typeof NAMES) => ({
	id,
	name: NAMES[id],
	picture: FILES[`./pictures/scenes/${id}.webp`],
});
