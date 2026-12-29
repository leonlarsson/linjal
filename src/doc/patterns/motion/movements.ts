import type { TFinishOf } from "#/doc/finishes/finishKinds/kindParts";
import { lampsOf } from "#/doc/finishes/finishLamps";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";

import { DAY_PACE } from "./loopLengths";
import { settingValue } from "./patternMotion";
import type { IPatternMotionPreset, IPresetAmount, TPatternTrack } from "./presetTypes";

/** The setting a preset moves in these settings. */
export const movedBy = (
	{ property, propertyIn }: Pick<IPatternMotionPreset, "property" | "propertyIn">,
	settings: TPatternSettings,
) => propertyIn?.(settings) ?? property;

export const isNear = (a: number, b: number) => Math.abs(a - b) < 1e-6;

/** From one value on by `laps` whole steps of `unit` over the loop, at an even pace, so it loops. */
export const evenly = (property: string, from: number, by: number, duration: number) => ({
	property,
	keys: [
		{ id: `${property}-0`, time: 0, value: from, ease: "linear" as const },
		{ id: `${property}-1`, time: duration, value: from + by, ease: "linear" as const },
	],
});

/** How many whole steps of `unit` an even track goes on by, or null when it isn't one. */
export const lapsOf = (track: TPatternTrack, duration: number, unit: number) => {
	const [first, last, ...rest] = track.keys;

	if (
		!first ||
		!last ||
		rest.length > 0 ||
		first.time !== 0 ||
		!isNear(last.time, duration) ||
		first.ease !== "linear"
	) {
		return null;
	}

	const laps = (last.value as number) / unit - (first.value as number) / unit;

	return isNear(laps, Math.round(laps)) && Math.round(laps) >= 1 ? Math.round(laps) : null;
};

/** Out to a value and back `times` times over the loop, eased at each end, so it loops. */
export const outAndBack = (
	property: string,
	from: number,
	to: number,
	duration: number,
	times: number,
) => ({
	property,
	keys: Array.from({ length: times * 2 + 1 }, (_, index) => ({
		id: `${property}-${index}`,
		time: (duration * index) / (times * 2),
		value: index % 2 === 0 ? from : to,
		ease: "easeInOut" as const,
	})),
});

/** How many times a track goes out and back, and its two values, or null when it doesn't. */
export const outAndBackOf = (track: TPatternTrack, duration: number) => {
	const count = track.keys.length;
	const times = (count - 1) / 2;

	if (count < 3 || !Number.isInteger(times)) {
		return null;
	}

	const [from, to] = [track.keys[0].value, track.keys[1].value];
	const fits = track.keys.every(
		(key, index) =>
			key.ease === "easeInOut" &&
			isNear(key.time, (duration * index) / (count - 1)) &&
			key.value === (index % 2 === 0 ? from : to),
	);

	return fits && typeof from === "number" && typeof to === "number" ? { times, from, to } : null;
};

/** A preset that goes on through whole steps of a setting, as often as its speed says. */
export const going = (
	preset: Omit<IPatternMotionPreset, "trackFor" | "tuneOf">,
	unit: number,
): IPatternMotionPreset => ({
	...preset,
	trackFor: (settings, duration, tune) =>
		evenly(
			preset.property,
			settingValue(settings, preset.property) as number,
			unit * tune.speed,
			duration,
		),
	tuneOf: (track, settings, duration) => {
		const speed = lapsOf(track, duration, unit);
		const amount = preset.amount?.setting?.read(settings) ?? 0;

		return speed === null ? null : { speed, amount };
	},
});

/** A preset that takes a setting out and back, by an amount `peakOf()` turns into its far value. */
export const swaying = (
	preset: Omit<IPatternMotionPreset, "trackFor" | "tuneOf"> & { amount: IPresetAmount },
	peakOf: (from: number, amount: number, settings: TPatternSettings) => number,
	/** The amount a far value came of, or null where none does. */
	amountOf: (from: number, to: number, settings: TPatternSettings) => number | null,
): IPatternMotionPreset => ({
	...preset,
	trackFor: (settings, duration, tune) => {
		const property = movedBy(preset, settings);
		const from = settingValue(settings, property) as number;
		const to = peakOf(from, tune.amount, settings);

		return outAndBack(property, from, to, duration, tune.speed);
	},
	tuneOf: (track, settings, duration) => {
		const read = outAndBackOf(track, duration);
		const amount = read && amountOf(read.from, read.to, settings);

		return read && amount !== null ? { speed: read.times, amount } : null;
	},
});

