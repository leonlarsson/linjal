import { withPatternRemade } from "./patterns";
import { poseGroup, tracksOfShape } from "./pose";
import type { TDoc, TGroup, TPattern as TPatternOptions } from "./schema";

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
