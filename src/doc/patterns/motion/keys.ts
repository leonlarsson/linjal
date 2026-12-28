import { writePath } from "#/doc/animation/animatable";
import { withoutRest } from "#/doc/finishes/finishInk";
import { newId } from "#/doc/ids";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import type { TKeyValue } from "#/doc/schema/animation";

import type { TPattern } from "../patternSchema";

import { isKeyframable, settingValue, type TPatternMotion } from "./patternMotion";
import { PATTERN_PATH } from "./patternsAt";

/** Keyframes as near as this are at the same time. */
const SAME_TIME = 1e-4;

/** How a setting stands at a time: no keyframes, keyframes elsewhere, or one right there. */
export const keyStateIn = (motion: TPatternMotion, path: string, time: number) => {
	const track = motion.tracks.find((one) => one.property === path);

	return !track
		? "none"
		: track.keys.some((key) => Math.abs(key.time - time) < SAME_TIME)
			? "onKey"
			: "animated";
};

/** The motion with a keyframe of `value` at `time` (taking the place of one already there). */
const withKey = (
	motion: TPatternMotion,
	path: string,
	time: number,
	value: TKeyValue,
): TPatternMotion => {
	const track = motion.tracks.find((one) => one.property === path);
	const others = track?.keys.filter((key) => Math.abs(key.time - time) >= SAME_TIME) ?? [];
	const here = track?.keys.find((key) => Math.abs(key.time - time) < SAME_TIME);
	const keys = [
		...others,
		{ id: here?.id ?? newId(), time, value, ease: here?.ease ?? ("easeInOut" as const) },
	].sort((one, other) => one.time - other.time);

	return {
		...motion,
		tracks: track
			? motion.tracks.map((one) => (one === track ? { ...one, keys } : one))
			: [...motion.tracks, { property: path, keys }],
	};
};

/**
 * A setting's keyframe at `time` set, or taken away when there's one there already (a track
 * left with none goes too): what a setting's diamond does. `shown` is the settings as they are
 * at that time, whose value the new keyframe holds.
 */
export const withKeyToggled = (
	motion: TPatternMotion,
	shown: object,
	path: string,
	time: number,
): TPatternMotion => {
	if (keyStateIn(motion, path, time) !== "onKey") {
		const value = settingValue(shown, path);

		return value === null ? motion : withKey(motion, path, time, value);
	}

	return {
		...motion,
		tracks: motion.tracks
			.map((one) =>
				one.property === path
					? { ...one, keys: one.keys.filter((key) => Math.abs(key.time - time) >= SAME_TIME) }
					: one,
			)
			.filter((one) => one.keys.length > 0),
	};
};

/**
 * The settings with a setting stopped from moving, holding `value` (its keyframes' last),
 * and the motion without its track: what's left when a diamond takes away the last keyframe
 * but one, since a single keyframe moves nothing but still holds the setting.
 */
export const withTrackStopped = <T extends Omit<TPattern, "box">>(
	settings: T,
	motion: TPatternMotion,
	path: string,
): { settings: T; motion: TPatternMotion } => {
	const track = motion.tracks.find((one) => one.property === path);
	const held = track?.keys[0]?.value;
	const own = structuredClone(settings) as T;

	if (held !== undefined) {
		writePath({ id: "", parentId: null, pattern: own }, `${PATTERN_PATH}${path}`, held);
	}

	return {
		settings: own,
		motion: { ...motion, tracks: motion.tracks.filter((one) => one !== track) },
	};
};

/**
 * A diamond's click, as `withKeyToggled()`, and when it takes a keyframe away that leaves its
 * setting one or none, the setting stops moving (`withTrackStopped()`), keeping the value of the
 * one left, or of the one taken. The first keyframe added is one alone too, and stays.
 */
export const withKeyClicked = <T extends Omit<TPattern, "box">>(
	settings: T,
	motion: TPatternMotion,
	shown: object,
	path: string,
	time: number,
): { settings: T; motion: TPatternMotion } => {
	const isTakingAway = keyStateIn(motion, path, time) === "onKey";
	const toggled = withKeyToggled(motion, shown, path, time);

	if (!isTakingAway) {
		return { settings, motion: toggled };
	}

	const left = toggled.tracks.find((one) => one.property === path);

	if (!left) {
		// The only keyframe it had: the setting holds that one's value.
		return withTrackStopped(settings, motion, path);
	}

	return left.keys.length === 1
		? withTrackStopped(settings, toggled, path)
		: { settings, motion: toggled };
};

/**
 * Whether it's the warp or tunnel just added that raised Overall strength from 0, not someone
 * setting it. With keyframes it's only at 0 for now, and one more there would spoil its rise.
 */
const isRaisedByAdding = (
	{ opArt: before }: TPatternSettings,
	{ opArt: after }: TPatternSettings,
) =>
	before.overallStrength === 0 &&
	after.warps.length + after.tunnels.length > before.warps.length + before.tunnels.length;

/**
 * An edit of the settings as they're shown at `time`: a setting with keyframes changes by a
 * keyframe there, as a keyframed field does in the editor; the rest change the settings
 * themselves. Returns both, each the very one given when it's unchanged.
 */
export const withSettingsEdit = <T extends Omit<TPattern, "box">>(
	settings: T,
	motion: TPatternMotion,
	shown: T,
	edited: T,
	time: number,
): { settings: T; motion: TPatternMotion } => {
	const next = withoutRest(edited);
	let moved = motion;
	let base = next;

	for (const { property } of motion.tracks) {
		// What it moved is gone (a hotspot taken away), and its keyframes with it.
		if (!isKeyframable(next, property)) {
			moved = { ...moved, tracks: moved.tracks.filter((one) => one.property !== property) };
			continue;
		}

		const value = settingValue(next, property);

		if (value === null) {
			continue;
		}

		if (
			JSON.stringify(value) !== JSON.stringify(settingValue(shown, property)) &&
			!(property === "opArt.overallStrength" && isRaisedByAdding(shown, next))
		) {
			moved = withKey(moved, property, time, value);
		}

		// What a keyframed setting is without its keyframes stays as it was.
		const held = settingValue(settings, property);

		if (held !== null && JSON.stringify(held) !== JSON.stringify(value)) {
			const own = structuredClone(base) as T;
			writePath({ id: "", parentId: null, pattern: own }, `${PATTERN_PATH}${property}`, held);
			base = own;
		}
	}

	return { settings: base === next && moved === motion ? next : base, motion: moved };
};

/** The motion over a loop of another length, its keyframes keeping their places in it. */
export const withDuration = (motion: TPatternMotion, duration: number): TPatternMotion => {
	const by = duration / motion.duration;

	return {
		duration,
		tracks: motion.tracks.map((track) => ({
			...track,
			keys: track.keys.map((key) => ({ ...key, time: key.time * by })),
		})),
	};
};
