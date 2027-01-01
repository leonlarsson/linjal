import { snapTo } from "#/lib/math";

import { isPassedOn } from "../../finishes/finishKinds/dither";
import type { TFinish } from "../../finishes/finishSchema";
import { canTurnColors } from "../colors";
import { movesOf } from "../engraving/engravingLook";
import { patternKindOf } from "../kinds/kinds";
import { linesAreOn } from "../lines";
import type { TPatternSettings } from "../patternSchema";
import {
	isAngleOfColors,
	whyLineStyleIsOff,
	whyNoAngle,
	whyNoLineWidth,
} from "../settings/whyGreyed";
import { whyNoGrowing, whyNoTurning } from "../shared/repeats/gridRepeats";
import { isRepeating } from "../shared/repeats/whyNoRepeat";

import { BREATHS, GROWTH, grownAgain, grownShareOf, growthOf } from "./breathe";
import { lengthOfLine, loopOf, loopOfFlow } from "./loopLengths";
import {
	CITY_HOUR,
	DRAW_SHIFT,
	dashesIn,
	daysFrom,
	FLICKER,
	firstLampOf,
	flickerTurnsIn,
	glassTurnsIn,
	going,
	grainTurnsIn,
	isRibsOfGlass,
	LAND_DAY,
	orbitTurnsIn,
	outAndBack,
	outAndBackOf,
	SWAYS_SLOWER_BY,
	shimmerTurnsIn,
	splitOf,
	swaying,
	sweepOrLine,
	typingTurnsIn,
	whyNoMovingGlass,
} from "./movements";
import { settingValue } from "./patternMotion";
import type { IPatternMotionPreset } from "./presetTypes";
import { isNear, speedOf, throughRounds } from "./rounds";
import { ENGRAVING_FLOWS, usesOf, whyNoDrift, whyNoFlow } from "./whyStill";

/** The finish whose dots Shimmer moves: the first that can, or the first there is, which says why not. */
const shimmeringOf = (finishes: TFinish[]) => {
	const dotted = finishes.filter((one) => one.kind === "pixels" || one.kind === "dither");

	return dotted.find((one) => !whyNoShimmer(one)) ?? dotted[0];
};

const whyNoShimmer = (finish: TFinish) =>
	finish.kind === "pixels" && finish.dither === 0
		? "Needs dither: turn Dither up under Finish."
		: finish.kind === "dither" && isPassedOn(finish)
			? "Needs another method: a diffused dither has no grid to move."
			: finish.kind === "dither" && finish.strength === 0
				? "Needs specks: turn Dithering up under Finish."
				: null;

/** The kinds whose Flow has cars, birds, clocks or rain in it, which would look wrong going backwards. */
const ONE_WAY_FLOWS: TPatternSettings["kind"][] = [
	"isometricCity",
	"pixelLand",
	"map",
	"readouts",
	"ascii",
	"spectrogram",
];

