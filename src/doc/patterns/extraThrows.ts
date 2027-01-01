import { seededRandom } from "#/lib/math";

import type { TPatternSettings } from "./patternSchema";
import type { IOwnGroup } from "./settings/kinds";
import { ownPatch, ownSettingsOf, ownValueOf } from "./settings/ownSettings";

type TOwnSetting = IOwnGroup["settings"][number];

interface IExtraThrow {
	/** The least and the most it's given, as the document keeps it: 0.5 is 50%. */
	between?: [number, number];
	values?: (string | boolean)[];
	/** Says how it's colored, so holding the colors holds it. */
	isOfColors?: boolean;
}

const EXTRA_OFTEN = 0.25;

export const EXTRA_THROWS: Record<string, IExtraThrow> = {
	"petals.openMiddle": { between: [0.08, 0.3] },
	"petals.tide": { between: [0.2, 0.5] },
	"opArt.overallStrength": { between: [0.6, 1.5] },
	"opArt.inkShare": { between: [0.35, 0.65] },
	"opArt.lights.*.angle": { between: [-150, 150] },
	"truchet.swell": { between: [0.2, 0.7] },
	"ridgelines.backWidth": { between: [0.35, 0.7] },
	"ridgelines.lights.*.tint": { between: [0.3, 0.8], isOfColors: true },
	"ridgelines.haze": { between: [0.15, 0.5] },
	"botanical.overlap": { between: [0.1, 0.65] },
	"botanical.detail": { between: [0.3, 0.9] },
	"botanical.shadows.*.sizeScale": { between: [1.1, 2] },
	"botanical.shadows.*.fullness": { between: [0.3, 0.8] },
	"sashiko.meetingGap": { between: [0, 1.8] },
	"sashiko.stripes.*.direction": { values: ["upright", "across"] },
	"sashiko.stripes.*.spacing": { between: [0.7, 2] },
	"city.detail": { between: [0.45, 1] },
	"city.shadowStrength": { between: [0.25, 0.75] },
	"city.contrast": { between: [0.75, 1.3] },
	"weave.weftScale": { between: [0.6, 1.8] },
	"oneLine.endDots.*.size": { between: [0.3, 0.7] },
	"oneLine.zigzag": { between: [0.15, 0.5] },
	"oneLine.inset": { between: [0.04, 0.14] },
	"oneLine.glows.*.reach": { between: [8, 36] },
	"pixelLand.dayShift": { between: [0.1, 0.9], isOfColors: true },
	"engraving.bend": { between: [0.25, 1] },
	"engraving.outlineStrength": { between: [0.4, 1.8] },
	"engraving.shadowStrength": { between: [0.5, 1] },
	"spectrogram.contrast": { between: [0.35, 0.75] },
	"spectrogram.colorSteps": { between: [4, 9], isOfColors: true },
	"spectrogram.glowStrength": { between: [0.4, 1.8] },
	"spectrogram.frayStrength": { between: [0.4, 1.7] },
	"scanlines.swell": { between: [0.25, 0.85] },
	"scanlines.tipFade": { between: [0.3, 1] },
	"scanlines.lightSteps": { between: [3, 6] },
	"lightBars.shape": {},
	"carved.paperSize": { between: [0.8, 3] },
	"lightBars.grainSize": { between: [0.9, 2.2] },
	"glassLights.grainSize": { between: [0.8, 2] },
	"glassLights.turn": { between: [-60, 60] },
	"ascii.hasAccent": { values: [false], isOfColors: true },
	"ascii.glitch": { between: [0.1, 0.4] },
	"readouts.instrument": {},
	"readouts.captions": { between: [0.35, 0.75] },
	"readouts.textSize": { between: [0.8, 1.35] },
	"figures.lobeCount": { between: [3, 9] },
	"figures.turn": { between: [-45, 45] },
	"figures.letterSpacing": { between: [0.9, 1.5] },
	"figures.showsRules": { values: [false] },
	"figures.bulge": { between: [-0.45, 0.45] },
	"turing.courseStrength": { between: [0.5, 1.6] },
	"turing.dotGap": { between: [0.35, 0.9] },
	"turing.wear": { between: [0.12, 0.45] },
	"circuitBoard.pads": {},
	"marbling.ringCount": { between: [1, 6] },
	"marbling.swirlTurn": { between: [-1.6, 1.8] },
	"marbling.combSway": { between: [0.1, 0.6] },
	"marbling.speckSpread": { between: [0.3, 1.6] },
	"metro.crossings": { values: ["gap"] },
	"metro.stationSize": { between: [0.7, 1.5] },
	"metro.interchangeSize": { between: [0.7, 1.5] },
	"metro.mostTogether": { between: [2, 6] },
	"metro.bundleGap": { between: [0.05, 0.45] },
	"metro.togetherness": { between: [0.3, 1] },
	"metro.straightness": { between: [0.3, 0.9] },
	"metro.loopCount": { between: [1, 2] },
	"metro.nameSize": { between: [0.8, 1.4] },
	"metro.trainLength": { between: [1.5, 6] },
	"metro.riverStrength": { between: [0.16, 0.4] },
	"metro.zoneStops": { between: [1, 3] },
	"metro.zoneVariety": { between: [0.2, 1] },
	"metro.zoneStrength": { between: [0.03, 0.08] },
	"coral.startsFrom": {},
	"coral.boxiness": { between: [0.2, 0.7] },
	"coral.currentSize": { between: [0.5, 2] },
	"coral.drawnAs": {},
	"coral.coloring": { isOfColors: true },
	"flux.ghostCount": { between: [1, 5] },
	"flux.ghostShift": { between: [0.004, 0.06] },
	"map.railways": { between: [0.4, 1.7] },
	"map.gridSpacing": { between: [0.6, 1.8] },
	"map.names": { between: [0.5, 1.5] },
	"map.lettering": {},
};

