import type { z } from "zod";

import { clamp, round } from "#/lib/math";

import { pointOfProperty, settingPathOf, surfaceOfProperty } from "./animatable";
import { EFFECTS } from "./effects";
import {
	DOCUMENT_ID,
	DocSchema,
	PaintSchema,
	StrokePaintSchema,
	type TDoc,
	type TTrack,
} from "./schema";
import { numbersIn } from "./schemaWalk";

/**
 * The whole drawing made larger or smaller: every length in the document (positions, stroke
 * widths, glows, dashes, the cells of a pattern, what keyframes hold) times one factor, so
 * it's drawn as before at another size. Nothing is resized by its transform, so a stroke of
 * 4 px drawn twice as large says 8 px.
 *
 * Which of the schema's numbers are lengths can't be read off the schema, so they're listed
 * here, by path (`*` for any item of a list). A number added to the schema goes in one of the
 * two lists, `LENGTHS` or `NOT_LENGTHS`, or the test beside this file fails.
 */

/** A shape's and a group's alike. */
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
		"pattern.ridgelines.glowReach",
		"pattern.oneLine.glows.*.reach",
	],
	paint: ["edgeReach", "dotSpacing", "lineSpacing", "lineWidth", "grainSize"],
	document: ["width", "height", "background.patternSize", "background.patternLineWidth"],
	guide: ["position"],
};

const NOT_LENGTHS_OF_BOTH = [
	"opacity",
	"transform.rotation",
	"transform.scaleX",
	"transform.scaleY",
	"effects.*.cycleCount",
	"effects.*.phase",
	"effects.*.angle",
	"follow.lapCount",
	"follow.startShare",
	"follow.easeCurve.*",
];

/**
 * A finish's numbers, on a pattern's settings and on the sheet they're drawn from: every length is
 * a share of the picture's size, so it grows with it by itself.
 */
const FINISH_NUMBERS = [
	"strength",
	"size",
	"balance",
	"seed",
	"shift",
	"plates.*.x",
	"plates.*.y",
	"plates.*.turn",
	"reach",
	"from",
	"shade",
	"textureSize",
	"lamps.*.x",
	"lamps.*.y",
	"lamps.*.reach",
	"lamps.*.turn",
	"lamps.*.strength",
	"amount",
	"patchiness",
	"edges",
	"columns",
	"rows",
	"wear",
	"creases.*.x",
	"creases.*.y",
	"creases.*.turn",
	"creases.*.strength",
];
const finishNumbersIn = (list: string) => FINISH_NUMBERS.map((path) => `${list}.*.${path}`);

