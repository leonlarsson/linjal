import { writePath } from "#/doc/animation/animatable";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";

import { movedBy } from "./movements";
import { isKeyframable, settingValue, type TPatternMotion } from "./patternMotion";
import { PATTERN_PATH } from "./patternsAt";
import { PATTERN_MOTIONS } from "./presets";
import type { IPatternMotionPreset, IPresetTune } from "./presetTypes";

/** A preset's speed and amount when it's first switched on. */
export const startingTune = (
	preset: IPatternMotionPreset,
	settings: TPatternSettings,
): IPresetTune => ({
	speed: 1,
	amount:
		preset.amount?.setting?.read(settings) ??
		preset.amount?.startOf?.(settings) ??
		preset.amount?.start ??
		0,
});

/** The presets that are on in the motion, each with how it's set, by their ids. */
export const presetsOn = (settings: TPatternSettings, motion: TPatternMotion) => {
	const on = new Map<string, IPresetTune>();

	for (const preset of PATTERN_MOTIONS) {
		const property = movedBy(preset, settings);
		const track = motion.tracks.find((one) => one.property === property);
		const tune = track && preset.tuneOf(track, settings, motion.duration);

		if (tune) {
			on.set(preset.id, tune);
		}
	}

	return on;
};

/** The settings the presets that are on move. */
const propertiesOf = (on: Map<string, IPresetTune>, settings: TPatternSettings) =>
	new Set(
		PATTERN_MOTIONS.filter((preset) => on.has(preset.id)).map((preset) =>
			movedBy(preset, settings),
		),
	);

/** Whether the motion has keyframes no preset made (someone's own, which a preset replaces). */
export const hasOwnKeys = (settings: TPatternSettings, motion: TPatternMotion) => {
	const on = presetsOn(settings, motion);
	const presetProperties = propertiesOf(on, settings);

	return motion.tracks.some((track) => !presetProperties.has(track.property));
};

/** The motion with a preset switched on as `tune` sets it (in place of any track of its setting), or off. */
export const withPreset = (
	motion: TPatternMotion,
	settings: TPatternSettings,
	preset: IPatternMotionPreset,
	tune: IPresetTune | null,
): TPatternMotion => {
	const property = movedBy(preset, settings);
	const others = motion.tracks.filter((track) => track.property !== property);

	return {
		...motion,
		tracks: tune ? [...others, preset.trackFor(settings, motion.duration, tune)] : others,
	};
};

/**
 * Many settings changed at once by a hand that means none of them (a mood), on a pattern that
 * moves: the presets are made again for them, as after a throw, and a setting with keyframes of
 * one's own is left as it was with them, so moving a slider throws nobody's keyframes away.
 */
export const withMovedKept = <T extends TPatternSettings>(
	motion: TPatternMotion,
	before: T,
	after: T,
): { settings: T; motion: TPatternMotion } => {
	const on = presetsOn(before, motion);
	const presetProperties = propertiesOf(on, before);
	let settings = after;

	for (const { property } of motion.tracks) {
		const value = settingValue(before, property);

		if (!presetProperties.has(property) && value !== null && isKeyframable(after, property)) {
			settings = structuredClone(settings) as T;
			writePath({ id: "", parentId: null, pattern: settings }, `${PATTERN_PATH}${property}`, value);
		}
	}

	return { settings, motion: motionAfterThrow(motion, before, settings, true) };
};

/**
 * What a throw gave, with each sun, moon, peak and valley that moves by keyframes of its place
 * where it was: its way was laid by hand, and a new place would take the keyframes with it.
 */
export const withMovingSkyKept = <T extends TPatternSettings>(
	motion: TPatternMotion,
	before: TPatternSettings,
	after: T,
): T => {
	const isPlace = /^ridgelines\.(orbs|landforms)\.[^.]+\.[xy]$/;

	if (
		after.kind !== before.kind ||
		after.kind !== "ridgelines" ||
		!motion.tracks.some(({ property }) => isPlace.test(property))
	) {
		return after;
	}

	const placedAsBefore = <I extends { id: string; x: number; y: number }>(
		list: "orbs" | "landforms",
		items: I[],
	): I[] =>
		items.map((item) => {
			const isMoving = motion.tracks.some(({ property }) =>
				["x", "y"].some((part) => property === `ridgelines.${list}.${item.id}.${part}`),
			);
			const { x, y } = before.ridgelines[list].find(({ id }) => id === item.id) ?? item;

			return isMoving ? { ...item, x, y } : item;
		});
	const { ridgelines } = after;

	return {
		...after,
		ridgelines: {
			...ridgelines,
			landforms: placedAsBefore("landforms", ridgelines.landforms),
			orbs: placedAsBefore("orbs", ridgelines.orbs),
		},
	};
};

/**
 * The motion a throw of new settings keeps (Randomize, Remix, Reset): each preset that was on,
 * made again for the new settings where it can move them, at the speed and amount it had; and of
 * the keyframes of one's own, with `keepsOwn` those of settings the throw left as they were (the
 * rest would pull the new pattern back towards the old), and none without.
 */
export const motionAfterThrow = (
	motion: TPatternMotion,
	before: TPatternSettings,
	after: TPatternSettings,
	keepsOwn: boolean,
): TPatternMotion => {
	const on = presetsOn(before, motion);
	const presetProperties = propertiesOf(on, before);
	const isKept = (property: string) =>
		JSON.stringify(settingValue(before, property)) ===
		JSON.stringify(settingValue(after, property));
	const own = keepsOwn
		? motion.tracks.filter(
				(track) => !presetProperties.has(track.property) && isKept(track.property),
			)
		: [];

	return PATTERN_MOTIONS.reduce(
		(next, preset) => {
			const tune = on.get(preset.id);

			return tune && !preset.whyOff(after) ? withPreset(next, after, preset, tune) : next;
		},
		{ ...motion, tracks: own },
	);
};