const MOVES = "It says where a motion is, so it changes nothing that's still.";
const UNFINISHED = "Less than all of it looks unfinished.";
const PICKED = "What it is already goes by the colors, the style or the seed.";
const LAID = "Its usual is what the rest is laid out for.";

/** The settings no throw touches, each with why. */
export const NEVER_THROWN: Record<string, string> = {
	"truchet.swellScale": "It shows only with a Swell, which is itself seldom thrown.",
	"ridgelines.waveDrift": MOVES,
	"ridgelines.inStepAt": MOVES,
	"ridgelines.peakBands.*.tone": "Less of it takes the peaks' colors away.",
	"ridgelines.lights.*.tone": PICKED,
	"ridgelines.hiddenLines": "Lines seen through the ones in front are hard to read.",
	"nuIndustrial.composition": PICKED,
	"nuIndustrial.heroes.*.take": PICKED,
	"nuIndustrial.heroes.*.turn": "What's lettered has to stand upright.",
	"carved.sheetColor": PICKED,
	"blackHole.holeScale": "Every style throws its holes at sizes that suit it already.",
	"blackHole.angularity":
		"Light goes round a black hole in smooth rings, so corners are for someone to choose.",
	"botanical.growth": UNFINISHED,
	"botanical.breeze": MOVES,
	"folded.openReach": MOVES,
	"midCentury.drift": MOVES,
	"petals.tideCount": "It shows only with a Tide, which is itself seldom thrown.",
	"midCentury.sway": MOVES,
	"wireframe.zoom": "Every style throws its things at sizes that suit it already.",
	"wireframe.tilt": PICKED,
	"wireframe.turn": PICKED,
	"marbling.progress": UNFINISHED,
	"sashiko.hems.*.inset": LAID,
	"sashiko.hems.*.spacing": LAID,
	"sashiko.hems.*.stitchScale": LAID,
	"sashiko.unpickedShare": UNFINISHED,
	"sashiko.seams.*.inset": LAID,
	"sashiko.seams.*.stitchScale": LAID,
	"sashiko.stripes.*.thickness": LAID,
	"weave.twillStep": PICKED,
	"weave.mirrorsWarpStripes": "It needs stripes, which no throw puts in.",
	"weave.mirrorsWeftStripes": "It needs stripes, which no throw puts in.",
	"weave.finishes.*.share": "A second yarn is composed with its own settings, by hand.",
	"weave.finishes.*.strands": "It's the second yarn's, which no throw puts in.",
	"weave.finishes.*.widthShare": "It's the second yarn's, which no throw puts in.",
	"weave.finishes.*.stray": "It's the second yarn's, which no throw puts in.",
	"weave.finishes.*.endRoundness": "It's the second yarn's, which no throw puts in.",
	"weave.finishes.*.roundness": "It's the second yarn's, which no throw puts in.",
	"weave.finishes.*.gloss": "It's the second yarn's, which no throw puts in.",
	"weave.finishes.*.fiberCount": "It's the second yarn's, which no throw puts in.",
	"weave.streaks.*.speed": MOVES,
	"oneLine.endDots.*.at": "It shows only with End dots, which are themselves seldom thrown.",
	"oneLine.drawnShare": UNFINISHED,
	"oneLine.drawShift": MOVES,
	"oneLine.pulses.*.speed": MOVES,
	"pixelLand.hazeColor": PICKED,
	"spectrogram.brightness": "Quieter or louder only takes the picture's detail away.",
	"spectrogram.sweeps.*.at": MOVES,
	"spectrogram.sweeps.*.fade": MOVES,
	"spectrogram.sweeps.*.strength": MOVES,
	"scanlines.flickerStrength": MOVES,
	"scanlines.rollShift": MOVES,
	"scanlines.faultShift": MOVES,
	"scanlines.flickerShift": MOVES,
	"growth.grown": UNFINISHED,
	"split.subject": PICKED,
	"split.mixing": PICKED,
	"lightBars.mixing": PICKED,
	"glassLights.mixing": PICKED,
	"glassLights.drift": MOVES,
	"ascii.typed": PICKED,
	"ascii.beatCount": MOVES,
	"readouts.padding": LAID,
	"figures.wordSize": LAID,
	"figures.textSize": LAID,
	"figures.padding": LAID,
	"circuitBoard.drawn": UNFINISHED,
	"circuitBoard.lightRounds": MOVES,
	"metro.drawn": UNFINISHED,
	"metro.trainRounds": MOVES,
	"coral.inset": LAID,
};

