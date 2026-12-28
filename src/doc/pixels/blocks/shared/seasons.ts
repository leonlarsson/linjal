import type { TSets, TSetting } from "#/doc/pixels/block/recipe";

/**
 * The season, called the same on everything that shows it, so a whole picture can be put in one.
 * Each block says what a season brings along: other leaves, flowers, snow.
 */
export const seasonOf = (brings: {
	spring?: TSets;
	summer?: TSets;
	autumn?: TSets;
	winter?: TSets;
}): TSetting => ({
	id: "season",
	name: "Season",
	kind: "choice",
	starts: "summer",
	choices: [
		{ id: "spring", name: "Spring", sets: brings.spring },
		{ id: "summer", name: "Summer", sets: brings.summer },
		{ id: "autumn", name: "Autumn", sets: brings.autumn },
		{ id: "winter", name: "Winter", sets: brings.winter },
	],
});