/** The schema's other numbers: shares, angles, counts, strengths and times. */
export const NOT_LENGTHS = {
	shape: [
		...NOT_LENGTHS_OF_BOTH,
		...finishNumbersIn("finish.finishes"),
		// Both of these are multiples of the text's size.
		"text.letterSpacing",
		"text.lineHeight",
		"text.onPath.offset",
		"stroke.trimStart",
		"stroke.trimEnd",
		"stroke.widthProfile.*.*",
		"points.*.widthShare",
		"glow.strength",
		"facets.lightAngle",
		"facets.contrast",
		"facets.variation",
		"facets.lightTint",
		"facets.focus",
		"facets.detail",
		"light.strength",
		"light.cone.angle",
		"light.cone.width",
		"light.cone.softness",
		"light.cone.beam",
		"stamps.count",
		// A multiple of what's stamped.
		"stamps.size",
		"stamps.flowLaps",
		"stamps.sizeVariation",
		"stamps.turnVariation",
		"stamps.turn",
		"stamps.seed",
		"hueShift",
		"symmetry.copyCount",
	],
	group: [
		...NOT_LENGTHS_OF_BOTH,
		...finishNumbersIn("pattern.finishes"),
		"pattern.crop.zoom",
		"pattern.crop.x",
		"pattern.crop.y",
		"pattern.crop.rotation",
		"pattern.stray",
		"pattern.count",
		"pattern.height",
		"pattern.angle",
		"pattern.center.*",
		"pattern.twist",
		"pattern.cellGap",
		"pattern.seed",
		"pattern.colorShares.*",
		"pattern.shadeStrength",
		"pattern.lineOpacity",
		"pattern.heavyLineEvery",
		"pattern.lineGapScale",
		"pattern.lineDashScale",
		"pattern.lineDashOffset",
		"pattern.colorOffset",
		"pattern.fieldShift",
		"pattern.fieldShiftReach",
		"pattern.flowShift",
		// A kind's own settings, all but those measured in px (`isInPx` in patternOwnSettings.ts).
		"pattern.heat.pathCount",
		"pattern.heat.bundling",
		"pattern.heat.linger",
		"pattern.heat.strayShare",
		"pattern.heat.reach",
		"pattern.heat.exposure",
		"pattern.heat.contrast",
		"pattern.heat.swell",
		"pattern.heat.glowStrength",
		"pattern.heat.grounds.*.strength",
		"pattern.heat.grounds.*.steps",
		"pattern.heat.grounds.*.cellGap",
		"pattern.heat.specks.*.count",
		"pattern.heat.specks.*.variation",
		"pattern.heat.specks.*.spread",
		"pattern.heat.specks.*.twinkle",
		"pattern.heat.pulseStrength",
		"pattern.heat.pulseCount",
		"pattern.heat.points.*.x",
		"pattern.heat.points.*.y",
		"pattern.heat.points.*.pull",
		"pattern.heat.connections.*.bend",
		"pattern.heat.connections.*.waveCount",
		"pattern.heat.connections.*.pathCount",
		"pattern.heat.connections.*.fan",
		"pattern.heat.connections.*.pulseStrength",
		"pattern.heat.connections.*.pulseCount",
		"pattern.heat.connections.*.pulseSpeed",
		"pattern.heat.connections.*.sway",
		"pattern.dither.strength",
		"pattern.dither.scale",
		"pattern.dither.brightness",
		"pattern.dither.contrast",
		"pattern.dither.warp",
		"pattern.dither.edgeFade",
		"pattern.dither.shrink",
		"pattern.dither.glitch",
		"pattern.dither.glowStrength",
		"pattern.nuIndustrial.fullness",
		"pattern.nuIndustrial.accentShare",
		"pattern.nuIndustrial.markKinds",
		"pattern.nuIndustrial.iconShare",
		"pattern.nuIndustrial.codeShare",
		"pattern.nuIndustrial.gaugeShare",
		"pattern.nuIndustrial.textureShare",
		"pattern.nuIndustrial.letteringShare",
		"pattern.nuIndustrial.finePrint",
		"pattern.nuIndustrial.cornerSize",
		"pattern.nuIndustrial.heroes.*.take",
		"pattern.nuIndustrial.heroes.*.size",
		"pattern.nuIndustrial.heroes.*.x",
		"pattern.nuIndustrial.heroes.*.y",
		"pattern.nuIndustrial.heroes.*.turn",
		"pattern.nuIndustrial.heroes.*.grooveDepth",
		"pattern.nuIndustrial.grids.*.step",
		"pattern.nuIndustrial.grids.*.size",
		"pattern.nuIndustrial.grids.*.strength",
		"pattern.sashiko.stitchLength",
		"pattern.sashiko.stitchGap",
		"pattern.sashiko.meetingGap",
		"pattern.sashiko.strandCount",
		"pattern.sashiko.lengthVariation",
		"pattern.sashiko.wobble",
		"pattern.sashiko.slack",
		"pattern.sashiko.relief",
		"pattern.sashiko.patchCount",
		"pattern.sashiko.patchVariation",
		"pattern.sashiko.crookedness",
		"pattern.sashiko.motifCount",
		"pattern.sashiko.motifs.*.share",
		"pattern.sashiko.motifs.*.scale",
		"pattern.sashiko.motifs.*.turn",
		"pattern.sashiko.turnedShare",
		"pattern.sashiko.seams.*.inset",
		"pattern.sashiko.seams.*.stitchScale",
		"pattern.sashiko.seams.*.threadOffset",
		"pattern.sashiko.hems.*.rowCount",
		"pattern.sashiko.hems.*.inset",
		"pattern.sashiko.hems.*.spacing",
		"pattern.sashiko.hems.*.stitchScale",
		"pattern.sashiko.hems.*.threadOffset",
		"pattern.sashiko.mends.*.count",
		"pattern.sashiko.mends.*.size",
		"pattern.sashiko.mends.*.frayLength",
		"pattern.sashiko.shadeVariation",
		"pattern.sashiko.accentShare",
		"pattern.sashiko.stripes.*.share",
		"pattern.sashiko.stripes.*.spacing",
		"pattern.sashiko.stripes.*.thickness",
		"pattern.sashiko.weaveStrength",
		"pattern.sashiko.fadeStrength",
		"pattern.sashiko.chalkStrength",
		"pattern.sashiko.unpickedShare",
		"pattern.city.places.*.x",
		"pattern.city.places.*.y",
		"pattern.city.places.*.height",
		"pattern.city.places.*.reach",
		"pattern.city.fullness",
		"pattern.city.blockSize",
		"pattern.city.streetWidth",
		"pattern.city.tilt",
		"pattern.city.detail",
		"pattern.city.greenery",
		"pattern.city.hour",
		"pattern.city.trees.*.share",
		"pattern.city.trees.*.size",
		"pattern.city.traffic.*.amount",
		"pattern.city.lights.*.amount",
		"pattern.city.clouds.*.amount",
		"pattern.city.clouds.*.size",
		"pattern.city.colorSets.*.share",
		"pattern.city.shadowStrength",
		"pattern.city.contrast",
		"pattern.opArt.overallStrength",
		"pattern.opArt.inkShare",
		"pattern.opArt.warps.*.x",
		"pattern.opArt.warps.*.y",
		"pattern.opArt.warps.*.size",
		"pattern.opArt.warps.*.strength",
		"pattern.opArt.warps.*.rim",
		"pattern.opArt.warps.*.angle",
		"pattern.opArt.warps.*.waveCount",
		"pattern.opArt.warps.*.waveShift",
		"pattern.opArt.warps.*.accentStrength",
		"pattern.opArt.warps.*.tone",
		"pattern.opArt.tunnels.*.x",
		"pattern.opArt.tunnels.*.y",
		"pattern.opArt.tunnels.*.twist",
		"pattern.opArt.tunnels.*.accentStrength",
		"pattern.opArt.tunnels.*.tone",
		"pattern.opArt.lights.*.angle",
		"pattern.opArt.lights.*.strength",
		"pattern.guilloche.fields.*.density",
		"pattern.guilloche.fields.*.loop",
		"pattern.guilloche.fields.*.lineScale",
		"pattern.guilloche.fields.*.strength",
		"pattern.guilloche.fields.*.inks.*.tone",
		"pattern.guilloche.fields.*.rings.*.inner.at",
		"pattern.guilloche.fields.*.rings.*.inner.waves.*.count",
		"pattern.guilloche.fields.*.rings.*.inner.waves.*.depth",
		"pattern.guilloche.fields.*.rings.*.inner.waves.*.shift",
		"pattern.guilloche.fields.*.rings.*.inner.waves.*.tip",
		"pattern.guilloche.fields.*.rings.*.outer.at",
		"pattern.guilloche.fields.*.rings.*.outer.waves.*.count",
		"pattern.guilloche.fields.*.rings.*.outer.waves.*.depth",
		"pattern.guilloche.fields.*.rings.*.outer.waves.*.shift",
		"pattern.guilloche.fields.*.rings.*.outer.waves.*.tip",
		"pattern.guilloche.fields.*.rings.*.weaves.*.waveCount",
		"pattern.guilloche.fields.*.rings.*.weaves.*.depth",
		"pattern.guilloche.fields.*.rings.*.weaves.*.step",
		"pattern.guilloche.fields.*.rings.*.weaves.*.run",
		"pattern.guilloche.fields.*.rings.*.weaves.*.density",
		"pattern.guilloche.fields.*.rings.*.weaves.*.loop",
		"pattern.guilloche.fields.*.rings.*.weaves.*.shift",
		"pattern.guilloche.fields.*.rings.*.weaves.*.lineScale",
		"pattern.guilloche.fields.*.rings.*.weaves.*.inks.*.tone",
		"pattern.guilloche.fields.*.rings.*.pace",
		"pattern.guilloche.fields.*.rings.*.inks.*.tone",
		"pattern.guilloche.fields.*.angle",
		"pattern.guilloche.fields.*.waveLength",
		"pattern.guilloche.fields.*.depth",
		"pattern.guilloche.ribbons.*.density",
		"pattern.guilloche.ribbons.*.loop",
		"pattern.guilloche.ribbons.*.lineScale",
		"pattern.guilloche.ribbons.*.strength",
		"pattern.guilloche.ribbons.*.inks.*.tone",
		"pattern.guilloche.ribbons.*.rings.*.inner.at",
		"pattern.guilloche.ribbons.*.rings.*.inner.waves.*.count",
		"pattern.guilloche.ribbons.*.rings.*.inner.waves.*.depth",
		"pattern.guilloche.ribbons.*.rings.*.inner.waves.*.shift",
		"pattern.guilloche.ribbons.*.rings.*.inner.waves.*.tip",
		"pattern.guilloche.ribbons.*.rings.*.outer.at",
		"pattern.guilloche.ribbons.*.rings.*.outer.waves.*.count",
		"pattern.guilloche.ribbons.*.rings.*.outer.waves.*.depth",
		"pattern.guilloche.ribbons.*.rings.*.outer.waves.*.shift",
		"pattern.guilloche.ribbons.*.rings.*.outer.waves.*.tip",
		"pattern.guilloche.ribbons.*.rings.*.weaves.*.waveCount",
		"pattern.guilloche.ribbons.*.rings.*.weaves.*.depth",
		"pattern.guilloche.ribbons.*.rings.*.weaves.*.step",
		"pattern.guilloche.ribbons.*.rings.*.weaves.*.run",
		"pattern.guilloche.ribbons.*.rings.*.weaves.*.density",
		"pattern.guilloche.ribbons.*.rings.*.weaves.*.loop",
		"pattern.guilloche.ribbons.*.rings.*.weaves.*.shift",
		"pattern.guilloche.ribbons.*.rings.*.weaves.*.lineScale",
		"pattern.guilloche.ribbons.*.rings.*.weaves.*.inks.*.tone",
		"pattern.guilloche.ribbons.*.rings.*.pace",
		"pattern.guilloche.ribbons.*.rings.*.inks.*.tone",
		"pattern.guilloche.ribbons.*.width",
		"pattern.guilloche.ribbons.*.waveLength",
		"pattern.guilloche.ribbons.*.points.*.x",
		"pattern.guilloche.ribbons.*.points.*.y",
		"pattern.guilloche.rosettes.*.density",
		"pattern.guilloche.rosettes.*.loop",
		"pattern.guilloche.rosettes.*.lineScale",
		"pattern.guilloche.rosettes.*.strength",
		"pattern.guilloche.rosettes.*.inks.*.tone",
		"pattern.guilloche.rosettes.*.rings.*.inner.at",
		"pattern.guilloche.rosettes.*.rings.*.inner.waves.*.count",
		"pattern.guilloche.rosettes.*.rings.*.inner.waves.*.depth",
		"pattern.guilloche.rosettes.*.rings.*.inner.waves.*.shift",
		"pattern.guilloche.rosettes.*.rings.*.inner.waves.*.tip",
		"pattern.guilloche.rosettes.*.rings.*.outer.at",
		"pattern.guilloche.rosettes.*.rings.*.outer.waves.*.count",
		"pattern.guilloche.rosettes.*.rings.*.outer.waves.*.depth",
		"pattern.guilloche.rosettes.*.rings.*.outer.waves.*.shift",
		"pattern.guilloche.rosettes.*.rings.*.outer.waves.*.tip",
		"pattern.guilloche.rosettes.*.rings.*.weaves.*.waveCount",
		"pattern.guilloche.rosettes.*.rings.*.weaves.*.depth",
		"pattern.guilloche.rosettes.*.rings.*.weaves.*.step",
		"pattern.guilloche.rosettes.*.rings.*.weaves.*.run",
		"pattern.guilloche.rosettes.*.rings.*.weaves.*.density",
		"pattern.guilloche.rosettes.*.rings.*.weaves.*.loop",
		"pattern.guilloche.rosettes.*.rings.*.weaves.*.shift",
		"pattern.guilloche.rosettes.*.rings.*.weaves.*.lineScale",
		"pattern.guilloche.rosettes.*.rings.*.weaves.*.inks.*.tone",
		"pattern.guilloche.rosettes.*.rings.*.pace",
		"pattern.guilloche.rosettes.*.rings.*.inks.*.tone",
		"pattern.guilloche.rosettes.*.x",
		"pattern.guilloche.rosettes.*.y",
		"pattern.guilloche.rosettes.*.size",
		"pattern.guilloche.rosettes.*.stretch",
		"pattern.guilloche.rosettes.*.turn",
		"pattern.guilloche.rosettes.*.petalCount",
		"pattern.guilloche.rosettes.*.petalDepth",
		"pattern.guilloche.rosettes.*.hole",
		"pattern.guilloche.borders.*.density",
		"pattern.guilloche.borders.*.loop",
		"pattern.guilloche.borders.*.lineScale",
		"pattern.guilloche.borders.*.strength",
		"pattern.guilloche.borders.*.inks.*.tone",
		"pattern.guilloche.borders.*.rings.*.inner.at",
		"pattern.guilloche.borders.*.rings.*.inner.waves.*.count",
		"pattern.guilloche.borders.*.rings.*.inner.waves.*.depth",
		"pattern.guilloche.borders.*.rings.*.inner.waves.*.shift",
		"pattern.guilloche.borders.*.rings.*.inner.waves.*.tip",
		"pattern.guilloche.borders.*.rings.*.outer.at",
		"pattern.guilloche.borders.*.rings.*.outer.waves.*.count",
		"pattern.guilloche.borders.*.rings.*.outer.waves.*.depth",
		"pattern.guilloche.borders.*.rings.*.outer.waves.*.shift",
		"pattern.guilloche.borders.*.rings.*.outer.waves.*.tip",
		"pattern.guilloche.borders.*.rings.*.weaves.*.waveCount",
		"pattern.guilloche.borders.*.rings.*.weaves.*.depth",
		"pattern.guilloche.borders.*.rings.*.weaves.*.step",
		"pattern.guilloche.borders.*.rings.*.weaves.*.run",
		"pattern.guilloche.borders.*.rings.*.weaves.*.density",
		"pattern.guilloche.borders.*.rings.*.weaves.*.loop",
		"pattern.guilloche.borders.*.rings.*.weaves.*.shift",
		"pattern.guilloche.borders.*.rings.*.weaves.*.lineScale",
		"pattern.guilloche.borders.*.rings.*.weaves.*.inks.*.tone",
		"pattern.guilloche.borders.*.rings.*.pace",
		"pattern.guilloche.borders.*.rings.*.inks.*.tone",
		"pattern.guilloche.borders.*.width",
		"pattern.guilloche.borders.*.waveLength",
		"pattern.guilloche.borders.*.inset",
		"pattern.guilloche.borders.*.cornerRoundness",
		"pattern.guilloche.swell",
		"pattern.guilloche.relief",
		"pattern.guilloche.shines.*.strength",
		"pattern.guilloche.shines.*.width",
		"pattern.guilloche.shines.*.angle",
		"pattern.guilloche.shines.*.place",
		"pattern.botanical.breeze",
		"pattern.botanical.detail",
		"pattern.botanical.fullness",
		"pattern.botanical.growth",
		"pattern.botanical.overlap",
		"pattern.botanical.plants.*.arch",
		"pattern.botanical.plants.*.sizeScale",
		"pattern.botanical.plants.*.tipX",
		"pattern.botanical.plants.*.tipY",
		"pattern.botanical.plants.*.x",
		"pattern.botanical.plants.*.y",
		"pattern.botanical.shadows.*.fullness",
		"pattern.botanical.shadows.*.sizeScale",
		"pattern.botanical.shadows.*.strength",
		"pattern.botanical.species.*.arch",
		"pattern.botanical.species.*.berries.*.berryCount",
		"pattern.botanical.species.*.berries.*.colorNumber",
		"pattern.botanical.species.*.berries.*.share",
		"pattern.botanical.species.*.berries.*.sizeScale",
		"pattern.botanical.species.*.flowers.*.heartColorNumber",
		"pattern.botanical.species.*.flowers.*.closedShare",
		"pattern.botanical.species.*.flowers.*.cup",
		"pattern.botanical.species.*.flowers.*.heartSize",
		"pattern.botanical.species.*.flowers.*.petals.*.colorNumber",
		"pattern.botanical.species.*.flowers.*.petals.*.footColorNumber",
		"pattern.botanical.species.*.flowers.*.petals.*.footReach",
		"pattern.botanical.species.*.flowers.*.petals.*.petalCount",
		"pattern.botanical.species.*.flowers.*.petals.*.reach",
		"pattern.botanical.species.*.flowers.*.petals.*.turn",
		"pattern.botanical.species.*.flowers.*.petals.*.width",
		"pattern.botanical.species.*.flowers.*.share",
		"pattern.botanical.species.*.flowers.*.sizeScale",
		"pattern.botanical.species.*.flowers.*.stamenCount",
		"pattern.botanical.species.*.flowers.*.tilt",
		"pattern.botanical.species.*.leafAngle",
		"pattern.botanical.species.*.leafSpacing",
		"pattern.botanical.species.*.leaves.*.arch",
		"pattern.botanical.species.*.leaves.*.backColorNumber",
		"pattern.botanical.species.*.leaves.*.belly",
		"pattern.botanical.species.*.leaves.*.colorNumber",
		"pattern.botanical.species.*.leaves.*.cutDepth",
		"pattern.botanical.species.*.leaves.*.fold",
		"pattern.botanical.species.*.leaves.*.partCount",
		"pattern.botanical.species.*.leaves.*.shadeColorNumber",
		"pattern.botanical.species.*.leaves.*.share",
		"pattern.botanical.species.*.leaves.*.sharpness",
		"pattern.botanical.species.*.leaves.*.sizeScale",
		"pattern.botanical.species.*.leaves.*.teeth",
		"pattern.botanical.species.*.leaves.*.tip",
		"pattern.botanical.species.*.leaves.*.width",
		"pattern.botanical.species.*.share",
		"pattern.botanical.species.*.stemColorNumber",
		"pattern.botanical.species.*.stemThickness",
		"pattern.botanical.species.*.tendrils.*.colorNumber",
		"pattern.botanical.species.*.tendrils.*.share",
		"pattern.botanical.species.*.tendrils.*.sizeScale",
		"pattern.botanical.species.*.tendrils.*.turns",
		"pattern.engraving.forms.*.x",
		"pattern.engraving.forms.*.y",
		"pattern.engraving.forms.*.size",
		"pattern.engraving.forms.*.turn",
		"pattern.engraving.forms.*.tilt",
		"pattern.engraving.forms.*.links",
		"pattern.engraving.forms.*.flatness",
		"pattern.engraving.forms.*.darkness",
		"pattern.engraving.forms.*.tone",
		"pattern.engraving.lights.*.x",
		"pattern.engraving.lights.*.y",
		"pattern.engraving.lights.*.height",
		"pattern.engraving.lights.*.strength",
		"pattern.engraving.lights.*.rayStrength",
		"pattern.engraving.hatches.*.angle",
		"pattern.engraving.hatches.*.spacing",
		"pattern.engraving.hatches.*.weight",
		"pattern.engraving.hatches.*.startsAt",
		"pattern.engraving.hatches.*.tone",
		"pattern.engraving.hatches.*.shiftX",
		"pattern.engraving.hatches.*.shiftY",
		"pattern.engraving.folds.*.angle",
		"pattern.engraving.folds.*.size",
		"pattern.engraving.folds.*.depth",
		"pattern.engraving.folds.*.wander",
		"pattern.engraving.bend",
		"pattern.engraving.lineStrength",
		"pattern.engraving.contrast",
		"pattern.engraving.brightness",
		"pattern.engraving.shadowStrength",
		"pattern.engraving.outlineStrength",
		"pattern.engraving.flicks",
		"pattern.engraving.handStrength",
		"pattern.engraving.horizon",
		"pattern.spectrogram.voices.*.x",
		"pattern.spectrogram.voices.*.y",
		"pattern.spectrogram.voices.*.length",
		"pattern.spectrogram.voices.*.bend",
		"pattern.spectrogram.voices.*.wobble",
		"pattern.spectrogram.voices.*.wobblePace",
		"pattern.spectrogram.voices.*.echoes",
		"pattern.spectrogram.voices.*.echoFade",
		"pattern.spectrogram.voices.*.resonance",
		"pattern.spectrogram.voices.*.breath",
		"pattern.spectrogram.voices.*.reach",
		"pattern.spectrogram.voices.*.repeats",
		"pattern.spectrogram.voices.*.repeatGap",
		"pattern.spectrogram.voices.*.thickness",
		"pattern.spectrogram.voices.*.strength",
		"pattern.spectrogram.sweeps.*.at",
		"pattern.spectrogram.sweeps.*.fade",
		"pattern.spectrogram.sweeps.*.strength",
		"pattern.spectrogram.roundSize",
		"pattern.spectrogram.holeSize",
		"pattern.spectrogram.laneCount",
		"pattern.spectrogram.pitchStretch",
		"pattern.spectrogram.cellStretch",
		"pattern.spectrogram.colorSteps",
		"pattern.spectrogram.contrast",
		"pattern.spectrogram.brightness",
		"pattern.spectrogram.glowStrength",
		"pattern.spectrogram.frayStrength",
		"pattern.spectrogram.tailLength",
		"pattern.spectrogram.noiseStrength",
		"pattern.ridgelines.spread",
		"pattern.ridgelines.likeness",
		"pattern.ridgelines.sharpness",
		"pattern.ridgelines.tremble",
		"pattern.ridgelines.depth",
		"pattern.ridgelines.winding",
		"pattern.ridgelines.horizonCurve",
		"pattern.ridgelines.roomAbove",
		"pattern.ridgelines.roomBelow",
		"pattern.ridgelines.roomBeside",
		"pattern.ridgelines.widthGrowth",
		"pattern.ridgelines.backWidth",
		"pattern.ridgelines.waveDrift",
		"pattern.ridgelines.inStepAt",
		"pattern.ridgelines.waves.*.height",
		"pattern.ridgelines.waves.*.length",
		"pattern.ridgelines.waves.*.turns",
		"pattern.ridgelines.waves.*.place",
		"pattern.ridgelines.waves.*.x",
		"pattern.ridgelines.waves.*.y",
		"pattern.ridgelines.waves.*.width",
		"pattern.ridgelines.waves.*.depth",
		"pattern.ridgelines.waves.*.angle",
		"pattern.ridgelines.rims.*.width",
		"pattern.ridgelines.rims.*.offset",
		"pattern.ridgelines.rims.*.drop",
		"pattern.ridgelines.rims.*.tone",
		"pattern.ridgelines.rims.*.opacity",
		"pattern.ridgelines.crossLineCount",
		"pattern.ridgelines.peakLine",
		"pattern.ridgelines.peakBands.*.from",
		"pattern.ridgelines.peakBands.*.tone",
		"pattern.ridgelines.haze",
		"pattern.ridgelines.lights.*.strength",
		"pattern.ridgelines.lights.*.tint",
		"pattern.ridgelines.lights.*.tone",
		"pattern.ridgelines.skyLight",
		"pattern.ridgelines.glowStrength",
		"pattern.ridgelines.landforms.*.x",
		"pattern.ridgelines.landforms.*.y",
		"pattern.ridgelines.landforms.*.height",
		"pattern.ridgelines.landforms.*.width",
		"pattern.ridgelines.landforms.*.waveShare",
		"pattern.ridgelines.landShift",
		"pattern.ridgelines.orbs.*.angle",
		"pattern.ridgelines.orbs.*.size",
		"pattern.ridgelines.orbs.*.x",
		"pattern.ridgelines.orbs.*.y",
		"pattern.ridgelines.orbs.*.tone",
		"pattern.ridgelines.orbs.*.fillOpacity",
		"pattern.ridgelines.orbs.*.separation",
		"pattern.ridgelines.orbs.*.shine",
		"pattern.ridgelines.orbs.*.halo",
		"pattern.ridgelines.orbs.*.slopeLight",
		...[
			"hour",
			"dayShift",
			"horizon",
			"mist",
			"snowCover",
			"falls.*.amount",
			"starAmount",
			"growth",
			"waterStir",
			"clearness",
			"cloudDecks.*.cover",
			"cloudDecks.*.layering",
			"things.*.x",
			"things.*.y",
			"things.*.size",
			"things.*.count",
			"things.*.people",
			"things.*.moss",
			"things.*.flowers.*.amount",
			"things.*.growth",
			"things.*.snowCover",
			"things.*.roughness",
		].map((one) => `pattern.pixelLand.${one}`),
		"pattern.weave.overCount",
		"pattern.weave.underCount",
		"pattern.weave.twillStep",
		"pattern.weave.turnEvery",
		...[
			"overCount",
			"underCount",
			"twillStep",
			"turnEvery",
			"strandCount",
			"spacing",
			"offset",
		].map((one) => `pattern.weave.areas.*.${one}`),
		...["warpStripes", "weftStripes"].flatMap((list) =>
			[
				"strandCount",
				"colorNumber",
				"widthScale",
				"finish.roundness",
				"finish.gloss",
				"finish.fiberCount",
			].map((one) => `pattern.weave.${list}.*.${one}`),
		),
		"pattern.weave.warpRun",
		"pattern.weave.weftRun",
		"pattern.weave.weftScale",
		"pattern.weave.endRoundness",
		"pattern.weave.depth",
		"pattern.weave.depthReach",
		"pattern.weave.roundness",
		"pattern.weave.gloss",
		"pattern.weave.fiberCount",
		"pattern.weave.finishes.*.share",
		"pattern.weave.finishes.*.roundness",
		"pattern.weave.finishes.*.gloss",
		"pattern.weave.finishes.*.fiberCount",
		"pattern.weave.finishes.*.endRoundness",
		"pattern.weave.finishes.*.widthShare",
		"pattern.weave.finishes.*.stray",
		"pattern.weave.streaks.*.share",
		"pattern.weave.streaks.*.length",
		"pattern.weave.streaks.*.spacing",
		"pattern.weave.streaks.*.softness",
		"pattern.weave.streaks.*.speed",
		"pattern.weave.shines.*.strength",
		"pattern.weave.shines.*.width",
		"pattern.weave.shines.*.angle",
		"pattern.weave.shines.*.place",
		"pattern.oneLine.thickness",
		"pattern.oneLine.roundness",
		"pattern.oneLine.zigzag",
		"pattern.oneLine.inset",
		"pattern.oneLine.sways.*.strength",
		"pattern.oneLine.sways.*.scale",
		"pattern.oneLine.evenWidth",
		"pattern.oneLine.nib",
		"pattern.oneLine.swells.*.strength",
		"pattern.oneLine.swells.*.spacing",
		"pattern.oneLine.colorRuns",
		"pattern.oneLine.pulses.*.strength",
		"pattern.oneLine.pulses.*.count",
		"pattern.oneLine.pulses.*.length",
		"pattern.oneLine.pulses.*.speed",
		"pattern.oneLine.drawnShare",
		"pattern.oneLine.drawShift",
		"pattern.oneLine.endDots.*.size",
		"pattern.oneLine.glows.*.strength",
		"pattern.oneLine.focuses.*.x",
		"pattern.oneLine.focuses.*.y",
		"pattern.oneLine.focuses.*.size",
		"pattern.oneLine.focuses.*.turn",
		"pattern.oneLine.focuses.*.softness",
		"pattern.oneLine.focuses.*.detail",
		"pattern.oneLine.focuses.*.pull",
		"pattern.oneLine.focuses.*.swell",
		"pattern.oneLine.companions.*.width",
		"pattern.oneLine.companions.*.strength",
	],
	// Where a gradient lies is in shares of the box it's laid across.
	paint: [
		"stops.*.offset",
		"gradientAngle",
		"gradientLine.*.*",
		"perSurface.variation",
		"gradientCenter.*",
		"gradientRadius",
		"gradientTurns",
		"dotSizeShare",
		"dotSizeShareAtEnd",
		"fadeAngle",
		"gridAngle",
		"hatchAngle",
		"grainStrength",
		"grainSeed",
	],
	document: [
		"animation.duration",
		"animation.framesPerSecond",
		"animation.readyMotions.*.amount",
		"animation.readyMotions.*.length",
		"animation.readyMotions.*.startTime",
		"animation.tracks.*.keys.*.time",
		"animation.tracks.*.keys.*.easeCurve.*",
		// What a keyframe holds is measured as its track's setting is: `scaledTrack()`.
		"animation.tracks.*.keys.*.value",
		"animation.tracks.*.keys.*.value.*",
	],
	guide: [],
};

