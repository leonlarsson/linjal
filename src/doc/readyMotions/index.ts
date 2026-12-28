import type { IBounds } from "#/lib/math";
import { seedOfText } from "#/lib/seedText";

import { type TDoc, type TGroup } from "../schema";
import { type TReadyMotion } from "../schema/animation";
import { type TShape } from "../schema/shape";

import { COMING_IN } from "./comesIn";
import { findParts } from "./parts";
import { makeStage, type TStage, withPath } from "./stage";
import { STAYING_ALIVE } from "./staysAlive";
import { timesOf } from "./timing";
import type { IReadyMotion } from "./types";

/**
 * Ready-made motions: a drawing brought to life in one step. Each is worked out for the drawing
 * it's put on (its parts, where they lie, what they're painted with) and written as ordinary
 * keyframes and effects, so everything can be changed by hand after. The document keeps which
 * ones it has and how they were set (`animation.readyMotions`), so they can be changed and taken
 * off again: they're always made anew from the drawing itself, in the order they were put on.
 */

export type { IReadyMotion, TMotionFamily } from "./types";

export const READY_MOTIONS: IReadyMotion[] = [...COMING_IN, ...STAYING_ALIVE];

export const readyMotionOf = (motionId: string) =>
	READY_MOTIONS.find((motion) => motion.id === motionId);

/** The ready-made motions a document has, in the order they were put on. */
export const readyMotionsOf = (doc: Pick<TDoc, "animation">): TReadyMotion[] =>
	doc.animation.readyMotions ?? NONE;

const NONE: TReadyMotion[] = [];

/** The stretch of the loop in which nothing that comes in or goes out is moving. */
export const calmOf = (doc: TDoc, others: TReadyMotion[]): [number, number] => {
	const { duration } = doc.animation;
	let calm: [number, number] = [0, duration];

	for (const motion of others) {
		if (readyMotionOf(motion.motionId)?.family !== "in") {
			continue;
		}

		const { start, inLength, outStart } = timesOf(duration, motion);
		calm = [
			Math.max(calm[0], start + inLength),
			motion.goesOut ? Math.min(calm[1], outStart) : calm[1],
		];
	}

	return calm[1] - calm[0] > 0.2 ? calm : [0, duration];
};

const stageFor = (
	doc: TDoc,
	motion: TReadyMotion,
	before: TReadyMotion[],
	isJoined: boolean,
): TStage | null => {
	const info = readyMotionOf(motion.motionId);

	return info
		? makeStage(doc, {
				motion,
				order: info.order,
				cutsWords: info.cutsWords,
				turnShare: info.turnShare,
				waitsShare: info.waitsShare ?? 0.25,
				calm: calmOf(doc, before),
				isJoined,
				leavesOut: new Set(
					before.flatMap((one) => one.madeIds).filter((madeId) => !madeId.includes(":letter")),
				),
			})
		: null;
};

/** Whether something was made by a motion: its id begins with the motion's. */
export const isMadeBy = (motionIds: string[]) => {
	const prefixes = motionIds.map((id) => `${id}:`);

	return (id: string) => prefixes.some((prefix) => id.startsWith(prefix));
};

/**
 * The document without what ready-made motions made (these, or all it has): the drawing, and
 * what was made by hand.
 */
