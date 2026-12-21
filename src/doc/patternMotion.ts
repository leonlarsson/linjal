import { z } from "zod";

import { readPath, settingOfProperty, writePath } from "./animatable";
import { newId } from "./ids";
import { linesAreOn, patternKindOf, turnedColors, whyLeftOut, withPatternRemade } from "./patterns";
import { poseGroup, tracksOfShape } from "./pose";
import {
	KeyframeSchema,
	type TDoc,
	type TGroup,
	type TKeyValue,
	type TPattern as TPatternOptions,
	type TTrack,
} from "./schema";

/**
 * Patterns that move. A pattern group's settings take keyframes like any group's, by their
 * paths (`pattern.size`, `pattern.colors.2`, `pattern.lineDashOffset`), and a pattern whose
 * settings have keyframes is drawn from its settings as they are at the time asked: its shapes
 * made again by `withPatternRemade()`, as Change pattern makes them, so they keep their ids and
 * whatever is set on them. A pattern without keyframes is drawn from the shapes the document
 * holds, so a still pattern is drawn exactly as before.
 */

const PATTERN_PATH = "pattern.";

/** Whether a track moves a pattern's settings. */
export const isPatternTrack = (property: string) => property.startsWith(PATTERN_PATH);

/** The pattern groups whose settings have keyframes. */
const movingPatternsOf = (doc: Pick<TDoc, "groups" | "animation">): TGroup[] =>
	doc.animation.tracks.length === 0
		? []
		: doc.groups.filter(
				(group) =>
					group.pattern !== null &&
					tracksOfShape(doc, group.id).some(
						(track) => track.keys.length > 0 && isPatternTrack(track.property),
					),
			);

/** Whether anything in the document is a pattern that moves. */
export const hasMovingPatterns = (doc: Pick<TDoc, "groups" | "animation">) =>
	movingPatternsOf(doc).length > 0;

/** A pattern's settings at a time: its own, with its keyframes applied. */
export const posePatternOf = (
	doc: Pick<TDoc, "animation">,
	group: TGroup,
	time: number,
): TPatternOptions | null => poseGroup(doc, group, time).pattern;

/**
 * How many made pictures are kept per document: a loop's frames at a smooth rate, so playing
 * it again makes nothing. Each one shares every shape but the pattern's own with the document.
 */
const KEPT_FRAMES = 360;

/** Per document's shapes, the shapes and groups made for each set of posed settings. */
const made = new WeakMap<TDoc["shapes"], Map<string, Pick<TDoc, "shapes" | "groups">>>();

/** Documents this made, which are already as they are at their time. */
const posedDocs = new WeakSet<TDoc>();
let last: { doc: TDoc; time: number; posed: TDoc } | null = null;

/**
 * The document with every pattern that moves made as it is at `time`. The very document it
 * was given when nothing moves, so everything downstream keeps what it kept.
 */
export const withPatternsAt = (doc: TDoc, time: number): TDoc => {
	if (posedDocs.has(doc)) {
		return doc;
	}
	if (last && last.doc === doc && last.time === time) {
		return last.posed;
	}
	const posed = posedAt(doc, time);
	if (posed !== doc) {
		posedDocs.add(posed);
	}
	last = { doc, time, posed };
	return posed;
};

const posedAt = (doc: TDoc, time: number): TDoc => {
	const moving = movingPatternsOf(doc);
	if (moving.length === 0) {
		return doc;
	}
	const posed = moving.map((group) => ({ group, pattern: posePatternOf(doc, group, time) }));
	// Settings that come out as the group holds them need nothing made.
	const changed = posed.filter(({ group, pattern }) => pattern && pattern !== group.pattern);
	if (changed.length === 0) {
		return doc;
	}
	const key = JSON.stringify(changed.map(({ group, pattern }) => [group.id, pattern]));
	let kept = made.get(doc.shapes);
	if (!kept) {
		kept = new Map();
		made.set(doc.shapes, kept);
	}
	let result = kept.get(key);
	if (!result) {
		result = changed.reduce<Pick<TDoc, "shapes" | "groups">>(
			(sofar, { group, pattern }) => withPatternRemade(sofar, group.id, pattern as TPatternOptions),
			{ shapes: doc.shapes, groups: doc.groups },
		);
		if (kept.size >= KEPT_FRAMES) {
			kept.delete(kept.keys().next().value as string);
		}
		kept.set(key, result);
	}
	return { ...doc, shapes: result.shapes, groups: result.groups };
};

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
export const settingsAt = <T extends Omit<TPatternOptions, "box">>(
	settings: T,
	motion: TPatternMotion,
	time: number,
): T => {
	if (motion.tracks.length === 0) {
		return settings;
	}
	const group = { id: PICTURE_PATTERN, parentId: null, pattern: settings } as unknown as TGroup;
	const animation = { tracks: tracksOfMotion(motion, PICTURE_PATTERN) } as TDoc["animation"];
	return poseGroup({ animation }, group, time).pattern as unknown as T;
};

/** A setting's value in the settings, by its path. */
export const settingValue = (settings: object, path: string) =>
	readPath({ pattern: settings }, `${PATTERN_PATH}${path}`);