/** Where the parts that have lists of their own are in the document. */
export const PART_PATHS = { shape: "shapes.*", group: "groups.*", guide: "guides.*" };

const PAINT = "paint";
const PAINT_ROOTS = new Map<z.ZodType, string>([
	[PaintSchema, PAINT],
	[StrokePaintSchema, PAINT],
]);

const under = (parent: string, paths: string[]) => paths.map((path) => `${parent}.${path}`);

const DOC_NUMBERS = numbersIn(DocSchema, PAINT_ROOTS);
const RANGES = new Map([...DOC_NUMBERS.numbers, ...numbersIn(PaintSchema, PAINT_ROOTS).numbers]);

const LENGTH_PATHS = new Set([
	...under(PART_PATHS.shape, LENGTHS.shape),
	...under(PART_PATHS.group, LENGTHS.group),
	...under(PART_PATHS.guide, LENGTHS.guide),
	...under(PAINT, LENGTHS.paint),
	...LENGTHS.document,
]);

/** Every path on the way to a length or a paint, so whatever leads to neither is left untouched. */
const LEADS = new Set(
	[...LENGTH_PATHS, ...DOC_NUMBERS.rootsAt.keys()].flatMap((path) => {
		const segments = path.split(".");
		return segments.map((_, i) => segments.slice(0, i + 1).join("."));
	}),
);

