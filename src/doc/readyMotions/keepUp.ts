import { readProperty } from "../animation/animatable";
import { pathOfGroup } from "../groups";
import { type TDoc } from "../schema";
import { type TEffect, type TReadyMotion, type TTrack } from "../schema/animation";
import { type TShape } from "../schema/shape";

import { isChangedByHand, isMadeBy, readyMotionsOf, withReadyMotions } from "./index";
import { withPath } from "./stage";

/**
 * A word that a motion took apart moves as its letters, and the word itself waits hidden under
 * them. The two are kept as one thing here: a word that's written, set or coloured otherwise has
 * its letters made again, and letters coloured by hand colour the word, so neither is ever lost
 * to the other.
 */

/** A word in letters: the motion that took it apart, the hidden shape it is and its letters' group. */
interface ILetters {
	motion: TReadyMotion;
	wordId: string;
	groupId: string;
}

const lettersIn = (doc: Pick<TDoc, "animation">): ILetters[] =>
	readyMotionsOf(doc).flatMap((motion) => {
		const prefix = `${motion.id}:letters-`;

		return motion.madeIds
			.filter((id) => id.startsWith(prefix))
			.map((groupId) => ({ motion, groupId, wordId: groupId.slice(prefix.length) }));
	});

/** The word that shapes are letters of (all of the same one), and the group they're in. */
export const wordOfLetters = (
	doc: TDoc,
	shapes: Pick<TShape, "groupId">[],
): { word: TShape; groupId: string } | null => {
	const found = lettersIn(doc).find(({ groupId }) =>
		shapes.every((shape) => shape.groupId === groupId),
	);
	const word = found && doc.shapes.find((shape) => shape.id === found.wordId);

	return found && word && shapes.length > 0 ? { word, groupId: found.groupId } : null;
};

/** Whether a motion is on a shape: on the whole drawing, on it, or on a group it's in. */
const isOn = (doc: TDoc, { ownerIds }: TReadyMotion, shape: TShape) =>
	ownerIds.length === 0 ||
	[shape, ...pathOfGroup(doc, shape.groupId)].some((one) => ownerIds.includes(one.id));

/** What a shape is, but for how it's kept in the layer list. */
const isSameDrawing = (a: TShape, b: TShape) => {
	const told = ({ isHidden, isLocked, name, groupId, ...rest }: TShape) => JSON.stringify(rest);

	return a === b || told(a) === told(b);
};

const LOOK = ["fill", "stroke", "glow", "dots", "facets", "opacity", "blend", "cornerRadius"];

/** Settings of a look by their paths: a paint is one, a stroke has several. */
const lookOf = (shape: TShape): [string, unknown][] =>
	LOOK.flatMap((key): [string, unknown][] => {
		const value = shape[key as keyof TShape];

		return key !== "fill" && typeof value === "object" && value !== null
			? Object.entries(value).map(([name, own]) => [`${key}.${name}`, own])
			: [[key, value]];
	});

/** The words with what was changed alike in all of their letters: coloured as a word, it's the word's. */
const withLooksOfLetters = (before: TDoc, next: TDoc, letters: ILetters[]): TDoc => {
	const old = new Map(before.shapes.map((shape) => [shape.id, shape]));
	const words = new Map<string, TShape>();

	for (const { groupId, wordId } of letters) {
		const own = next.shapes.filter((shape) => shape.groupId === groupId);
		const word = next.shapes.find((shape) => shape.id === wordId);

		if (!word || own.length === 0 || own.some((shape) => old.get(shape.id) === shape)) {
			continue;
		}

		const were = own.map((shape) => new Map(lookOf(old.get(shape.id) ?? shape)));
		const are = own.map((shape) => new Map(lookOf(shape)));
		let changed = word;

		for (const [path, value] of are[0]) {
			const now = JSON.stringify(value);
			const isChangedInAll = are.every(
				(look, i) =>
					JSON.stringify(look.get(path)) === now && JSON.stringify(were[i].get(path)) !== now,
			);

			if (isChangedInAll) {
				changed = withPath(changed, path.split("."), value);
			}
		}

		if (changed !== word) {
			words.set(word.id, changed);
		}
	}

	return words.size === 0
		? next
		: { ...next, shapes: next.shapes.map((shape) => words.get(shape.id) ?? shape) };
};

const trackKey = ({ shapeId, property }: TTrack) => `${shapeId}|${property}`;

