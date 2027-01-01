import type { TPatternSettings } from "#/doc/patterns/patternSchema";

import { holesIn } from "../blackHole/holes";
import { movesOf } from "../engraving/engravingLook";
import { screensAsShown, whyFoldedIsStill } from "../folded/foldedSettings";
import { patternKindOf } from "../kinds/kinds";
import { whyNoMapFlow } from "../map/map";
import { whyNoTrains } from "../metro/metroSettings";
import { whyMidCenturyIsStill } from "../midCentury/midCenturySettings";
import { whyPetalsAreStill } from "../petals/petalsSettings";
import { hasLife } from "../pixelLand/pixelDealt";
import { whyNoSwell } from "../shared/truchet";
import { thingsAsShown, whyWireframeIsStill } from "../wireframe/wireframeSettings";

export const usesOf = (settings: TPatternSettings) => patternKindOf(settings.kind).uses;

/** What moves in an engraving as it flows, and in how many seconds it's back, by its style. */
export const ENGRAVING_FLOWS: Record<
	ReturnType<typeof movesOf>,
	{ hint: string; seconds: number }
> = {
	light: { hint: "The light is carried all the way round, and the shadows swing.", seconds: 16 },
	forms: { hint: "What stands there turns, and the light stays.", seconds: 16 },
	cloth: { hint: "The cloth moves in its folds.", seconds: 12 },
	sky: { hint: "Rays go round the light, and the swell rolls in.", seconds: 20 },
};

const DRIFTING = [
	"truchet",
	"contours",
	"flow",
	"heatmap",
	"dither",
	"oneLine",
	"blackHole",
	"folded",
	"wireframe",
];

/** Why Drift moves nothing in these settings, or null when it does. */
export const whyNoDrift = (settings: TPatternSettings) => {
	if (settings.kind === "ridgelines") {
		return null;
	}

	if (!DRIFTING.includes(settings.kind)) {
		return "Only Contours, Truchet, Flow, Heat map, Dither, Ridgelines, One line, Black hole, Folded and Wireframe drift.";
	}

	if (settings.kind === "blackHole") {
		return whyNoFlow(settings);
	}

	if (settings.kind === "folded") {
		return screensAsShown(settings).length === 0 ? "There's no strip in it: add one first." : null;
	}

	if (settings.kind === "wireframe") {
		return thingsAsShown(settings).length === 0
			? "There's nothing in it: add a Shape first."
			: null;
	}

	if (settings.kind === "truchet") {
		return whyNoSwell(settings) ?? (settings.truchet.swell === 0 ? "Turn up Swell first." : null);
	}

	if (settings.kind === "oneLine") {
		return settings.oneLine.sways.every(({ strength }) => strength === 0)
			? "Needs Sway: turn it up under All, in Sway and swell."
			: null;
	}

	if (
		settings.kind === "heatmap" &&
		settings.heat.connections.some((one) => one.route === "wandering" && one.bend !== 0)
	) {
		return null;
	}

	if (settings.kind === "heatmap" && settings.variant === "streets") {
		return "Streets stay on their grid.";
	}

	const needsRoughness =
		settings.kind === "heatmap"
			? settings.stray === 0
			: settings.kind === "dither" &&
				settings.stray === 0 &&
				["balls", "ripples", "sweep"].includes(settings.variant);

	if (needsRoughness) {
		return `Turn up ${patternKindOf(settings.kind).strayName} first.`;
	}

	return settings.kind === "dither" && ["spiral", "waves"].includes(settings.variant)
		? "This style flows instead: use Flow."
		: null;
};

/** Why Flow moves nothing in these settings, or null when it does. */
export const whyNoFlow = (settings: TPatternSettings) => {
	if (settings.kind === "folded") {
		return whyFoldedIsStill(settings);
	}

	if (settings.kind === "petals") {
		return whyPetalsAreStill(settings);
	}

	if (settings.kind === "midCentury") {
		return whyMidCenturyIsStill(settings);
	}

	if (settings.kind === "wireframe") {
		return whyWireframeIsStill(settings);
	}

	if (settings.kind === "heatmap") {
		const { pulseStrength, pathCount, specks, connections } = settings.heat;

		return (pulseStrength > 0 && pathCount > 0) ||
			specks.some((one) => one.twinkle > 0 && one.count > 0) ||
			connections.some((one) => one.sway > 0 || (one.pulseStrength > 0 && one.pulseSpeed !== 0))
			? null
			: "Turn up Pulses or Twinkle first.";
	}

	if (settings.kind === "blackHole") {
		const { sky, skyStrength } = settings.blackHole;
		const isMoving = holesIn(settings).some(({ light, jetStrength }) => light + jetStrength > 0);

		return isMoving || (sky !== "none" && skyStrength > 0)
			? null
			: "Needs a disk or a sky: turn one up under All.";
	}

	if (
		[
			"nuIndustrial",
			"sashiko",
			"ridgelines",
			"isometricCity",
			"opArt",
			"guilloche",
			"engraving",
			"spectrogram",
			"scanlines",
			"splitColor",
			"lightBars",
			"glassLights",
			"ascii",
			"readouts",
			"figures",
			"coral",
			"flux",
			"carved",
			"marbling",
			"circuitBoard",
			"turing",
		].includes(settings.kind)
	) {
		return null;
	}

	if (settings.kind === "metro") {
		return whyNoTrains(settings);
	}

	if (settings.kind === "map") {
		return whyNoMapFlow(settings);
	}

	if (settings.kind === "growth") {
		return settings.growth.glintStrength > 0
			? null
			: "Turn up Glints first: they're under All, in Rods and glints.";
	}

	if (settings.kind === "botanical") {
		return settings.botanical.breeze > 0 ? null : "Turn up Breeze first: it's under Animate.";
	}

	if (settings.kind === "oneLine") {
		const { pulses, swells } = settings.oneLine;

		return pulses.some(({ strength, speed }) => strength > 0 && speed !== 0) ||
			swells.some(({ strength }) => strength > 0)
			? null
			: "Needs Pulses or Swell: turn one up under All, in Color along it or Sway and swell.";
	}

	if (settings.kind === "pixelLand") {
		return hasLife(settings) ? null : "Nothing here moves by itself. Add a cloud or birds first.";
	}

	if (settings.kind === "weave") {
		const { shines, streaks } = settings.weave;

		return shines.some((one) => one.strength > 0) ||
			streaks.some((one) => one.share > 0 && one.speed !== 0)
			? null
			: "Turn up Shine or Streaks first.";
	}

	if (settings.kind !== "dither") {
		return "Only Heat map, Dither, Nu Industrial, Sashiko, Ridgelines, Weave, One line, Op art, Isometric city, Pixel land, Guilloche, Engraving, Botanical, Spectrogram, Scanlines, Growth, Split color, Light bars, Glass lights and ASCII flow.";
	}

	return ["", "clouds", "orbs", "ridges"].includes(settings.variant)
		? "This style drifts instead: use Drift."
		: null;
};