/** Whether a setting can be keyframed: a number or a colour of the settings, by its path. */
export const isKeyframable = (settings: object, path: string) =>
	settingOfProperty({ id: "", parentId: null, pattern: settings }, `${PATTERN_PATH}${path}`) !==
	undefined;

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
 * An edit of the settings as they're shown at `time`: a setting with keyframes changes by a
 * keyframe there, as a keyframed field does in the editor; the rest change the settings
 * themselves. Returns both, each the very one given when it's unchanged.
 */
export const withSettingsEdit = <T extends Omit<TPatternOptions, "box">>(
	settings: T,
	motion: TPatternMotion,
	shown: T,
	next: T,
	time: number,
): { settings: T; motion: TPatternMotion } => {
	let moved = motion;
	let base = next;
	for (const { property } of motion.tracks) {
		const value = settingValue(next, property);
		if (value === null) {
			continue;
		}
		if (JSON.stringify(value) !== JSON.stringify(settingValue(shown, property))) {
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

/** One of the ways a pattern moves that's a click away: tracks made for its settings. */
export interface IPatternMotionPreset {
	id: string;
	name: string;
	/** What it does, in a sentence. */
	hint: string;
	/** Why it can't move these settings, or null when it can. */
	whyOff: (settings: Omit<TPatternOptions, "box">) => string | null;
	/** Its tracks over a loop of `duration`. */
	tracksFor: (settings: Omit<TPatternOptions, "box">, duration: number) => TPatternMotion["tracks"];
}

/** A track from one value to another over the loop, at an even pace, so it loops on. */
const evenly = (property: string, from: number, to: number, duration: number) => ({
	property,
	keys: [
		{ id: `${property}-0`, time: 0, value: from, ease: "linear" as const },
		{ id: `${property}-1`, time: duration, value: to, ease: "linear" as const },
	],
});

/** A track out to a value and back, eased at both ends, so it loops on. */
const outAndBack = (property: string, from: number, to: number, duration: number) => ({
	property,
	keys: [
		{ id: `${property}-0`, time: 0, value: from, ease: "easeInOut" as const },
		{ id: `${property}-1`, time: duration / 2, value: to, ease: "easeInOut" as const },
		{ id: `${property}-2`, time: duration, value: from, ease: "easeInOut" as const },
	],
});

const usesOf = (settings: Omit<TPatternOptions, "box">) => patternKindOf(settings.kind).uses;

/** The kinds whose lines and land come from the noise that Drift moves. */
const DRIFTING = ["contours", "flow"];

export const PATTERN_MOTIONS: IPatternMotionPreset[] = [
	{
		id: "march",
		name: "March",
		hint: "Dashes and dots run along the lines.",
		whyOff: (settings) =>
			!linesAreOn(settings)
				? "Needs lines: turn them on under Lines."
				: settings.lineStyle === "solid"
					? "Needs dashed or dotted lines."
					: null,
		tracksFor: (settings, duration) => [
			evenly("lineDashOffset", settings.lineDashOffset, settings.lineDashOffset + 1, duration),
		],
	},
	{
		id: "cycle",
		name: "Cycle colors",
		hint: "Each color turns into the next, round and round.",
		whyOff: (settings) =>
			turnedColors({ ...settings, colorOffset: 0.5 }) === settings.colors
				? "Needs more colors to turn through."
				: null,
		tracksFor: (settings, duration) => [
			evenly("colorOffset", settings.colorOffset, settings.colorOffset + 1, duration),
		],
	},
	{
		id: "breathe",
		name: "Breathe",
		hint: "Grows a little and comes back.",
		whyOff: (settings) => (usesOf(settings).includes("size") ? null : "This kind has no size."),
		tracksFor: (settings, duration) => [
			outAndBack("size", settings.size, Math.round(settings.size * 1.25 * 10) / 10, duration),
		],
	},
	{
		id: "turn",
		name: "Turn",
		hint: "Turns all the way round.",
		whyOff: (settings) =>
			!usesOf(settings).includes("angle")
				? "This kind has no angle."
				: whyLeftOut(settings, "angle"),
		tracksFor: (settings, duration) => [
			evenly("angle", settings.angle, settings.angle + 360, duration),
		],
	},
	{
		id: "drift",
		name: "Drift",
		hint: "The land under the lines shifts and comes back.",
		whyOff: (settings) =>
			DRIFTING.includes(settings.kind) ? null : "Only Contours and Flow drift.",
		tracksFor: (settings, duration) => [
			evenly("fieldShift", settings.fieldShift, settings.fieldShift + 1, duration),
		],
	},
	{
		id: "pulse",
		name: "Pulse lines",
		hint: "Lines swell and thin again.",
		whyOff: (settings) => (linesAreOn(settings) ? null : "Needs lines: turn them on under Lines."),
		tracksFor: (settings, duration) => [
			outAndBack("lineWidth", settings.lineWidth, Math.min(settings.lineWidth * 2.5, 40), duration),
		],
	},
];

/** The preset the motion is, if it's exactly one for these settings, else null (still or own). */
export const presetOfMotion = (settings: Omit<TPatternOptions, "box">, motion: TPatternMotion) => {
	if (motion.tracks.length === 0) {
		return null;
	}
	const made = JSON.stringify(motion.tracks);
	return (
		PATTERN_MOTIONS.find(
			(preset) => JSON.stringify(preset.tracksFor(settings, motion.duration)) === made,
		) ?? null
	);
};
