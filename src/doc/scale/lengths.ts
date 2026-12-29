/**
 * The whole drawing made larger or smaller.
 * Every length in the document times one factor, so it's drawn as before at another size.
 * Nothing is resized by its transform, so a stroke of 4 px drawn twice as large says 8 px.
 */

const LENGTHS_OF_BOTH = [
	"transform.x",
	"transform.y",
	// Only of the effects whose amount is a distance (`isAmountInPx`).
	"effects.*.amount",
	"effects.*.waveLength",
	"follow.offset.*",
	"follow.trail.length",
	"follow.trail.width",
	"follow.trail.glowRadius",
];

export const LENGTHS = {
	shape: [
		...LENGTHS_OF_BOTH,
		"points.*.x",
		"points.*.y",
		"points.*.cornerRadius",
		"edges.*.handleA.*",
		"edges.*.handleB.*",
		"edges.*.width",
		"text.size",
		"text.boxWidth",
		"text.onPath.curves.*.*.*",
		"text.onPath.width",
		"text.onPath.letters.*.*",
		"cornerRadius",
		"stroke.width",
		"stroke.dashLength",
		"stroke.dashGap",
		"stroke.dashOffset",
		"glow.radius",
		"dots.size",
		"facets.lightReach",
		"light.reach",
		"stamps.spacing",
		"stamps.offset",
		"stamps.scatter",
		"origin.*",
	],
	group: [
		...LENGTHS_OF_BOTH,
		"pattern.box.minX",
		"pattern.box.minY",
		"pattern.box.maxX",
		"pattern.box.maxY",
		"pattern.size",
		"pattern.lineWidth",
		"pattern.margin",
		"pattern.borders.*.width",
		"pattern.borders.*.offset",
		"pattern.heat.glowReach",
		"pattern.heat.grounds.*.cellSize",
		"pattern.heat.specks.*.size",
		"pattern.dither.glowReach",
		"pattern.lightBars.grainSize",
		"pattern.carved.paperSize",
		"pattern.glassLights.grainSize",
		"pattern.ascii.glowReach",
		"pattern.ridgelines.glowReach",
		"pattern.oneLine.glows.*.reach",
	],
	paint: ["place.*", "unit", "edgeReach", "dotSpacing", "lineSpacing", "lineWidth", "grainSize"],
	document: ["width", "height", "background.patternSize", "background.patternLineWidth"],
	guide: ["position"],
};