const PX_EFFECTS = new Set<string>(
	EFFECTS.filter((info) => info.isAmountInPx).map((info) => info.kind),
);

const EFFECT_AMOUNT = /(^|\.)effects\.\*\.amount$/;

/** What `scaleDoc()` gives: the document, and the lengths that couldn't go as far as asked. */
export interface IScaledDoc {
	doc: TDoc;
	/** Paths of settings in use that stopped at the end of their range (`shapes.*.stroke.width`). */
	limited: Set<string>;
}

interface IPass {
	by: number;
	limited: Set<string>;
}

/** Kept to a ten-thousandth of a px, so scaling there and back doesn't fill the file with digits. */
const scaledLength = (value: number, path: string, isInUse: boolean, pass: IPass) => {
	const wanted = round(value * pass.by, 4);
	const { min, max } = RANGES.get(path) ?? {
		min: Number.NEGATIVE_INFINITY,
		max: Number.POSITIVE_INFINITY,
	};
	const fits = clamp(wanted, min, max);
	if (isInUse && fits !== wanted) {
		pass.limited.add(path);
	}
	return fits;
};

/** Whether a group of settings is switched off, so where its lengths end up shows nowhere. */
const isOff = (value: object) =>
	("enabled" in value && value.enabled === false) ||
	("pattern" in value && value.pattern === "none");

