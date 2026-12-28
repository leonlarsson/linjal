import { z } from "zod";

import { readPath, settingOfProperty, writePath } from "../animation/animatable";
import { poseGroup, tracksOfShape } from "../animation/pose";
import { withoutRest, withRestKept } from "../finishes/finishInk";
import { lampsOf } from "../finishes/finishSettings";
import { newId } from "../ids";
import { type TDoc, type TGroup } from "../schema";
import { KeyframeSchema, type TKeyValue, type TTrack } from "../schema/animation";
import { type TPaint } from "../schema/paint";
import { type TShape } from "../schema/shape";

import { canTurnColors } from "./colors";
import { movesOf } from "./engraving/engravingLook";
import { patternKindOf } from "./kinds/kinds";
import { linesAreOn } from "./lines";
import { whyNoMapFlow } from "./map/map";
import { MOST_SQUARES } from "./oneLine/oneLineCourse";
import type { TPattern } from "./patternSchema";
import { hasLife } from "./pixelLand/pixelDealt";
import { hiddenOfPattern, withPatternRemade } from "./remake";
import {
	isAngleOfColors,
	whyLineStyleIsOff,
	whyNoAngle,
	whyNoLineWidth,
} from "./settings/whyGreyed";
import { whyNoSwell } from "./shared/marks";
import { isRepeating, whyNoGrowing, whyNoTurning } from "./shared/repeats";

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
export const movingPatternsOf = (doc: Pick<TDoc, "groups" | "animation">): TGroup[] =>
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

/**
 * The settings with what goes round on the last of its kind's steps, for a kind drawn as if frame
 * by frame: the frames of a loop that are alike then have the very same settings.
 */
const inSteps = <T extends Pick<TPattern, "kind" | "flowShift" | "pixelLand">>(settings: T): T => {
	const steps = patternKindOf(settings.kind).flowSteps;

	if (!steps) {
		return settings;
	}

	const stepOf = (shift: number) => Math.floor(shift * steps + 1e-6) / steps;
	const { flowShift, pixelLand } = settings;

	return {
		...settings,
		flowShift: stepOf(flowShift),
		pixelLand: { ...pixelLand, dayShift: stepOf(pixelLand.dayShift) },
	};
};

/** A pattern's settings at a time: its own, with its keyframes applied. */
export const posePatternOf = (
	doc: Pick<TDoc, "animation">,
	group: TGroup,
	time: number,
): TPattern | null => {
	const { pattern } = poseGroup(doc, group, time);

	return pattern && group.pattern && withRestKept(inSteps(pattern), group.pattern);
};

/**
 * How much of what's made is kept per document, by what the shapes made hold (`weightOf()`): every
 * frame of a light pattern's loop, so playing it again makes nothing, and the last few of a heavy
 * one, whose hundreds of frames would take all the memory there is. Each shares every shape but
 * the pattern's own with the document.
 */
const MOST_KEPT_WEIGHT = 400_000;
let mostKeptWeight = MOST_KEPT_WEIGHT;

/** Keeps no more than the latest, where no frame is asked for twice (a worker that exports). */
export const keepOnlyLatestFrame = () => {
	mostKeptWeight = 0;
};

/** What a shape takes besides its points and colors, as so many points. */
const SHAPE_WEIGHT = 12;

const stopsIn = (paint: TPaint | null) => (paint && "stops" in paint ? paint.stops.length : 0);

/** How much a shape holds, in points: the stops of its gradients weigh as much, and can be many more. */
const weightOf = ({ points, fill, stroke, surfaces }: TShape) =>
	SHAPE_WEIGHT +
	points.length +
	stopsIn(fill) +
	stopsIn(stroke.paint) +
	Object.values(surfaces).reduce((sum, paint) => sum + 1 + stopsIn(paint), 0);

/** And how many frames, however light. */
const KEPT_FRAMES = 360;

interface IMadeAt {
	result: Pick<TDoc, "shapes" | "groups">;
	weight: number;
}