export const DRAW_SHIFT = "oneLine.drawShift";

/** What Draw moves: One line's own line, or the first line that sweeps over a Spectrogram. */
export const sweepOrLine = ({ kind, spectrogram }: TPatternSettings) => {
	const [sweep] = spectrogram.sweeps;

	return kind !== "spectrogram" ? DRAW_SHIFT : sweep ? `spectrogram.sweeps.${sweep.id}.at` : null;
};

export const CITY_HOUR = "city.hour";

export const LAND_DAY = "pixelLand.dayShift";

const [DAWN] = DAY_PACE;

const daysAt = (hour: number) => {
	const day = Math.floor((hour - DAWN.hour) / 24);
	const own = hour - day * 24;
	const next = Math.max(
		DAY_PACE.findIndex((one) => one.hour > own),
		1,
	);
	const [from, to] = [DAY_PACE[next - 1], DAY_PACE[next]];

	return day + from.share + ((to.share - from.share) * (own - from.hour)) / (to.hour - from.hour);
};

/** From an hour on through so many days over the loop, at the pace of `DAY_PACE`. */
export const daysFrom = (from: number, days: number, duration: number) => {
	const start = daysAt(from);
	const to = from + days * 24;
	const between = Array.from({ length: days + 2 }, (_, day) =>
		DAY_PACE.slice(1).map(({ hour }) => hour + (day - 1) * 24),
	)
		.flat()
		.filter((hour) => hour > from + 0.01 && hour < to - 0.01);

	return {
		property: CITY_HOUR,
		keys: [from, ...between, to].map((value, at) => ({
			id: `${CITY_HOUR}-${at}`,
			time: ((daysAt(value) - start) / days) * duration,
			value,
			ease: "linear" as const,
		})),
	};
};

/** How many times typed characters are typed over in a loop: eight changes a second. */
export const dashesIn = (duration: number) => Math.max(Math.round(duration), 1);

export const typingTurnsIn = (duration: number) => Math.max(Math.round(duration / 3), 1);

/** How many turns grain goes through in a loop to be another twelve times a second. */
export const grainTurnsIn = (duration: number) => Math.max(Math.round(duration), 1);

/** How many ribs glass moves on by in a loop. */
/** Whether a glass is ribs, straight or round, which move on by a rib at a time. */
export const isRibsOfGlass = ({ glass }: TFinishOf<"glass">) =>
	glass === "ribbed" || glass === "rings";

/** Why nothing of a glass would move, or null when it would. */
export const whyNoMovingGlass = ({ finishes }: Pick<TPatternSettings, "finishes">) => {
	const glass = finishes.find((one) => one.kind === "glass");

	if (!glass) {
		return "Needs glass: add Glass under Finish.";
	}

	return glass.glass === "frosted" ? "Frosted glass has nothing in it that moves." : null;
};

export const glassTurnsIn = (duration: number, isRibs: boolean) =>
	Math.max(Math.round(duration / (isRibs ? 2 : 6)), 1);

export const FLICKER = "scanlines.flickerShift";

export const flickerTurnsIn = (duration: number) => Math.max(Math.round(duration / 2), 1);

/** How often split colors go round each other in a loop. */
export const orbitTurnsIn = (duration: number) => Math.max(Math.round(duration / 4), 1);

export const splitOf = ({ finishes }: TPatternSettings) =>
	finishes.find((one) => one.kind === "split");

/** How often dithered dots go round in a loop: checks change eight times a second. */
export const shimmerTurnsIn = (duration: number) => Math.max(Math.round(duration / 2), 1);

/** The first lamp there is, and the setting that says how far across it is. */
export const firstLampOf = ({ finishes }: TPatternSettings) => {
	const [lamp] = lampsOf({ finishes });

	return lamp ? { path: `finishes.${lamp.id}.x`, x: lamp.x } : null;
};