export const PATTERN_MOTIONS: IPatternMotionPreset[] = [
	going(
		{
			id: "march",
			name: "March",
			hint: "Dashes and dots run along the lines.",
			hintOf: ({ kind }) =>
				kind === "sashiko"
					? "Every stitch runs on along its line, into the next one's place."
					: "Dashes and dots run along the lines.",
			property: "lineDashOffset",
			whyOff: (settings) =>
				!linesAreOn(settings)
					? "Needs lines: turn them on under Lines."
					: settings.lineStyle === "solid" && !whyLineStyleIsOff(settings)
						? "Needs dashed or dotted lines."
						: null,
		},
		1,
	),
	going(
		{
			id: "cycle",
			name: "Cycle colors",
			hint: "Each color turns into the next, round and round.",
			hintOf: ({ kind }) =>
				kind === "sashiko"
					? "Thread by thread, each stitch is sewn again in the next color. The cloth stays."
					: kind === "weave"
						? "Each strand takes its next color from one end to the other, as if it were woven in."
						: kind === "nuIndustrial"
							? "A wipe across gives everything the next color, the background too."
							: kind === "guilloche"
								? "The inks slide on along the lines, each into the next. The background stays."
								: "Each color turns into the next, round and round.",
			property: "colorOffset",
			lengthFor: ({ kind, colors }) =>
				patternKindOf(kind).turnsOwnColors || kind === "growth" ? colors.length * 3 : null,
			whyOff: (settings) =>
				settings.kind === "pixelLand"
					? "Its colors are its light. Use Day instead."
					: !canTurnColors(settings)
						? "Needs more colors to turn through."
						: ["oneLine", "guilloche"].includes(settings.kind) && settings.lineColor
							? "Line color makes it all one color."
							: null,
		},
		1,
	),
	swaying(
		{
			id: "breathe",
			name: "Breathe",
			hint: "Grows a little and comes back.",
			hintOf: ({ kind }) => BREATHS[kind]?.hint ?? "Grows a little and comes back.",
			property: "size",
			propertyIn: ({ kind }) => BREATHS[kind]?.path ?? "size",
			lengthFor: ({ kind }) => BREATHS[kind]?.seconds ?? null,
			whyOff: (settings) =>
				BREATHS[settings.kind]
					? (BREATHS[settings.kind]?.whyOff?.(settings) ?? null)
					: !usesOf(settings).includes("size")
						? "This kind has no size."
						: settings.kind === "nuIndustrial" && settings.variant !== "poster"
							? "Its cells always fill the picture evenly, so they can't grow a little."
							: patternKindOf(settings.kind).growsAnew
								? "At every size its plants grow another way, so they can't grow a little."
								: settings.kind === "oneLine"
									? "At every size the line goes another way, so it can't grow a little."
									: settings.kind === "opArt" && settings.variant === "tunnel"
										? "A tunnel has a whole number of squares round it, so they can't grow a little."
										: ["pixelLand", "growth"].includes(settings.kind)
											? "Its pixels are whole px, so they'd grow in jumps."
											: ["spectrogram", "folded", "wireframe"].includes(settings.kind)
												? "At every size its cells lie elsewhere, so they can't grow a little."
												: whyNoGrowing(settings),
			amount: {
				label: "Grows by",
				hint: "How much larger it grows before it comes back.",
				min: 2,
				max: 100,
				step: 1,
				suffix: "%",
				start: 10,
				startOf: ({ kind }) => BREATHS[kind]?.amount ?? 10,
			},
		},
		(from, amount, { kind }) => {
			const { step = 0.1, most = Number.POSITIVE_INFINITY, adds } = BREATHS[kind] ?? {};
			const to = adds ? from + amount / 100 : from * (1 + amount / 100);

			return Math.min(snapTo(to, step), most);
		},
		(from, to, { kind }) =>
			BREATHS[kind]?.adds
				? Math.round((to - from) * 100)
				: from > 0
					? Math.round((to / from - 1) * 100)
					: null,
	),
	going(
		{
			id: "turn",
			name: "Turn",
			hint: "Turns all the way round.",
			hintOf: (settings) =>
				isAngleOfColors(settings)
					? "Turns the way its colors run all the way round. The shapes stay where they are."
					: settings.kind === "map"
						? "The sun goes all the way round, and the shadows with it."
						: settings.kind === "oneLine"
							? "Turns the broad pen it's drawn with: what was thick thins, and comes back."
							: "Turns the pattern's angle all the way round.",
			property: "angle",
			// Cloth has so many edges that a quick turn is only flicker.
			lengthFor: ({ kind }) => (kind === "weave" ? 30 : null),
			whyOff: (settings) =>
				patternKindOf(settings.kind).growsAnew
					? "At every angle it grows another way, so they can't turn."
					: (whyNoAngle(settings) ?? whyNoTurning(settings)),
		},
		360,
	),
	going(
		{
			id: "drift",
			name: "Drift",
			hint: "The land under the lines shifts and comes back.",
			hintOf: ({ kind }) =>
				kind === "blackHole"
					? "The view leans to one side and the other, and comes back."
					: ["folded", "wireframe"].includes(kind)
						? "It's seen from one side and the other, and comes back."
						: "The land under the lines shifts and comes back.",
			property: "fieldShift",
			whyOff: whyNoDrift,
			amount: {
				label: "Drift reach",
				hint: "How far the land moves from where it was: a gentle sway, or remade as it goes.",
				min: 2,
				max: 200,
				step: 1,
				suffix: "%",
				start: 25,
				setting: {
					read: (settings) => Math.round(settings.fieldShiftReach * 100),
					write: (amount) => ({ fieldShiftReach: amount / 100 }),
				},
			},
		},
		1,
	),
	going(
		{
			id: "flow",
			name: "Flow",
			hint: "What runs through the pattern sets off.",
			hintOf: ({ kind, variant }) =>
				kind === "heatmap"
					? "Heat runs along the paths in pulses, and the specks twinkle."
					: kind === "nuIndustrial"
						? "Dials turn, levels rise and fall, hatching marches, and tapes run past."
						: kind === "sashiko"
							? "The stitches are taken out one after another across the cloth, and sewn in again."
							: kind === "ridgelines"
								? variant === "waves"
									? "Waves run along the lines, each at a pace of its own, and once a loop they're all in step."
									: "Flies on over the land: lines come up at the horizon and pass in front."
								: kind === "weave"
									? "Light passes over the strands, and streaks run along them."
									: kind === "oneLine"
										? "Pulses run the whole line from end to end, and swells with them."
										: kind === "isometricCity"
											? "Cars go by the lights, boats sail, clouds pass, and windows go on and off."
											: kind === "botanical"
												? "A breeze passes through: stems bend from their roots, leaves flutter and flowers nod."
												: kind === "opArt"
													? variant === "tunnel"
														? "Flies on into the tunnel."
														: "The figure slides on through its warps, which stay where they are."
													: kind === "pixelLand"
														? "Water glints, clouds drift, stars twinkle, and birds and rain go by."
														: kind === "guilloche"
															? "The lines slide along their waves, neighboring rings against each other, and light passes over them."
															: kind === "engraving"
																? ENGRAVING_FLOWS[movesOf(variant)].hint
																: kind === "spectrogram"
																	? "Time goes by, and comes round again."
																	: kind === "scanlines"
																		? "What's on the screen turns, or goes by."
																		: kind === "growth"
																			? "Glints run along beds and rods, the way they grew."
																			: kind === "splitColor"
																				? "The figures turn round, and pieces come loose and find their places again."
																				: kind === "lightBars"
																					? "The colors run through the copies, one after the other."
																					: kind === "metro"
																						? "Trains run along the lines, from end to end."
																						: kind === "circuitBoard"
																							? "Light runs along the traces, from pad to pad."
																							: kind === "turing"
																								? "Waves go through the ridges, which swell and sway."
																								: kind === "map"
																									? "Planes, ships and trains set out, the weather goes over, and what climbs or scans does."
																									: kind === "marbling"
																										? "Combs pass on through the ink, swirls ease and pull, and the water moves it all about."
																										: kind === "wireframe"
																											? "Solids turn, the land comes towards you, and rings run out over the water."
																											: kind === "petals"
																												? "Petals are born in the middle and move out, one after another."
																												: kind === "midCentury"
																													? "Shapes float and sway, ribbons travel, and new colors come and go where they cross."
																													: kind === "folded"
																														? "Strips open and close like a screen, and rings of panels go round."
																														: kind === "blackHole"
																															? "The disk goes round, its inner rings the fastest, and the stars go by."
																															: kind === "flux"
																																? "Light runs outward and round, strings swing, and the wear drifts along the lines."
																																: kind === "carved"
																																	? "The land moves under its steps, and every wall goes along."
																																	: kind === "coral"
																																		? "Waves go through its folds, and the water moves it about."
																																		: kind === "figures"
																																			? "The figure turns, folds or rises and falls, and comes back to where it was."
																																			: kind === "readouts"
																																				? "Every instrument runs: sweeps go round, pendulums swing, and what's written follows."
																																				: kind === "ascii"
																																					? "Flames climb, rain falls, planets turn: whatever it's of moves, character by character."
																																					: kind === "glassLights"
																																						? "Light runs round every rim, and the pieces of glass float about."
																																						: "Its ripples, stripes or light travel on.",
			property: "flowShift",
			lengthFor: (settings) =>
				settings.kind === "nuIndustrial"
					? settings.variant === "tape"
						? 30
						: 12
					: settings.kind === "sashiko"
						? 12
						: settings.kind === "ridgelines"
							? 16
							: settings.kind === "weave"
								? 8
								: settings.kind === "botanical"
									? 10
									: settings.kind === "oneLine"
										? loopOfFlow(settings)
										: settings.kind === "isometricCity"
											? 20
											: ["pixelLand", "guilloche"].includes(settings.kind)
												? 12
												: settings.kind === "opArt"
													? 8 *
														(settings.opArt.inksBy === "turn"
															? Math.max(settings.colors.length - 1, 1)
															: 1)
													: settings.kind === "engraving"
														? ENGRAVING_FLOWS[movesOf(settings.variant)].seconds
														: ["spectrogram", "carved", "blackHole"].includes(settings.kind)
															? 20
															: ["scanlines", "growth"].includes(settings.kind)
																? 8
																: [
																			"splitColor",
																			"lightBars",
																			"glassLights",
																			"midCentury",
																			"petals",
																			"flux",
																			"marbling",
																			"metro",
																		].includes(settings.kind)
																	? 12
																	: null,
			whyOff: whyNoFlow,
			slowerOff: ({ kind }) =>
				ONE_WAY_FLOWS.includes(kind)
					? "What moves in it only goes forward: make the loop longer to slow it."
					: null,
		},
		1,
	),
	{
		id: "day",
		name: "Day",
		hint: "The sun goes round, night falls, and the lights come on. It takes its time at dusk.",
		hintOf: ({ kind }) =>
			kind === "pixelLand"
				? "The sun goes down, a moon comes up, and it's day again."
				: "The sun goes round, night falls, and the lights come on. It takes its time at dusk.",
		property: CITY_HOUR,
		propertyIn: ({ kind }) => (kind === "pixelLand" ? LAND_DAY : CITY_HOUR),
		lengthFor: () => 24,
		stretchesLoop: true,
		slowerOff: "It's a whole day: make the loop longer to slow it.",
		whyOff: ({ kind }) =>
			kind === "isometricCity" || kind === "pixelLand"
				? null
				: "Only Isometric city and Pixel land have a day.",
		trackFor: ({ kind, city, pixelLand }, duration, { speed }) =>
			kind === "pixelLand"
				? throughRounds(LAND_DAY, pixelLand.dayShift, 1, speed, duration)
				: daysFrom(city.hour, speed, duration),
		tuneOf: (track, { kind }, duration) => {
			const { keys } = track;

			if (kind === "pixelLand") {
				const laps = speedOf(track, duration);

				return laps === null ? null : { speed: laps, amount: 0 };
			}

			const [first, last] = [keys[0]?.value, keys.at(-1)?.value];
			const speed = Math.round(((last as number) - (first as number)) / 24);

			if (!(speed >= 1)) {
				return null;
			}

			const own = daysFrom(first as number, speed, duration).keys;
			const isOwn =
				own.length === keys.length &&
				own.every(
					({ time, value }, at) =>
						Math.abs(time - keys[at].time) < 1e-4 &&
						Math.abs(value - (keys[at].value as number)) < 1e-4 &&
						keys[at].ease === "linear",
				);

			return isOwn ? { speed, amount: 0 } : null;
		},
	},
	{
		id: "draw",
		name: "Draw",
		hint: "The line is taken back from its start, then drawn again from end to end.",
		hintOf: ({ kind }) =>
			kind === "spectrogram"
				? "A line sweeps over the picture and draws it afresh behind it."
				: "The line is taken back from its start, then drawn again from end to end.",
		property: DRAW_SHIFT,
		propertyIn: sweepOrLine,
		lengthFor: (settings) =>
			settings.kind === "spectrogram" ? 8 : loopOf(lengthOfLine(settings) / 3600),
		whyOff: (settings) =>
			settings.kind === "oneLine" || (settings.kind === "spectrogram" && sweepOrLine(settings))
				? null
				: "Only One line and Spectrogram draw themselves.",
		slowerOff: "It's drawn from end to end: make the loop longer to slow it.",
		trackFor: (settings, duration, { speed }) => {
			const path = sweepOrLine(settings) ?? DRAW_SHIFT;

			return throughRounds(path, settingValue(settings, path) as number, 1, speed, duration);
		},
		tuneOf: (track, _settings, duration) => {
			const speed = speedOf(track, duration);

			return speed === null ? null : { speed, amount: 0 };
		},
	},
	{
		id: "grow",
		name: "Grow",
		hint: "Plants go back into the ground and grow again: stems, then leaves, and flowers open last.",
		hintOf: ({ kind }) =>
			kind === "growth"
				? "It draws back to the side it grew from, and grows again strand by strand."
				: kind === "marbling"
					? "Back to clear water, and it's made again: drops fall one by one, then combs go through."
					: kind === "metro"
						? "Lines draw back to their interchanges, and run out again to where they end."
						: "Plants go back into the ground and grow again: stems, then leaves, and flowers open last.",
		property: GROWTH,
		propertyIn: growthOf,
		lengthFor: ({ kind }) => (kind === "growth" ? 10 : kind === "marbling" ? 14 : 16),
		whyOff: (settings) =>
			!["botanical", "growth", "marbling", "metro"].includes(settings.kind)
				? "Only Botanical, Growth, Marbling and Metro grow."
				: grownShareOf(settings) === 0
					? settings.kind === "metro"
						? "Turn up Drawn first: it's under All, in Trains and light."
						: "Turn up Grown or Finished first: it's under Animate."
					: null,
		slowerOff: "It grows all the way: make the loop longer to slow it.",
		amount: {
			label: "Grows from",
			hint: "How much of it is there when it sets out to grow: 0% is bare ground.",
			min: 0,
			max: 90,
			step: 1,
			suffix: "%",
			start: 0,
		},
		trackFor: (settings, duration, { speed, amount }) => {
			const whole = grownShareOf(settings);

			return grownAgain(growthOf(settings), whole, Math.min(amount / 100, whole), duration, speed);
		},
		tuneOf: (track, _settings, duration) => {
			const times = (track.keys.length - 1) / 4;
			const [whole, least] = [track.keys[0]?.value, track.keys[2]?.value];

			if (!Number.isInteger(times) || typeof whole !== "number" || typeof least !== "number") {
				return null;
			}

			const own = grownAgain(track.property, whole, least, duration, times).keys;
			const isOwn = track.keys.every(
				({ time, value, ease }, i) =>
					isNear(time, own[i].time) && value === own[i].value && ease === own[i].ease,
			);

			return isOwn && times > 0 ? { speed: times, amount: Math.round(least * 100) } : null;
		},
	},
	going(
		{
			id: "roll",
			name: "Roll",
			hint: "Bands of light roll down the screen.",
			property: "scanlines.rollShift",
			lengthFor: () => 6,
			whyOff: ({ kind, scanlines }) =>
				kind !== "scanlines"
					? "Only Scanlines has bands that roll."
					: scanlines.bands.length === 0
						? "Needs a band of light: add one under Bands of light, or pick the Rolling style."
						: null,
		},
		1,
	),
	going(
		{
			id: "fault",
			name: "Fault",
			hint: "Rows that went wrong pass down the screen.",
			property: "scanlines.faultShift",
			lengthFor: () => 6,
			whyOff: ({ kind, scanlines }) =>
				kind !== "scanlines"
					? "Only Scanlines has faults."
					: scanlines.faults.length === 0
						? "Needs a fault: add one under Faults, or pick the Torn style."
						: null,
		},
		1,
	),
	{
		id: "flicker",
		name: "Flicker",
		hint: "Static and uneven rows are never the same twice.",
		property: FLICKER,
		whyOff: ({ kind, scanlines }) =>
			kind !== "scanlines"
				? "Only Scanlines flickers."
				: scanlines.noiseStrength === 0 && scanlines.flickerStrength === 0
					? "Turn up Static or Uneven rows first: they're under All, in Picture."
					: null,
		// Once round every two seconds, whatever the loop's length, so it lives at one pace.
		trackFor: ({ scanlines }, duration, { speed }) =>
			throughRounds(FLICKER, scanlines.flickerShift, 1, speed * flickerTurnsIn(duration), duration),
		tuneOf: (track, _settings, duration) => {
			const speed = speedOf(track, duration, 1, flickerTurnsIn(duration));

			return speed === null ? null : { speed, amount: 0 };
		},
	},
	swaying(
		{
			id: "pulse",
			name: "Pulse lines",
			hint: "Lines swell and thin again.",
			property: "lineWidth",
			whyOff: (settings) =>
				linesAreOn(settings) ? whyNoLineWidth(settings) : "Needs lines: turn them on under Lines.",
			amount: {
				label: "Swells to",
				hint: "How many times as wide the lines grow before they thin again.",
				min: 1.1,
				max: 4,
				step: 0.1,
				suffix: "×",
				start: 1.5,
			},
		},
		(from, amount) => Math.min(snapTo(from * amount, 0.1), 40),
		(from, to) => Math.round((to / from) * 10) / 10,
	),
	{
		id: "grain",
		name: "Live grain",
		hint: "The grain is never the same twice, as on film.",
		property: "finishes.grain1.shift",
		propertyIn: ({ finishes }) => {
			const grain = finishes.find(({ kind }) => kind === "grain");

			return grain ? `finishes.${grain.id}.shift` : null;
		},
		whyOff: (settings) =>
			isRepeating(settings)
				? "A tile that repeats has no finishes."
				: settings.finishes.some(({ kind }) => kind === "grain")
					? null
					: "Needs grain: add it under Finish.",
		// Once round a second, whatever the loop's length, so grain lives at one pace.
		trackFor: (settings, duration, { speed }) => {
			const grain = settings.finishes.find((one) => one.kind === "grain");

			return throughRounds(
				`finishes.${grain?.id}.shift`,
				grain?.shift ?? 0,
				1,
				speed * grainTurnsIn(duration),
				duration,
			);
		},
		tuneOf: (track, _settings, duration) => {
			const speed = speedOf(track, duration, 1, grainTurnsIn(duration));

			return speed === null ? null : { speed, amount: 0 };
		},
	},
	{
		id: "orbit",
		name: "Color orbit",
		hint: "Colors that have come apart go round each other.",
		property: "finishes.split1.shift",
		propertyIn: (settings) => {
			const split = splitOf(settings);

			return split ? `finishes.${split.id}.shift` : null;
		},
		whyOff: (settings) => {
			const split = splitOf(settings);

			return isRepeating(settings)
				? "A tile that repeats has no finishes."
				: !split
					? "Needs split color: add it under Finish."
					: split.distance === 0
						? "Needs colors apart: turn Distance up under Finish."
						: null;
		},
		trackFor: (settings, duration, { speed }) => {
			const split = splitOf(settings);

			return throughRounds(
				`finishes.${split?.id}.shift`,
				split?.shift ?? 0,
				1,
				speed * orbitTurnsIn(duration),
				duration,
			);
		},
		tuneOf: (track, _settings, duration) => {
			const speed = speedOf(track, duration, 1, orbitTurnsIn(duration));

			return speed === null ? null : { speed, amount: 0 };
		},
	},
	{
		id: "shimmer",
		name: "Shimmer",
		hint: "The dots between two colors keep changing places.",
		property: "finishes.pixels1.shift",
		propertyIn: ({ finishes }) => {
			const dotted = shimmeringOf(finishes);

			return dotted ? `finishes.${dotted.id}.shift` : null;
		},
		whyOff: (settings) => {
			const dotted = shimmeringOf(settings.finishes);

			return isRepeating(settings)
				? "A tile that repeats has no finishes."
				: !dotted
					? "Needs a dither or pixels: add one under Finish."
					: whyNoShimmer(dotted);
		},
		trackFor: (settings, duration, { speed }) => {
			const dotted = shimmeringOf(settings.finishes);

			return throughRounds(
				`finishes.${dotted?.id}.shift`,
				dotted?.shift ?? 0,
				1,
				speed * shimmerTurnsIn(duration),
				duration,
			);
		},
		tuneOf: (track, _settings, duration) => {
			const speed = speedOf(track, duration, 1, shimmerTurnsIn(duration));

			return speed === null ? null : { speed, amount: 0 };
		},
	},
	{
		id: "typing",
		name: "Retype",
		hint: "Characters keep changing to one a little lighter or heavier.",
		property: "finishes.ascii1.shift",
		propertyIn: ({ finishes }) => {
			const typed = finishes.find(({ kind }) => kind === "ascii");

			return typed ? `finishes.${typed.id}.shift` : null;
		},
		whyOff: (settings) => {
			const typed = settings.finishes.find((one) => one.kind === "ascii");

			return isRepeating(settings)
				? "A tile that repeats has no finishes."
				: !typed
					? "Needs ASCII: add it under Finish."
					: typed.unrest === 0
						? "Needs strays: turn Strays up under Finish."
						: null;
		},
		trackFor: (settings, duration, { speed }) => {
			const typed = settings.finishes.find((one) => one.kind === "ascii");

			return throughRounds(
				`finishes.${typed?.id}.shift`,
				typed?.shift ?? 0,
				1,
				speed * typingTurnsIn(duration),
				duration,
			);
		},
		tuneOf: (track, _settings, duration) => {
			const speed = speedOf(track, duration, 1, typingTurnsIn(duration));

			return speed === null ? null : { speed, amount: 0 };
		},
	},
	{
		id: "running",
		name: "Run lines",
		hint: "The dashes of a wireframe run along their lines.",
		property: "finishes.wireframe1.shift",
		propertyIn: ({ finishes }) => {
			const wire = finishes.find(({ kind }) => kind === "wireframe");

			return wire ? `finishes.${wire.id}.shift` : null;
		},
		whyOff: (settings) => {
			const wire = settings.finishes.find((one) => one.kind === "wireframe");

			return isRepeating(settings)
				? "A tile that repeats has no finishes."
				: !wire
					? "Needs a wireframe: add it under Finish."
					: wire.gap === 0
						? "Needs dashes: turn Gaps up under Finish."
						: null;
		},
		trackFor: (settings, duration, { speed }) => {
			const wire = settings.finishes.find((one) => one.kind === "wireframe");

			return throughRounds(
				`finishes.${wire?.id}.shift`,
				wire?.shift ?? 0,
				1,
				speed * dashesIn(duration),
				duration,
			);
		},
		tuneOf: (track, _settings, duration) => {
			const speed = speedOf(track, duration, 1, dashesIn(duration));

			return speed === null ? null : { speed, amount: 0 };
		},
	},
	{
		id: "glass",
		name: "Move glass",
		hint: "Ribs slide along, drops run down and the pieces of other glass tilt. The picture stays.",
		property: "finishes.glass1.shift",
		propertyIn: ({ finishes }) => {
			const glass = finishes.find(({ kind }) => kind === "glass");

			return glass ? `finishes.${glass.id}.shift` : null;
		},
		whyOff: (settings) =>
			isRepeating(settings) ? "A tile that repeats has no finishes." : whyNoMovingGlass(settings),
		// A rib on every two seconds, whatever the loop's length, or a turn of other glass every six.
		trackFor: (settings, duration, { speed }) => {
			const glass = settings.finishes.find((one) => one.kind === "glass");

			return throughRounds(
				`finishes.${glass?.id}.shift`,
				glass?.shift ?? 0,
				1,
				speed * glassTurnsIn(duration, !glass || isRibsOfGlass(glass)),
				duration,
			);
		},
		tuneOf: (track, { finishes }, duration) => {
			const glass = finishes.find((one) => one.kind === "glass");
			const turns = glassTurnsIn(duration, !glass || isRibsOfGlass(glass));
			const speed = speedOf(track, duration, 1, turns);

			return speed === null ? null : { speed, amount: 0 };
		},
	},
	{
		id: "light",
		name: "Move light",
		hint: "The first lamp goes across the picture and comes back.",
		property: "finishes.light1.lamps.l1.x",
		propertyIn: (settings) => firstLampOf(settings)?.path ?? null,
		lengthFor: () => 8,
		whyOff: (settings) =>
			isRepeating(settings)
				? "A tile that repeats has no finishes."
				: firstLampOf(settings)
					? null
					: "Needs a lamp: add Light under Finish.",
		slowerOff: SWAYS_SLOWER_BY,
		amount: {
			label: "Goes",
			hint: "How far across the picture the lamp goes before it comes back.",
			min: 5,
			max: 100,
			step: 1,
			suffix: "%",
			start: 30,
		},
		trackFor: (settings, duration, { speed, amount }) => {
			const { path, x } = firstLampOf(settings) ?? { path: "", x: 0.5 };
			const to = snapTo(x + (x > 0.5 ? -amount : amount) / 100, 0.001);

			return outAndBack(path, x, to, duration, speed);
		},
		tuneOf: (track, _settings, duration) => {
			const read = outAndBackOf(track, duration);

			return read && { speed: read.times, amount: Math.round(Math.abs(read.to - read.from) * 100) };
		},
	},
];