/** A value of the document with every length in it scaled; the very same one when it holds none. */
const scaled = <T>(value: T, given: string, isInUse: boolean, pass: IPass): T => {
	const path = DOC_NUMBERS.rootsAt.get(given) ?? given;
	if (typeof value === "number") {
		return LENGTH_PATHS.has(path) ? (scaledLength(value, path, isInUse, pass) as T) : value;
	}
	if (typeof value !== "object" || value === null || (path !== PAINT && !LEADS.has(path))) {
		return value;
	}
	if (Array.isArray(value)) {
		return value.map((item) => scaled(item, `${path}.*`, isInUse, pass)) as T;
	}
	const isShown = isInUse && !isOff(value);
	const next: Record<string, unknown> = {};
	for (const [key, one] of Object.entries(value)) {
		const at = `${path}.${key}`;
		next[key] =
			EFFECT_AMOUNT.test(at) && !PX_EFFECTS.has((value as { kind?: string }).kind ?? "")
				? one
				: scaled(one, at, isShown, pass);
	}
	return next as T;
};

/** A track's keyframes, measured as the setting they drive is. */
const scaledTrack = (doc: TDoc, track: TTrack, pass: IPass): TTrack => {
	const { property, shapeId } = track;
	const asLengthOf = (path: string): TTrack => ({
		...track,
		keys: track.keys.map((key) => ({
			...key,
			value: Array.isArray(key.value)
				? (key.value.map((one) => scaled(one, path, true, pass)) as [number, number])
				: scaled(key.value, path, true, pass),
		})),
	});
	if (pointOfProperty(property) !== null) {
		return asLengthOf("shapes.*.points.*.x");
	}
	if (surfaceOfProperty(property) !== null) {
		return asLengthOf(PAINT);
	}
	if (shapeId === DOCUMENT_ID) {
		return asLengthOf(property);
	}
	const shape = doc.shapes.find((one) => one.id === shapeId);
	const owner = shape ?? doc.groups.find((one) => one.id === shapeId);
	const setting = owner && settingPathOf(owner, property);
	if (!owner || !setting) {
		return track;
	}
	if (EFFECT_AMOUNT.test(setting)) {
		const effect = owner.effects.find((one) => property === `effects.${one.id}.amount`);
		if (!effect || !PX_EFFECTS.has(effect.kind)) {
			return track;
		}
	}
	const path = `${shape ? PART_PATHS.shape : PART_PATHS.group}.${setting}`;
	// A position is a pair of the lengths its path holds.
	return asLengthOf(LENGTH_PATHS.has(`${path}.*`) ? `${path}.*` : path);
};

/**
 * The document drawn `by` times as large, its artboard too. A length that would leave its
 * setting's range stops at the end of it, and is told in `limited`.
 */
export const scaleDoc = (doc: TDoc, by: number): IScaledDoc => {
	const pass: IPass = { by, limited: new Set() };
	if (by === 1 || !(by > 0) || !Number.isFinite(by)) {
		return { doc, limited: pass.limited };
	}
	const next: TDoc = {
		...doc,
		width: Math.max(Math.round(doc.width * by), 1),
		height: Math.max(Math.round(doc.height * by), 1),
		background: scaled(doc.background, "background", true, pass),
		shapes: scaled(doc.shapes, "shapes", true, pass),
		groups: scaled(doc.groups, "groups", true, pass),
		guides: scaled(doc.guides, "guides", true, pass),
		animation: {
			...doc.animation,
			tracks: doc.animation.tracks.map((track) => scaledTrack(doc, track, pass)),
		},
	};
	return { doc: next, limited: pass.limited };
};