/** Per document's shapes, the shapes and groups made for each set of posed settings, latest last. */
const made = new WeakMap<TDoc["shapes"], { frames: Map<string, IMadeAt>; weight: number }>();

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
	// What's hidden whole isn't seen, whatever its settings come to.
	const moving = movingPatternsOf(doc).filter((group) => hiddenOfPattern(doc, group) !== "all");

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
	const kept = made.get(doc.shapes) ?? { frames: new Map<string, IMadeAt>(), weight: 0 };
	made.set(doc.shapes, kept);
	const known = kept.frames.get(key);

	if (known) {
		return { ...doc, ...known.result };
	}

	const { shapes, groups } = changed.reduce<Pick<TDoc, "shapes" | "groups">>(
		(sofar, { group, pattern }) => withPatternRemade(sofar, group.id, pattern as TPattern),
		{ shapes: doc.shapes, groups: doc.groups },
	);
	const before = new Set(doc.shapes);
	const weight = shapes.reduce((sum, shape) => sum + (before.has(shape) ? 0 : weightOf(shape)), 0);
	kept.frames.set(key, { result: { shapes, groups }, weight });
	kept.weight += weight;

	for (const [oldest, { weight: freed }] of kept.frames) {
		const isPast = kept.weight > mostKeptWeight || kept.frames.size > KEPT_FRAMES;

		if (!isPast || kept.frames.size === 1) {
			break;
		}

		kept.frames.delete(oldest);
		kept.weight -= freed;
	}

	return { ...doc, shapes, groups };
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
const isRaisedByAdding = ({ opArt: before }: TSettings, { opArt: after }: TSettings) =>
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

/** How a preset is set: how many times it goes round in a loop, and how far. */
export interface IPresetTune {
	speed: number;
	amount: number;
}

/** The most times a preset goes round in one loop. */
export const MOST_PRESET_SPEED = 8;

type TSettings = Omit<TPattern, "box">;

/** A preset's Amount: how far it goes, as the field shows it. */
export interface IPresetAmount {
	label: string;
	hint: string;
	min: number;
	max: number;
	step: number;
	suffix: string;
	start: number;
	/** What it starts at in these settings, where that isn't `start`. */
	startOf?: (settings: TSettings) => number;
	/**
	 * The setting it is, when it's one of the pattern's own (Drift's reach), as the field shows
	 * it from the setting and back; left out, it's in the preset's keyframes.
	 */
	setting?: {
		read: (settings: TSettings) => number;
		write: (amount: number) => Partial<TSettings>;
	};
}

/** Every preset there is. Each has an icon in the panel, which the type of its list there asks for. */
export type TMotionPresetId =
	| "march"
	| "cycle"
	| "breathe"
	| "turn"
	| "drift"
	| "flow"
	| "day"
	| "draw"
	| "pulse"
	| "grain"
	| "orbit"
	| "shimmer"
	| "light"
	| "typing"
	| "glass"
	| "grow"
	| "roll"
	| "fault"
	| "flicker";

/**
 * One of the ways a pattern moves that's a click away. Each moves one setting, so any of them
 * can be on at once, each with its own speed and amount: its tracks are made from those, and
 * read back from them (`tuneOf()`), so nothing but the keyframes is kept.
 */
export interface IPatternMotionPreset {
	id: TMotionPresetId;
	name: string;
	/** What it does, in a sentence. */
	hint: string;
	/** What it does to these settings, where that differs from kind to kind. */
	hintOf?: (settings: TSettings) => string;
	/** The setting it moves; `movedBy()` is which one in some settings. */
	property: string;
	/**
	 * The same in these settings, where it's another in some kinds or one of a list's: null when
	 * there's none to move.
	 */
	propertyIn?: (settings: TSettings) => string | null;
	/** How long a loop it needs in these settings to go at a pleasant pace, where the usual is too short. */
	lengthFor?: (settings: TSettings) => number | null;
	/** It gives the loop that length though others are on already, if theirs is shorter. */
	stretchesLoop?: boolean;
	/** Why it can't move these settings, or null when it can. */
	whyOff: (settings: TSettings) => string | null;
	amount?: IPresetAmount;
	/** Its track over a loop of `duration`. */
	trackFor: (settings: TSettings, duration: number, tune: IPresetTune) => TPatternTrack;
	/** How it's set, if `track` is its own, else null (keyframes of someone's own). */
	tuneOf: (track: TPatternTrack, settings: TSettings, duration: number) => IPresetTune | null;
}