export const withoutReadyMotions = (
	doc: TDoc,
	motions: TReadyMotion[] = readyMotionsOf(doc),
): TDoc => {
	if (motions.length === 0) {
		return doc;
	}

	const isOurs = isMadeBy(motions.map((motion) => motion.id));
	const made = new Set(motions.flatMap((motion) => motion.madeIds));
	const parents = new Map(doc.groups.map((group) => [group.id, group.parentId]));
	/** The nearest group round something that stays. */
	const staying = (id: string | null): string | null => {
		let at = id;

		while (at !== null && made.has(at)) {
			at = parents.get(at) ?? null;
		}

		return at;
	};
	const changes = motions.flatMap((motion) => motion.changes);
	const undone = <T extends TShape | TGroup>(owner: T): T => {
		let next = owner;

		for (const change of changes.filter((one) => one.ownerId === owner.id).reverse()) {
			const steps = change.path.split(".");
			const now = steps.reduce<unknown>(
				(at, step) => (at as Record<string, unknown> | null)?.[step],
				next,
			);

			// What was changed by hand since is left as it is.
			if (JSON.stringify(now ?? null) === JSON.stringify(change.after)) {
				next = withPath(next, steps, change.before);
			}
		}

		return next.effects.some((effect) => isOurs(effect.id))
			? { ...next, effects: next.effects.filter((effect) => !isOurs(effect.id)) }
			: next;
	};
	const left = doc.animation.readyMotions?.filter((one) => !motions.some((m) => m.id === one.id));

	return {
		...doc,
		shapes: doc.shapes
			.filter((shape) => !made.has(shape.id))
			.map(undone)
			.map((shape) => {
				const groupId = staying(shape.groupId);

				return groupId === shape.groupId ? shape : { ...shape, groupId };
			}),
		groups: doc.groups
			.filter((group) => !made.has(group.id))
			.map(undone)
			.map((group) => {
				const parentId = staying(group.parentId);

				return parentId === group.parentId ? group : { ...group, parentId };
			}),
		animation: {
			...doc.animation,
			tracks: doc.animation.tracks.flatMap((track) => {
				const keys = track.keys.filter((key) => !isOurs(key.id));

				return made.has(track.shapeId) || keys.length === 0
					? []
					: [keys.length === track.keys.length ? track : { ...track, keys }];
			}),
			readyMotions: left && left.length > 0 ? left : undefined,
		},
	};
};

/**
 * What a motion made as it is now, in short: how its keyframes and effects differ from each
 * other, so a loop stretched or a drawing moved whole leaves it as it was, and a keyframe
 * dragged, added or taken away doesn't.
 */
const fingerprintOf = (doc: TDoc, motionId: string): string => {
	const isOurs = isMadeBy([motionId]);
	const isAnyones = isMadeBy(readyMotionsOf(doc).map((motion) => motion.id));
	const told = [
		...doc.animation.tracks
			// Its own keyframes, and any made by hand on what it made.
			.filter(
				(track) =>
					track.keys.some((key) => isOurs(key.id)) ||
					(isOurs(track.shapeId) && !track.keys.some((key) => isAnyones(key.id))),
			)
			.map(({ shapeId, property, keys }) => {
				const [first, last] = [keys[0], keys[keys.length - 1]];
				const reach = last.time - first.time || 1;

				return [
					shapeId,
					property,
					...keys.map(({ time, value, ease, easeCurve }) => [
						Math.round(((time - first.time) / reach) * 500),
						typeof value === "number" && typeof first.value === "number"
							? Math.round((value - first.value) * 20)
							: typeof value === "object" && !Array.isArray(value)
								? value.kind
								: 0,
						ease,
						easeCurve ?? 0,
					]),
				].join();
			}),
		...[...doc.shapes, ...doc.groups].flatMap((owner) =>
			owner.effects
				.filter((effect) => isOurs(effect.id) || (isOurs(owner.id) && !isAnyones(effect.id)))
				.map(({ kind, enabled, amount, cycleCount, phase, angle }) =>
					[owner.id, kind, enabled, amount, cycleCount, phase, angle].join(),
				),
		),
	];

	return (seedOfText(told.sort().join("|")) ?? 0).toString(36);
};

/** The document with each ready-made motion's fingerprint as it is now. */
const withFingerprints = (doc: TDoc, motionIds: string[]): TDoc => ({
	...doc,
	animation: {
		...doc.animation,
		readyMotions: readyMotionsOf(doc).map((motion) =>
			motionIds.includes(motion.id)
				? { ...motion, fingerprint: fingerprintOf(doc, motion.id) }
				: motion,
		),
	},
});

/** Whether what a motion made was changed by hand since: making it anew would lose that. */
export const isChangedByHand = (doc: TDoc, motion: TReadyMotion) =>
	fingerprintOf(doc, motion.id) !== motion.fingerprint;

