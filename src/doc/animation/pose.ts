import { mixColors } from "#/lib/color";
import { addTo } from "#/lib/maps";
import { lerp } from "#/lib/math";

import { inheritedEffects } from "../groups";
import { mixPaints } from "../look/mixPaint";
import { DOCUMENT_ID, docOwnerOf, type TBackground, type TDoc, type TGroup } from "../schema";
import { type TEffect, type TKeyValue, type TTrack } from "../schema/animation";
import { type TShape } from "../schema/shape";

import { isPaint, pointOfProperty, surfaceOfProperty, writeProperty } from "./animatable";
import { ease } from "./easing";
import { applyEffects, effectsMovePoints } from "./effects";

/** Between two keyframe values of the same kind: numbers, positions, or colours. */
export const mixValues = (from: TKeyValue, to: TKeyValue, t: number): TKeyValue => {
	if (typeof from === "number" && typeof to === "number") {
		return lerp(from, to, t);
	}

	if (Array.isArray(from) && Array.isArray(to)) {
		return [lerp(from[0], to[0], t), lerp(from[1], to[1], t)];
	}

	if (typeof from === "string" && typeof to === "string") {
		return mixColors(from, to, Math.min(Math.max(t, 0), 1));
	}

	if (isPaint(from) && isPaint(to)) {
		return mixPaints(from, to, t);
	}

	return t < 1 ? from : to;
};

/**
 * A track's value at `time`: before its first keyframe that one's value, after its last that
 * one's, between two the first's easing takes it to the second. Undefined without keyframes.
 */
export const sampleTrack = (track: TTrack, time: number): TKeyValue | undefined => {
	const keys = track.keys;

	if (keys.length === 0) {
		return undefined;
	}

	if (time <= keys[0].time) {
		return keys[0].value;
	}

	const last = keys[keys.length - 1];

	if (time >= last.time) {
		return last.value;
	}

	for (let i = 1; i < keys.length; i++) {
		if (time < keys[i].time) {
			const from = keys[i - 1];
			const to = keys[i];
			const span = to.time - from.time;
			const t = span > 0 ? (time - from.time) / span : 1;

			return mixValues(from.value, to.value, ease(from.ease, t, from.easeCurve));
		}
	}

	return last.value;
};

/** A document's tracks by the shape they move. Remembered per track list. */
const tracksByShape = new WeakMap<TTrack[], Map<string, TTrack[]>>();

export const tracksOfShape = (doc: Pick<TDoc, "animation">, shapeId: string): TTrack[] => {
	const tracks = doc.animation.tracks;
	let byShape = tracksByShape.get(tracks);

	if (!byShape) {
		byShape = new Map();

		for (const track of tracks) {
			addTo(byShape, track.shapeId, track);
		}

		tracksByShape.set(tracks, byShape);
	}

	return byShape.get(shapeId) ?? NO_TRACKS;
};

const NO_TRACKS: TTrack[] = [];

export const trackOf = (doc: Pick<TDoc, "animation">, shapeId: string, property: string) =>
	tracksOfShape(doc, shapeId).find((track) => track.property === property);

/** How something moves: what the marks on its row in the layers list say. */
export interface IMotionKinds {
	hasKeyframes: boolean;
	hasEffects: boolean;
}

/** Whether keyframes move any of some shapes and groups, and whether effects that are on do. */
export const motionKindsOf = (
	doc: Pick<TDoc, "animation">,
	owners: Pick<TShape, "id" | "effects">[],
): IMotionKinds => ({
	hasKeyframes: owners.some((owner) =>
		tracksOfShape(doc, owner.id).some((track) => track.keys.length > 0),
	),
	hasEffects: owners.some((owner) => owner.effects.some((effect) => effect.enabled)),
});

/**
 * The group as it is at `time`. A group is keyframed like a shape, by the same paths, in tracks
 * that name the group where a shape's name the shape. One with no keyframes comes back as it is.
 */
export const poseGroup = (doc: Pick<TDoc, "animation">, group: TGroup, time: number): TGroup => {
	const tracks = tracksOfShape(doc, group.id).filter((track) => track.keys.length > 0);

	if (tracks.length === 0) {
		return group;
	}

	const posed = { ...group };

	for (const track of tracks) {
		const value = sampleTrack(track, time);

		if (value !== undefined) {
			writeProperty(posed, track.property, value, true);
		}
	}

	return posed;
};

let lastBackground: {
	tracks: TTrack[];
	background: TBackground;
	time: number;
	posed: TBackground;
} | null = null;

/**
 * The document's background at `time`. Its settings are keyframed by their paths
 * (`background.patternSize`) in tracks that name `DOCUMENT_ID`. With no keyframes it comes
 * back as it is, the very object the document holds.
 */