type TPatternTrack = TPatternMotion["tracks"][number];

/** The setting a preset moves in these settings. */
const movedBy = (
	{ property, propertyIn }: Pick<IPatternMotionPreset, "property" | "propertyIn">,
	settings: TSettings,
) => propertyIn?.(settings) ?? property;

const isNear = (a: number, b: number) => Math.abs(a - b) < 1e-6;

/** From one value on by `laps` whole steps of `unit` over the loop, at an even pace, so it loops. */
const evenly = (property: string, from: number, by: number, duration: number) => ({
	property,
	keys: [
		{ id: `${property}-0`, time: 0, value: from, ease: "linear" as const },
		{ id: `${property}-1`, time: duration, value: from + by, ease: "linear" as const },
	],
});

/** How many whole steps of `unit` an even track goes on by, or null when it isn't one. */
const lapsOf = (track: TPatternTrack, duration: number, unit: number) => {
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
const outAndBack = (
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
const outAndBackOf = (track: TPatternTrack, duration: number) => {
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

const usesOf = (settings: TSettings) => patternKindOf(settings.kind).uses;

/** The kinds whose lines and land come from the noise that Drift moves. */
/** What moves in an engraving as it flows, and in how many seconds it's back, by its style. */
const ENGRAVING_FLOWS: Record<ReturnType<typeof movesOf>, { hint: string; seconds: number }> = {
	light: { hint: "The light is carried all the way round, and the shadows swing.", seconds: 16 },
	forms: { hint: "What stands there turns, and the light stays.", seconds: 16 },
	cloth: { hint: "The cloth moves in its folds.", seconds: 12 },
	sky: { hint: "Rays go round the light, and the swell rolls in.", seconds: 20 },
};

const DRIFTING = ["truchet", "contours", "flow", "heatmap", "dither", "oneLine"];

/** Why Drift moves nothing in these settings, or null when it does. */
const whyNoDrift = (settings: TSettings) => {
	if (settings.kind === "ridgelines") {
		return null;
	}

	if (!DRIFTING.includes(settings.kind)) {
		return "Only Contours, Truchet, Flow, Heat map, Dither, Ridgelines and One line drift.";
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

/** Why a Split color's colors can't draw further apart, or null when they can. */
const whyNoParting = ({ split, colors }: TSettings) =>
	split.distance === 0
		? "Turn up Distance first."
		: colors.length < 3
			? "Add another color first: one alone can't part."
			: null;

/** Why Flow moves nothing in these settings, or null when it does. */
const whyNoFlow = (settings: TSettings) => {
	if (settings.kind === "heatmap") {
		const { pulseStrength, pathCount, specks, connections } = settings.heat;

		return (pulseStrength > 0 && pathCount > 0) ||
			specks.some((one) => one.twinkle > 0 && one.count > 0) ||
			connections.some((one) => one.sway > 0 || (one.pulseStrength > 0 && one.pulseSpeed !== 0))
			? null
			: "Turn up Pulses or Twinkle first.";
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
			"circuitBoard",
			"turing",
		].includes(settings.kind)
	) {
		return null;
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

/** The size of picture a loop's pace is worked out for, since the settings don't say their own. */
const USUAL_AREA = 1920 * 1080;

/** About how long One line's line is, in px. */
const lengthOfLine = ({ size }: TSettings) =>
	USUAL_AREA / Math.max(size, Math.sqrt(USUAL_AREA / MOST_SQUARES));

/** As whole seconds, no longer than a loop can be set to. */
const loopOf = (seconds: number) => Math.round(Math.min(Math.max(seconds, 4), 20));

/**
 * How long One line's loop is for what runs along it to be easy to follow, the quickest of it: a
 * pulse goes on to where the next one was, as often as its speed says, a swell to the next swell.
 */
const loopOfFlow = (settings: TSettings) => {
	const { pulses, swells } = settings.oneLine;
	const places = pulses
		.filter(({ strength }) => strength > 0)
		.map(({ count, speed }) => Math.abs(speed) / count);
	const spacings = swells.filter(({ strength }) => strength > 0).map(({ spacing }) => spacing);

	return places.some((share) => share > 0)
		? loopOf((lengthOfLine(settings) * Math.max(...places)) / 700)
		: loopOf((Math.max(...spacings, 6) * settings.size) / 90);
};

/** A preset that goes on through whole steps of a setting, as often as its speed says. */
const going = (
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
const swaying = (
	preset: Omit<IPatternMotionPreset, "trackFor" | "tuneOf"> & { amount: IPresetAmount },
	peakOf: (from: number, amount: number, settings: TSettings) => number,
	/** The amount a far value came of, or null where none does. */
	amountOf: (from: number, to: number, settings: TSettings) => number | null,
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

const DRAW_SHIFT = "oneLine.drawShift";

/** What Draw moves: One line's own line, or the first line that sweeps over a Spectrogram. */
const sweepOrLine = ({ kind, spectrogram }: TSettings) => {
	const [sweep] = spectrogram.sweeps;

	return kind !== "spectrogram" ? DRAW_SHIFT : sweep ? `spectrogram.sweeps.${sweep.id}.at` : null;
};

const CITY_HOUR = "city.hour";
const LAND_DAY = "pixelLand.dayShift";

/**
 * How a city's day goes by: by which hour it has come how far, as a share of it. Noon and the
 * dead of night are over sooner than dawn, and dusk, the best of it, has the most time.
 */
const DAY_PACE = [
	{ hour: 4, share: 0 },
	{ hour: 8, share: 0.18 },
	{ hour: 14.5, share: 0.36 },
	{ hour: 21.5, share: 0.79 },
	{ hour: 28, share: 1 },
];
const [DAWN] = DAY_PACE;

/** How many days have gone by at an hour, counted from a dawn. */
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
const daysFrom = (from: number, days: number, duration: number) => {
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
const typingTurnsIn = (duration: number) => Math.max(Math.round(duration / 3), 1);

/** How many turns grain goes through in a loop to be another twelve times a second. */
const grainTurnsIn = (duration: number) => Math.max(Math.round(duration), 1);

/** How many ribs glass moves on by in a loop. */
const glassRibsIn = (duration: number) => Math.max(Math.round(duration / 2), 1);

const FLICKER = "scanlines.flickerShift";
const flickerTurnsIn = (duration: number) => Math.max(Math.round(duration / 2), 1);

/** How often split colors go round each other in a loop. */
const orbitTurnsIn = (duration: number) => Math.max(Math.round(duration / 4), 1);
const splitOf = ({ finishes }: TSettings) => finishes.find((one) => one.kind === "split");

/** How often dithered dots go round in a loop: checks change eight times a second. */
const shimmerTurnsIn = (duration: number) => Math.max(Math.round(duration / 2), 1);

/** The first lamp there is, and the setting that says how far across it is. */
const firstLampOf = ({ finishes }: TSettings) => {
	const [lamp] = lampsOf({ finishes });

	return lamp ? { path: `finishes.${lamp.id}.x`, x: lamp.x } : null;
};

const GROWTH = "botanical.growth";
const GROWN = "growth.grown";

/** How much of what grows is there, on the kinds that do. */
const grownShareOf = ({ kind, growth, botanical }: TSettings) =>
	kind === "growth" ? growth.grown : botanical.growth;

/**
 * When in a round of growing what's there stops waiting, has gone back, and sets out again, as shares
 * of the round. It starts and ends in full bloom, which is what a still of its first frame shows.
 */
const [WAITS, GONE, SETS_OUT] = [0.18, 0.38, 0.41];

/** What breathes in a kind whose size can't: a setting of its own that grows a little and comes back. */
interface IBreath {
	path: string;
	hint: string;
	/** How long a loop it takes, in seconds. */
	seconds: number;
	/** How much it grows by to begin with, in percent. */
	amount: number;
	/** What it's rounded to, and the most the setting takes. */
	step: number;
	most: number;
	/** It rises by so much of the whole instead of by a share of what it is, which may be nothing. */
	adds?: boolean;
	whyOff?: (settings: TSettings) => string | null;
}

const BREATHS: Partial<Record<TSettings["kind"], IBreath>> = {
	guilloche: {
		path: "guilloche.relief",
		hint: "Petals and waves reach further out and settle again.",
		seconds: 8,
		amount: 30,
		step: 0.01,
		most: 2,
	},
	splitColor: {
		path: "split.distance",
		hint: "The colors draw further apart, and come together again.",
		seconds: 6,
		amount: 90,
		step: 0.0001,
		most: 0.3,
		whyOff: (settings) => whyNoParting(settings),
	},
	lightBars: {
		path: "lightBars.width",
		hint: "Every copy widens over its neighbors, and narrows again.",
		seconds: 8,
		amount: 60,
		step: 0.01,
		most: 6,
	},
	glassLights: {
		path: "glassLights.split",
		hint: "The colors part at the rims, and come back together.",
		seconds: 8,
		amount: 60,
		step: 0.01,
		most: 1,
	},
	turing: {
		path: "turing.ink",
		hint: "The ink swells until ridges meet, and draws back.",
		seconds: 10,
		amount: 12,
		step: 0.01,
		most: 0.96,
	},
	circuitBoard: {
		path: "circuitBoard.traceWidth",
		hint: "Traces widen until they all but meet, and thin again.",
		seconds: 8,
		amount: 40,
		step: 0.01,
		most: 0.9,
	},
	map: {
		path: "map.seaLevel",
		hint: "The tide comes in over the land, and goes out again.",
		seconds: 12,
		amount: 16,
		step: 0.001,
		most: 1,
		adds: true,
	},
	coral: {
		path: "coral.grown",
		hint: "It shrinks back towards its first outline, and grows again.",
		seconds: 12,
		amount: 40,
		step: 0.01,
		most: 0.9,
	},
	figures: {
		path: "figures.size",
		hint: "The figure grows in its room, and shrinks again.",
		seconds: 8,
		amount: 15,
		step: 0.01,
		most: 4,
	},
	readouts: {
		path: "readouts.zoom",
		hint: "What each card shows grows in its frame, and shrinks again.",
		seconds: 8,
		amount: 40,
		step: 0.01,
		most: 4,
	},
	ascii: {
		path: "ascii.characterScale",
		hint: "Every character grows where it is, and shrinks again.",
		seconds: 4,
		amount: 30,
		step: 0.01,
		most: 3,
	},
};

/** What grew goes back into the ground, and grows again, `times` times over the loop. */
const grownAgain = (
	property: string,
	whole: number,
	least: number,
	duration: number,
	times: number,
) => {
	const round = duration / times;
	const keys = Array.from({ length: times }, (_, i) => [
		{ at: i, value: whole, ease: "easeInOut" as const },
		{ at: i + WAITS, value: whole, ease: "easeInOut" as const },
		{ at: i + GONE, value: least, ease: "linear" as const },
		{ at: i + SETS_OUT, value: least, ease: "linear" as const },
	]).flat();

	return {
		property,
		keys: [...keys, { at: times, value: whole, ease: "linear" as const }].map(
			({ at, ...key }, index) => ({ id: `${property}-${index}`, time: at * round, ...key }),
		),
	};
};

const roundTo = (value: number, step: number) => Math.round(value / step) * step;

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
											: settings.kind === "spectrogram"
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

			return Math.min(roundTo(to, step), most);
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
																					: kind === "circuitBoard"
																						? "Light runs along the traces, from pad to pad."
																						: kind === "turing"
																							? "Waves go through the ridges, which swell and sway."
																							: kind === "map"
																								? "Planes, ships and trains set out, the weather goes over, and what climbs or scans does."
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
			// A tape runs past whole in a loop, all its length; a line goes from the horizon to the front.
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
												: // A repeat for each ink, slowly: a high contrast that hurries by flickers.
													settings.kind === "opArt"
													? 8 *
														(settings.opArt.inksBy === "turn"
															? Math.max(settings.colors.length - 1, 1)
															: 1)
													: settings.kind === "engraving"
														? ENGRAVING_FLOWS[movesOf(settings.variant)].seconds
														: settings.kind === "spectrogram"
															? 20
															: ["scanlines", "growth"].includes(settings.kind)
																? 8
																: ["splitColor", "lightBars", "glassLights"].includes(settings.kind)
																	? 12
																	: null,
			whyOff: whyNoFlow,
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
		whyOff: ({ kind }) =>
			kind === "isometricCity" || kind === "pixelLand"
				? null
				: "Only Isometric city and Pixel land have a day.",
		trackFor: ({ kind, city, pixelLand }, duration, { speed }) =>
			kind === "pixelLand"
				? evenly(LAND_DAY, pixelLand.dayShift, speed, duration)
				: daysFrom(city.hour, speed, duration),
		tuneOf: (track, { kind }, duration) => {
			const { keys } = track;

			if (kind === "pixelLand") {
				const laps = lapsOf(track, duration, 1);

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
		trackFor: (settings, duration, { speed }) => {
			const path = sweepOrLine(settings) ?? DRAW_SHIFT;

			return evenly(path, settingValue(settings, path) as number, speed, duration);
		},
		tuneOf: (track, _settings, duration) => {
			const speed = lapsOf(track, duration, 1);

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
				: "Plants go back into the ground and grow again: stems, then leaves, and flowers open last.",
		property: GROWTH,
		propertyIn: ({ kind }) => (kind === "growth" ? GROWN : GROWTH),
		lengthFor: ({ kind }) => (kind === "growth" ? 10 : 16),
		whyOff: (settings) =>
			!["botanical", "growth"].includes(settings.kind)
				? "Only Botanical and Growth grow."
				: grownShareOf(settings) === 0
					? "Turn up Grown first: it's under Animate."
					: null,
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
			const property = settings.kind === "growth" ? GROWN : GROWTH;

			return grownAgain(property, whole, Math.min(amount / 100, whole), duration, speed);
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
			evenly(FLICKER, scanlines.flickerShift, speed * flickerTurnsIn(duration), duration),
		tuneOf: (track, _settings, duration) => {
			const speed = lapsOf(track, duration, flickerTurnsIn(duration));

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
		(from, amount) => Math.min(roundTo(from * amount, 0.1), 40),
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

			return evenly(
				`finishes.${grain?.id}.shift`,
				grain?.shift ?? 0,
				speed * grainTurnsIn(duration),
				duration,
			);
		},
		tuneOf: (track, _settings, duration) => {
			const speed = lapsOf(track, duration, grainTurnsIn(duration));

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

			return evenly(
				`finishes.${split?.id}.shift`,
				split?.shift ?? 0,
				speed * orbitTurnsIn(duration),
				duration,
			);
		},
		tuneOf: (track, _settings, duration) => {
			const speed = lapsOf(track, duration, orbitTurnsIn(duration));

			return speed === null ? null : { speed, amount: 0 };
		},
	},
	{
		id: "shimmer",
		name: "Shimmer",
		hint: "The dots between two colors keep changing places.",
		property: "finishes.pixels1.shift",
		propertyIn: ({ finishes }) => {
			const pixels = finishes.find(({ kind }) => kind === "pixels");

			return pixels ? `finishes.${pixels.id}.shift` : null;
		},
		whyOff: (settings) => {
			const pixels = settings.finishes.find((one) => one.kind === "pixels");

			return isRepeating(settings)
				? "A tile that repeats has no finishes."
				: !pixels
					? "Needs pixels: add them under Finish."
					: pixels.dither === 0
						? "Needs dither: turn Dither up under Finish."
						: null;
		},
		trackFor: (settings, duration, { speed }) => {
			const pixels = settings.finishes.find((one) => one.kind === "pixels");

			return evenly(
				`finishes.${pixels?.id}.shift`,
				pixels?.shift ?? 0,
				speed * shimmerTurnsIn(duration),
				duration,
			);
		},
		tuneOf: (track, _settings, duration) => {
			const speed = lapsOf(track, duration, shimmerTurnsIn(duration));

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

			return evenly(
				`finishes.${typed?.id}.shift`,
				typed?.shift ?? 0,
				speed * typingTurnsIn(duration),
				duration,
			);
		},
		tuneOf: (track, _settings, duration) => {
			const speed = lapsOf(track, duration, typingTurnsIn(duration));

			return speed === null ? null : { speed, amount: 0 };
		},
	},
	{
		id: "glass",
		name: "Slide glass",
		hint: "The ribs slide along over the picture, which stays where it is.",
		property: "finishes.glass1.shift",
		propertyIn: ({ finishes }) => {
			const glass = finishes.find(({ kind }) => kind === "glass");

			return glass ? `finishes.${glass.id}.shift` : null;
		},
		whyOff: (settings) =>
			isRepeating(settings)
				? "A tile that repeats has no finishes."
				: settings.finishes.some(({ kind }) => kind === "glass")
					? null
					: "Needs glass: add Ribbed glass under Finish.",
		// A rib on every two seconds, whatever the loop's length.
		trackFor: (settings, duration, { speed }) => {
			const glass = settings.finishes.find((one) => one.kind === "glass");

			return evenly(
				`finishes.${glass?.id}.shift`,
				glass?.shift ?? 0,
				speed * glassRibsIn(duration),
				duration,
			);
		},
		tuneOf: (track, _settings, duration) => {
			const speed = lapsOf(track, duration, glassRibsIn(duration));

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
			// Towards the side with more room for it.
			const to = roundTo(x + (x > 0.5 ? -amount : amount) / 100, 0.001);

			return outAndBack(path, x, to, duration, speed);
		},
		tuneOf: (track, _settings, duration) => {
			const read = outAndBackOf(track, duration);

			return read && { speed: read.times, amount: Math.round(Math.abs(read.to - read.from) * 100) };
		},
	},
];

/** A preset's speed and amount when it's first switched on. */
export const startingTune = (preset: IPatternMotionPreset, settings: TSettings): IPresetTune => ({
	speed: 1,
	amount:
		preset.amount?.setting?.read(settings) ??
		preset.amount?.startOf?.(settings) ??
		preset.amount?.start ??
		0,
});

/** The presets that are on in the motion, each with how it's set, by their ids. */
export const presetsOn = (settings: TSettings, motion: TPatternMotion) => {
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
const propertiesOf = (on: Map<string, IPresetTune>, settings: TSettings) =>
	new Set(
		PATTERN_MOTIONS.filter((preset) => on.has(preset.id)).map((preset) =>
			movedBy(preset, settings),
		),
	);

/** Whether the motion has keyframes no preset made (someone's own, which a preset replaces). */
export const hasOwnKeys = (settings: TSettings, motion: TPatternMotion) => {
	const on = presetsOn(settings, motion);
	const presetProperties = propertiesOf(on, settings);

	return motion.tracks.some((track) => !presetProperties.has(track.property));
};

/** The motion with a preset switched on as `tune` sets it (in place of any track of its setting), or off. */
export const withPreset = (
	motion: TPatternMotion,
	settings: TSettings,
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
export const withMovedKept = <T extends TSettings>(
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
export const withMovingSkyKept = <T extends TSettings>(
	motion: TPatternMotion,
	before: TSettings,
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
	before: TSettings,
	after: TSettings,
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