/** A document whose lengths were all scaled at once: what motions made there is still as they made it. */
export const withMotionsScaled = (before: TDoc, after: TDoc): TDoc => {
	const untouched = readyMotionsOf(before).filter((motion) => !isChangedByHand(before, motion));

	return untouched.length > 0
		? withFingerprints(
				after,
				untouched.map((motion) => motion.id),
			)
		: after;
};

/**
 * The document with ready-made motions put on it in place of others it has. The rest are made
 * anew with them, since one may stand on another's letters, but those changed by hand are left
 * as they are. What comes in goes first, so what goes on can keep clear of it.
 */
export const withReadyMotions = (
	given: TDoc,
	motions: TReadyMotion[],
	inPlaceOf: TReadyMotion[] = readyMotionsOf(given),
): TDoc => {
	const replaced = new Set(inPlaceOf.map((motion) => motion.id));
	const others = readyMotionsOf(given).filter((motion) => !replaced.has(motion.id));
	const left = others.filter((motion) => isChangedByHand(given, motion));
	const remade = others.filter((motion) => !left.includes(motion));
	let doc = withoutReadyMotions(given, [...inPlaceOf, ...remade]);
	const done = [...left];
	const known = new Set(readyMotionsOf(given).map((motion) => motion.id));
	const isIn = (motion: TReadyMotion) => readyMotionOf(motion.motionId)?.family === "in";
	const wanted = [...remade, ...motions];

	for (const motion of [...wanted.filter(isIn), ...wanted.filter((one) => !isIn(one))]) {
		const stage = stageFor(doc, motion, done, left.length + wanted.length > 1);
		const info = readyMotionOf(motion.motionId);

		if (!stage || !info || stage.parts.length === 0 || info.whyOff?.(stage)) {
			// One that was there waits for a drawing it suits: a name being typed is one letter first.
			if (known.has(motion.id)) {
				done.push({ ...motion, madeIds: [], changes: [] });
			}

			continue;
		}

		info.make(stage);
		const { doc: next, madeIds, changes } = stage.finish();
		doc = next;
		done.push({ ...motion, madeIds, changes });
	}

	return withFingerprints(
		{
			...doc,
			animation: { ...doc.animation, readyMotions: done.length > 0 ? done : undefined },
		},
		done.filter((motion) => !left.includes(motion)).map((motion) => motion.id),
	);
};

/** Why a motion can't be put on a drawing, or null when it can. */
export const whyMotionIsOff = (doc: TDoc, motion: TReadyMotion): string | null => {
	const stage = stageFor(doc, motion, [], false);

	return !stage || stage.parts.length === 0
		? "There's nothing here to move."
		: (readyMotionOf(motion.motionId)?.whyOff?.(stage) ?? null);
};

/** The box around what motions would be put on, as it's drawn at rest, where it's on the artboard. */
export const boxOfOwners = (doc: TDoc, ownerIds: string[]): IBounds => {
	const settings = { ownerIds, partsBy: "whole" as const, cuts: false, prefix: "" };
	const { box } = findParts(doc, { ...settings, leavesOut: new Set() });
	const seen = {
		minX: Math.max(box.minX, 0),
		minY: Math.max(box.minY, 0),
		maxX: Math.min(box.maxX, doc.width),
		maxY: Math.min(box.maxY, doc.height),
	};

	return seen.maxX > seen.minX && seen.maxY > seen.minY ? seen : box;
};

/**
 * How long a loop suits these motions, in seconds, in a drawing nothing else moves in: time to
 * come in, be looked at and go again, or whole rounds of what goes on.
 */
export const loopFor = (motions: TReadyMotion[]): number => {
	const lengths = motions.map((motion) => {
		const isIn = readyMotionOf(motion.motionId)?.family === "in";

		return !isIn
			? motion.length >= 2.5
				? motion.length
				: motion.length * Math.ceil(2.5 / motion.length)
			: motion.startTime + (motion.goesOut ? motion.length * 1.7 + 1.5 : motion.length + 0.6);
	});

	return Math.min(Math.max(Math.round(Math.max(...lengths, 1) * 10) / 10, 0.5), 60);
};
