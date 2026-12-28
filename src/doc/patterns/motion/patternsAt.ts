import { poseGroup, tracksOfShape } from "#/doc/animation/pose";
import { withRestKept } from "#/doc/finishes/finishInk";
import { type TDoc, type TGroup } from "#/doc/schema";
import { type TPaint } from "#/doc/schema/paint";
import { type TShape } from "#/doc/schema/shape";

import { patternKindOf } from "../kinds/kinds";
import { type TPattern } from "../patternSchema";
import { hiddenOfPattern, withPatternRemade } from "../remake";

/**
 * Patterns that move. A pattern group's settings take keyframes like any group's, by their
 * paths (`pattern.size`, `pattern.colors.2`, `pattern.lineDashOffset`), and a pattern whose
 * settings have keyframes is drawn from its settings as they are at the time asked: its shapes
 * made again by `withPatternRemade()`, as Change pattern makes them, so they keep their ids and
 * whatever is set on them. A pattern without keyframes is drawn from the shapes the document
 * holds, so a still pattern is drawn exactly as before.
 */

export const PATTERN_PATH = "pattern.";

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
export const inSteps = <T extends Pick<TPattern, "kind" | "flowShift" | "pixelLand">>(
	settings: T,
): T => {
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