export const poseBackground = (
	doc: Pick<TDoc, "animation" | "background">,
	time: number,
): TBackground => {
	const tracks = tracksOfShape(doc, DOCUMENT_ID).filter((track) => track.keys.length > 0);

	if (tracks.length === 0) {
		return doc.background;
	}

	if (
		lastBackground &&
		lastBackground.tracks === doc.animation.tracks &&
		lastBackground.background === doc.background &&
		lastBackground.time === time
	) {
		return lastBackground.posed;
	}

	const posed = docOwnerOf({ background: { ...doc.background } });

	for (const track of tracks) {
		const value = sampleTrack(track, time);

		if (value !== undefined) {
			writeProperty(posed, track.property, value, true);
		}
	}

	lastBackground = {
		tracks: doc.animation.tracks,
		background: doc.background,
		time,
		posed: posed.background,
	};

	return posed.background;
};

/** Whether the document moves at all. */
export const isDocAnimated = (doc: TDoc) => {
	const { hasKeyframes, hasEffects } = motionKindsOf(doc, [
		{ id: DOCUMENT_ID, effects: [] },
		...doc.shapes,
		...doc.groups,
	]);

	return hasKeyframes || hasEffects;
};

/**
 * The shape as it is at `time`: its keyframed properties set, then its effects applied. The
 * shape itself isn't touched; a shape with nothing animated comes back as it is.
 */
export const poseShape = (
	doc: Pick<TDoc, "animation"> & Partial<Pick<TDoc, "groups">>,
	shape: TShape,
	time: number,
	/** False leaves the effects out: the shape as its keyframes alone have it, which is what editing works on. */
	withEffects = true,
): TShape => {
	const tracks = tracksOfShape(doc, shape.id).filter((track) => track.keys.length > 0);
	// What its groups' effects do to each shape by itself (the rest is done to the group as one).
	const inherited =
		withEffects && doc.groups ? inheritedEffects({ groups: doc.groups }, shape) : NO_INHERITED;
	const hasEffects =
		withEffects && (inherited.length > 0 || shape.effects.some((effect) => effect.enabled));

	if (tracks.length === 0 && !hasEffects) {
		return shape;
	}

	const movesPoints =
		(hasEffects && effectsMovePoints(shape, inherited)) ||
		tracks.some((track) => pointOfProperty(track.property) !== null);
	// Copy what posing may change, and nothing else: edges and surfaces are shared.
	const posed: TShape = {
		...shape,
		transform: { ...shape.transform },
		stroke: { ...shape.stroke, paint: { ...shape.stroke.paint } },
		glow: { ...shape.glow },
		dots: { ...shape.dots },
		fill: shape.fill ? { ...shape.fill } : null,
		points: movesPoints ? shape.points.map((point) => ({ ...point })) : shape.points,
		surfaces: tracks.some((track) => surfaceOfProperty(track.property) !== null)
			? { ...shape.surfaces }
			: shape.surfaces,
	};

	for (const track of tracks) {
		const value = sampleTrack(track, time);

		if (value === undefined) {
			continue;
		}

		writeProperty(posed, track.property, value, true);
	}

	if (hasEffects) {
		applyEffects(posed, time, doc.animation.duration);

		if (inherited.length > 0) {
			applyEffects(posed, time, doc.animation.duration, inherited);
		}
	}

	return posed;
};

const NO_INHERITED: TEffect[] = [];

/**
 * Whether anything in the document moves over its loop: a track with more than one keyframe,
 * an effect that's on, something riding a line, or stamps that flow. A still drawing has no
 * playback to offer (the link preview shows no play button or scrub bar for one).
 */
export const docMoves = (doc: TDoc) =>
	doc.animation.tracks.some((track) => track.keys.length > 1) ||
	[...doc.shapes, ...doc.groups].some(
		(owner) => owner.follow !== null || owner.effects.some((effect) => effect.enabled),
	) ||
	doc.shapes.some(
		(shape) =>
			(shape.stamps.enabled && shape.stamps.flowLaps !== 0) ||
			(shape.pixels !== undefined && shape.pixels.frames.length > 1),
	);

/** The document with nothing moving: the drawing itself, without its keyframes and effects. */
export const atRest = (doc: TDoc): TDoc => ({
	...doc,
	shapes: doc.shapes.map((shape) => {
		const still = shape.effects.length > 0 ? { ...shape, effects: [] } : shape;

		return still.pixels && still.pixels.frames.length > 1
			? { ...still, pixels: { ...still.pixels, frames: still.pixels.frames.slice(0, 1) } }
			: still;
	}),
	groups: doc.groups.map((group) => (group.effects.length > 0 ? { ...group, effects: [] } : group)),
	animation: { ...doc.animation, tracks: [] },
});
