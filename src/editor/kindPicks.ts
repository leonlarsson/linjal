import type { TPatternKind } from "#/doc/patterns";

/**
 * Throws of each kind for its page (`/patterns/<slug>`), as seeds picked by eye: well apart from
 * one another and from the kind's examples, so the page shows how different one kind can be. The
 * page takes them, in this order, where the examples are fewer than it shows; a kind with enough
 * examples needs none.
 */
export const KIND_PICKS: Record<TPatternKind, number[]> = {
	triangles: [10, 41, 6, 37, 23, 38],
	shards: [8, 38, 4, 25, 43],
	splinters: [44, 3, 36, 47, 22, 16],
	cells: [37, 21, 34, 12, 30],
	squares: [35, 40, 19, 30, 46, 3],
	hexagons: [4, 39, 3, 37, 41, 48],
	cubes: [16, 37, 46, 23, 31],
	bricks: [10, 40, 30, 16, 12, 34],
	herringbone: [4, 37, 45, 41, 21, 46],
	chevrons: [10, 8, 15, 18, 7, 12],
	quilt: [14, 34, 23, 8, 36, 37],
	penrose: [46, 38, 10, 45, 37, 41],
	stripes: [4, 23, 12, 10, 8, 22],
	rays: [3, 14, 22, 4, 11],
	waves: [2, 17, 23, 3, 21],
	peaks: [7, 2, 23, 3, 17, 14],
	steps: [22, 17, 7, 14, 24, 19],
	rings: [4, 16, 15, 3, 2],
	plaid: [10, 5, 18, 16, 8, 17],
	scales: [36, 39, 48, 17, 33, 37],
	arches: [17, 18, 20, 8, 16],
	wash: [10, 7, 18, 4, 17],
	bubbles: [21, 34, 26, 46, 48, 10],
	dots: [14, 7, 12, 2, 39, 27],
	blobs: [10, 21, 1, 18, 3, 16],
	confetti: [10, 21, 16, 8, 5, 18],
	contours: [19, 16, 12, 7, 17],
	truchet: [16, 17, 12, 8, 19],
	flow: [17, 12, 16],
	heatmap: [3, 12, 10, 18],
	ridgelines: [14, 21, 12],
	dither: [12, 18],
	nuIndustrial: [2, 8],
	sashiko: [13, 14, 4, 7],
	weave: [17, 21, 2, 12],
	oneLine: [2, 3, 19],
	opArt: [],
};

/** The link version they were picked at: thrown from its kinds and colors, they stay as picked. */
export const PICKED_AS_OF = 8;
