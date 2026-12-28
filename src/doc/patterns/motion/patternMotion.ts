import { z } from "zod";

import { readPath, settingOfProperty } from "#/doc/animation/animatable";
import { poseGroup } from "#/doc/animation/pose";
import { withRestKept } from "#/doc/finishes/finishInk";
import { newId } from "#/doc/ids";
import { type TDoc, type TGroup } from "#/doc/schema";
import { KeyframeSchema, type TTrack } from "#/doc/schema/animation";

import { type TPattern } from "../patternSchema";

import { inSteps, isPatternTrack, PATTERN_PATH } from "./patternsAt";

/**
 * A pattern picture's motion (the patterns page's, and a link's): the loop's length and the
 * keyframes of its settings, each track named by the setting's path in the settings (`size`,
 * `colors.2`, `lineDashOffset`). Made into a document, they're the pattern group's tracks
 * (`pattern.<path>`), so the editor's timeline shows the same keyframes.
 */
export const PatternMotionSchema = z.object({
	/** One loop, in seconds. */
	duration: z.number().min(0.5).max(60).default(4),
	tracks: z
		.array(z.object({ property: z.string(), keys: z.array(KeyframeSchema).min(1) }))
		.default([]),
});

export type TPatternMotion = z.output<typeof PatternMotionSchema>;

/** A picture that doesn't move, its loop the length a new motion starts at. */
export const STILL: TPatternMotion = { duration: 4, tracks: [] };

/** The id a picture's pattern goes by in its tracks while they're posed. */
const PICTURE_PATTERN = "pattern";

/** A picture's tracks as a document's, for the pattern group `groupId`. */
export const tracksOfMotion = (motion: TPatternMotion, groupId: string): TTrack[] =>
	motion.tracks.map((track, index) => ({
		id: `${groupId}-motion-${index}`,
		shapeId: groupId,
		property: `${PATTERN_PATH}${track.property}`,
		keys: track.keys,
	}));

/** Every time a keyframe of the motion is at, once each, in order. */
export const keyTimesOf = (motion: TPatternMotion): number[] =>
	[...new Set(motion.tracks.flatMap((track) => track.keys.map((key) => key.time)))].sort(
		(a, b) => a - b,
	);

/** A pattern group's keyframed settings in a document, as a picture's motion over its loop. */
export const motionOfGroup = (doc: Pick<TDoc, "animation">, groupId: string): TPatternMotion => ({
	duration: doc.animation.duration,
	tracks: doc.animation.tracks
		.filter(
			(track) =>
				track.shapeId === groupId && isPatternTrack(track.property) && track.keys.length > 0,
		)
		.map((track) => ({ property: track.property.slice(PATTERN_PATH.length), keys: track.keys })),
});

/**
 * A document's animation with a pattern group's settings keyframed as `motion` says, in place
 * of the keyframes they had; the very animation it had when neither has any.
 */
export const withMotionOf = (
	doc: Pick<TDoc, "animation">,
	groupId: string,
	motion: TPatternMotion,
): TDoc["animation"] => {
	const isOwn = (track: TTrack) => track.shapeId === groupId && isPatternTrack(track.property);
	const others = doc.animation.tracks.filter((track) => !isOwn(track));

	if (others.length === doc.animation.tracks.length && motion.tracks.length === 0) {
		return doc.animation;
	}

	return {
		...doc.animation,
		tracks: [
			...others,
			...tracksOfMotion(motion, groupId).map((track) => ({ ...track, id: newId() })),
		],
	};
};

/** The pattern's settings as they are at `time`: the very settings given when nothing moves. */
export const settingsAt = <T extends Omit<TPattern, "box">>(
	settings: T,
	motion: TPatternMotion,
	time: number,
): T => {
	if (motion.tracks.length === 0) {
		return settings;
	}

	const group = { id: PICTURE_PATTERN, parentId: null, pattern: settings } as unknown as TGroup;
	const animation = { tracks: tracksOfMotion(motion, PICTURE_PATTERN) } as TDoc["animation"];
	const posed = poseGroup({ animation }, group, time).pattern as unknown as T & TPattern;

	return withRestKept<Omit<TPattern, "box">>(inSteps(posed), settings) as T;
};

/** A setting's value in the settings, by its path. */
export const settingValue = (settings: object, path: string) =>
	readPath({ pattern: settings }, `${PATTERN_PATH}${path}`);

/** Whether a setting can be keyframed: a number or a colour of the settings, by its path. */
export const isKeyframable = (settings: object, path: string) =>
	settingOfProperty({ id: "", parentId: null, pattern: settings }, `${PATTERN_PATH}${path}`) !==
	undefined;
