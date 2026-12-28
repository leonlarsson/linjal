import type { ISize } from "#/doc/artboard";
import type { TDoc } from "#/doc/schema";
import { STARTERS } from "#/doc/starters";

/**
 * The templates as the start page and File → New show them, the ones that say most about the app
 * first. Their pictures and loops are ready-made (`scripts/bake-start-page.mjs`), so a page full of
 * them costs a laptop no drawing: the document itself is made only when it's opened.
 */

const STILLS = import.meta.glob<string>("../home/pictures/templates/*.webp", {
	eager: true,
	import: "default",
});
const LOOPS = import.meta.glob<string>("../home/pictures/templates/*.mp4", {
	eager: true,
	import: "default",
});

/** What's known of each without making it, so its place has its shape at once. */
const FACTS: (ISize & {
	/** The starter's id. */
	id: string;
	/** What's behind its picture until that's there. */
	ground: string;
})[] = [
	{ id: "neon-street", width: 1280, height: 720, ground: "#0b0716" },
	{ id: "solar-system", width: 1920, height: 1080, ground: "#05040c" },
	{ id: "mona-lisa", width: 1080, height: 1620, ground: "#050d24" },
	{ id: "kaleidoscope", width: 512, height: 512, ground: "#060509" },
	{ id: "spotlights", width: 800, height: 450, ground: "#04050a" },
	{ id: "spectrum", width: 768, height: 432, ground: "#04060f" },
	{ id: "light-show", width: 512, height: 512, ground: "#05060c" },
	{ id: "prism", width: 512, height: 512, ground: "#07080b" },
	{ id: "lit-gem", width: 512, height: 512, ground: "#07080b" },
];

export interface ITemplate extends ISize {
	id: string;
	name: string;
	description: string;
	/** Its still, and its loop as a video. */
	picture: string;
	loop?: string;
	ground: string;
	create: () => TDoc;
}

export const TEMPLATES: ITemplate[] = FACTS.flatMap((facts) => {
	const starter = STARTERS.find((one) => one.id === facts.id);
	const { name, description, create } = starter ?? {};
	const file = `../home/pictures/templates/${facts.id}`;

	return name && description && create
		? [
				{
					...{ ...facts, name, description, create },
					...{ picture: STILLS[`${file}.webp`], loop: LOOPS[`${file}.mp4`] },
				},
			]
		: [];
});