/** What a setting is given: another value than its own, within what's gentle for it. */
const thrownFor = (one: TOwnSetting, now: unknown, random: () => number): unknown => {
	const { between, values } = EXTRA_THROWS[one.path];

	if (one.type === "number" && between) {
		const [low, high] = between;
		const step = one.step / (one.by ?? 1);

		return Math.round(Math.round((low + random() * (high - low)) / step) * step * 1e6) / 1e6;
	}

	const all = values ?? (one.type === "choice" ? one.options.map(({ value }) => value) : []);
	const others = all.filter((value) => value !== now);

	return others.length > 0 ? others[Math.floor(random() * others.length)] : now;
};

/** Settings a button threw, one of those it usually leaves alone changed too, now and then. */
export const withExtraThrow = <T extends TPatternSettings>(
	settings: T,
	seed: number,
	holdsColors = false,
): T => {
	const random = seededRandom(Math.imul(seed, 1597334677) + 5);

	if (random() >= EXTRA_OFTEN) {
		return settings;
	}

	const open = ownSettingsOf(settings.kind).filter(
		(one) =>
			EXTRA_THROWS[one.path] &&
			!(holdsColors && EXTRA_THROWS[one.path].isOfColors) &&
			ownValueOf(settings, one.path) !== undefined &&
			!one.whyOff?.(settings),
	);

	if (open.length === 0) {
		return settings;
	}

	const one = open[Math.floor(random() * open.length)];
	const value = thrownFor(one, ownValueOf(settings, one.path), random);

	return { ...settings, ...ownPatch(settings, one.path, value) };
};