/**
 * Motions made anew with what was changed in them by hand put back: whatever differs from how
 * they were first made (`fresh`), where what it's on is still there. A letter that stands
 * elsewhere now goes by keyframes moved as far.
 */
const withHandChanges = (
	before: TDoc,
	fresh: TDoc,
	remade: TDoc,
	motions: TReadyMotion[],
): TDoc => {
	const isOurs = isMadeBy(motions.map((motion) => motion.id));
	const tracksOf = (doc: TDoc) =>
		new Map(
			doc.animation.tracks
				.filter((track) => isOurs(track.shapeId) || track.keys.some((key) => isOurs(key.id)))
				.map((track) => [trackKey(track), track]),
		);
	const [was, made] = [tracksOf(before), tracksOf(fresh)];
	const shapesOf = (doc: TDoc) => new Map(doc.shapes.map((shape) => [shape.id, shape]));
	const [oldShapes, freshShapes, newShapes] = [before, fresh, remade].map(shapesOf);
	const isThere = (id: string) =>
		newShapes.has(id) || remade.groups.some((group) => group.id === id);
	const changed = new Map<string, TTrack | null>();

	for (const key of new Set([...was.keys(), ...made.keys()])) {
		const [own, first] = [was.get(key), made.get(key)];
		const track = own ?? first;

		if (!track || !isThere(track.shapeId) || JSON.stringify(own) === JSON.stringify(first)) {
			continue;
		}

		const [from, to] = [oldShapes.get(track.shapeId), newShapes.get(track.shapeId)];
		const rests = [from, to].map((shape) => shape && readProperty(shape, track.property));
		const further =
			/^transform\.[xy]$/.test(track.property) &&
			typeof rests[0] === "number" &&
			typeof rests[1] === "number"
				? rests[1] - rests[0]
				: 0;
		changed.set(
			key,
			own
				? {
						...own,
						keys: own.keys.map((one) =>
							typeof one.value === "number" && further !== 0
								? { ...one, value: one.value + further }
								: one,
						),
					}
				: null,
		);
	}

	const effectsOf = (shape: TShape | undefined): TEffect[] => shape?.effects ?? [];
	const shapes = remade.shapes.map((shape) => {
		const own = effectsOf(oldShapes.get(shape.id));

		return JSON.stringify(own) === JSON.stringify(effectsOf(freshShapes.get(shape.id))) ||
			!oldShapes.has(shape.id)
			? shape
			: { ...shape, effects: own };
	});

	if (changed.size === 0) {
		return { ...remade, shapes };
	}

	const known = new Set(remade.animation.tracks.map(trackKey));

	return {
		...remade,
		shapes,
		animation: {
			...remade.animation,
			tracks: [
				...remade.animation.tracks.flatMap((track) => {
					const own = changed.get(trackKey(track));

					return own === undefined ? [track] : own === null ? [] : [own];
				}),
				...[...changed].flatMap(([key, track]) => (track && !known.has(key) ? [track] : [])),
			],
		},
	};
};

/**
 * Keeps words and the letters motions cut from them the same thing, after any change to the
 * document: run by every commit, as part of its undo step.
 */
export const withWordsInStep = (before: TDoc, next: TDoc): TDoc => {
	// Put on, changed or taken off in this very step, motions are made from the words as they are.
	if (
		next.shapes === before.shapes ||
		!next.animation.readyMotions ||
		next.animation.readyMotions !== before.animation.readyMotions
	) {
		return next;
	}

	const letters = lettersIn(next);
	const cut = new Set(letters.map(({ wordId }) => wordId));
	const old = new Map(before.shapes.map((shape) => [shape.id, shape]));
	const rewritten = next.shapes.filter((shape) => {
		const was = shape.text || cut.has(shape.id) ? old.get(shape.id) : undefined;

		return was && was !== shape && !isSameDrawing(was, shape);
	});
	const synced = withLooksOfLetters(before, next, letters);
	const moving = readyMotionsOf(next).filter((motion) =>
		rewritten.some((word) => isOn(next, motion, word)),
	);

	if (moving.length === 0) {
		return synced;
	}

	const touched = moving.filter((motion) => isChangedByHand(before, motion));
	const remade = withReadyMotions(synced, touched, touched);

	return touched.length === 0
		? remade
		: withHandChanges(before, withReadyMotions(before, touched, touched), remade, touched);
};
