import type { TPatternKind } from "#/doc/patterns/kinds/kindTypes";

/**
 * The patterns a gradient can be seen through as they are, by their kind.
 * A gradient holds just that, where one of someone's own is held as its whole link.
 */
export const GRADIENT_PATTERNS: { id: TPatternKind; name: string }[] = [
	{ id: "hexagons", name: "Hexagons" },
	{ id: "shards", name: "Shards" },
	{ id: "penrose", name: "Penrose" },
	{ id: "cubes", name: "Cubes" },
	{ id: "triangles", name: "Triangles" },
	{ id: "arches", name: "Arches" },
	{ id: "splinters", name: "Splinters" },
	{ id: "waves", name: "Waves" },
	{ id: "quilt", name: "Quilt" },
	{ id: "peaks", name: "Peaks" },
	{ id: "squares", name: "Squares" },
	{ id: "rays", name: "Rays" },
	{ id: "chevrons", name: "Chevrons" },
	{ id: "scales", name: "Scales" },
	{ id: "stripes", name: "Stripes" },
	{ id: "opArt", name: "Op art" },
	{ id: "herringbone", name: "Herringbone" },
	{ id: "isometricCity", name: "Isometric city" },
	{ id: "bricks", name: "Bricks" },
	{ id: "cells", name: "Cells" },
	{ id: "turing", name: "Turing" },
	{ id: "ridgelines", name: "Ridgelines" },
	{ id: "coral", name: "Coral" },
	{ id: "steps", name: "Steps" },
	{ id: "botanical", name: "Botanical" },
	{ id: "oneLine", name: "One line" },
	{ id: "engraving", name: "Engraving" },
	{ id: "map", name: "Map" },
	{ id: "contours", name: "Contours" },
	{ id: "spectrogram", name: "Spectrogram" },
	{ id: "circuitBoard", name: "Circuit board" },
	{ id: "guilloche", name: "Guilloche" },
	{ id: "splitColor", name: "Split color" },
	{ id: "flow", name: "Flow" },
	{ id: "pixelLand", name: "Pixel land" },
];
