import {
	applyMatrix,
	applyToDirection,
	boundsOf,
	centerOf,
	hashToUnit,
	type IBounds,
	mod,
	scaleOf,
	type TVec,
} from "#/lib/math";

import { readProperty } from "../animation/animatable";
import { localBoundsOf } from "../display/reach";
import { pathOfGroup } from "../groups";
import { linkedWith } from "../links";
import { makeGroup, polylineShape } from "../makers";
import { type TDoc, type TGroup } from "../schema";
import {
	type TEase,
	type TEaseCurve,
	type TEffect,
	type TKeyframe,
	type TKeyValue,
	type TReadyMotion,
} from "../schema/animation";
import { type TShape } from "../schema/shape";

import {
	bodiesOf,
	findParts,
	type ICut,
	type IPart,
	placeOnPage,
	putInOrder,
	standInRow,
} from "./parts";
import { type IMotionKey, timesOf } from "./timing";

/**
 * Where a ready-made motion is worked out: the parts of the drawing, when each has its turn, and
 * the ways a motion moves them. Everything is said as a change from how the drawing is, and
 * written as ordinary keyframes and effects once the motion is done.
 */

/** How a part is moved, as a change from how it is: 0 and 1 leave it alone. */
export interface IPose {
	x: number;
	y: number;
	scale: number;
	scaleX: number;
	scaleY: number;
	rotation: number;
	opacity: number;
}

interface IPoseKey extends Partial<IPose> {
	at: number;
	ease?: TEase | TEaseCurve;
}

type TChannel = "x" | "y" | "scaleX" | "scaleY" | "rotation" | "opacity";

const REST: Record<TChannel, number> = {
	x: 0,
	y: 0,
	scaleX: 1,
	scaleY: 1,
	rotation: 0,
	opacity: 1,
};

const PATHS: Record<TChannel, string> = {
	x: "transform.x",
	y: "transform.y",
	scaleX: "transform.scaleX",
	scaleY: "transform.scaleY",
	rotation: "transform.rotation",
	opacity: "opacity",
};

const CHANNELS = Object.keys(REST) as TChannel[];

/** When a part's turn begins and how long it lasts, in seconds. */
export interface ITurn {
	at: number;
	span: number;
}

const near = (a: number, b: number, by = 1e-4) => Math.abs(a - b) < by;

const roundTo = (value: number, decimals: number) => {
	const by = 10 ** decimals;

	return Math.round(value * by) / by;
};

/** Values kept short in a file: a ten-thousandth of a px or of a second shows nowhere. */
const tidy = (value: TKeyValue): TKeyValue =>
	typeof value === "number"
		? roundTo(value, 4)
		: Array.isArray(value)
			? [roundTo(value[0], 4), roundTo(value[1], 4)]
			: value;

const isSame = (a: TKeyValue | undefined, b: TKeyValue | undefined) =>
	a === b ||
	(typeof a === "number" && typeof b === "number"
		? near(a, b, 1e-3)
		: JSON.stringify(a) === JSON.stringify(b));

/**
 * One track's keyframes with others put among them, where that leaves both as they are: the new
 * ones lie where the others hold still, at the value the new ones start and end with. Null where
 * it doesn't.
 */
export const mergedKeys = (known: TKeyframe[], more: TKeyframe[]): TKeyframe[] | null => {
	if (known.length === 0 || more.length === 0) {
		return known.length === 0 ? more : known;
	}

	const [from, to] = [more[0], more[more.length - 1]];
	const before = known.filter((key) => key.time <= from.time);
	const after = known.filter((key) => key.time >= to.time);

	if (before.length + after.length !== known.length) {
		return null;
	}

	const held = before.at(-1)?.value ?? after[0]?.value;
	const next = after[0]?.value ?? held;

	return isSame(held, from.value) && isSame(next, to.value) ? [...before, ...more, ...after] : null;
};

export interface IStageOptions {
	motion: TReadyMotion;
	/** What the motion would like, where the settings leave it to it. */
	order: Exclude<TReadyMotion["order"], "auto"> | null;
	/** Cuts a text, or a word that's one path, into letters. */
	cutsWords: boolean;
	/** How much of the whole time one part's turn takes, from 0 to 1, when there are many. */
	turnShare: number;
	/** How much of its turn something has had before what lies on it begins, from 0 to 1. */
	waitsShare: number;
	/** The stretch of the loop everything else is at rest in: what goes on can add keyframes there. */
	calm: [number, number];
	/** Whether other motions move the same drawing: what hides something leaves them room. */
	isJoined: boolean;
	/** Shapes that are no part of the drawing: the masks and dots of the motions before this one. */
	leavesOut: Set<string>;
}

export const makeStage = (
	given: TDoc,
	{ motion, order, cutsWords, turnShare, waitsShare, calm, isJoined, leavesOut }: IStageOptions,
) => {
	const prefix = `${motion.id}:`;
	const found = findParts(given, {
		ownerIds: motion.ownerIds,
		partsBy: motion.partsBy,
		cuts: cutsWords,
		prefix,
		leavesOut,
	});
	const { parts, box } = found;
	const inRow = standInRow(parts, box);
	const wanted =
		motion.order === "auto" ? (order ?? (inRow ? "leftToRight" : "drawing")) : motion.order;
	putInOrder(parts, wanted, box);
	const bodies = bodiesOf(parts);

	const shapes = [...found.doc.shapes];
	const groups = [...found.doc.groups];
	const tracks = [...given.animation.tracks];
	const madeIds: string[] = [];
	const changes: TReadyMotion["changes"] = [];
	const cuts: ICut[] = found.cuts;

	for (const cut of cuts) {
		madeIds.push(cut.group.id, ...cut.pieces.map((piece) => piece.id));
		changes.push({ ownerId: cut.shapeId, path: "isHidden", before: false, after: true });
	}

	let count = 0;
	const nextId = () => `${prefix}${(count++).toString(36)}`;

	const { duration } = given.animation;
	const { start, inLength, outStart, outLength } = timesOf(duration, motion);

	/** A few parts take most of the time each; many take less, so there's one after another to see. */
	const shareOf = (most: number, waits: number) =>
		parts.length < 2
			? 1
			: Math.min(most + (1 - most) / parts.length ** 0.7, 1 / (1 + waits * depthOf(parts)));

	/**
	 * When each part has its turn in a stretch of time. Nothing comes before what it lies on is
	 * partly there (`waitsShare` of a turn), and nothing goes before what lies on it.
	 */
	const turnsIn = (from: number, length: number, goesOut = false) => {
		const share = shareOf(turnShare, waitsShare);
		const at = new Map(
			parts.map((part) => [part, (goesOut ? part.leaves : part.turn) * (1 - share)]),
		);
		const startOf = (part: IPart) => at.get(part) ?? 0;

		for (const part of goesOut ? [...parts].reverse() : parts) {
			if (part.on) {
				const [first, second] = goesOut ? [part, part.on] : [part.on, part];
				at.set(second, Math.max(startOf(second), startOf(first) + waitsShare * share));
			}
		}

		// The first begins at once, whichever it is by chance.
		const first = Math.min(...at.values(), 1);
		const last = Math.max(...at.values(), 0) - first;
		const fits = last > 1 - share ? (1 - share) / last : 1;

		return (part: IPart): ITurn => ({
			at: from + (startOf(part) - first) * fits * length,
			span: share * length,
		});
	};
	const comesIn = turnsIn(start, inLength);
	const goesOutAt = turnsIn(outStart, outLength, true);

	// ---- What's written, gathered by part first ----

	const poses = new Map<string, { part: IPart; around: TVec; keys: IPoseKey[] }[]>();
	const settings = new Map<string, Map<string, IMotionKey<TKeyValue>[]>>();
	const effects = new Map<string, { part: IPart; list: TEffect[] }>();

	/** Moves a part through poses. `around` is the point on the page it turns and resizes around. */
	const pose = (part: IPart, keys: IPoseKey[], around: TVec = part.pivot) => {
		const list = poses.get(part.id) ?? [];
		list.push({ part, around, keys });
		poses.set(part.id, list);
	};

	/** Keyframes one setting of a shape by its path, its values as they are. */
	const setting = (ownerId: string, path: string, keys: IMotionKey<TKeyValue>[]) => {
		if (keys.length === 0) {
			return;
		}

		const own = settings.get(ownerId) ?? new Map<string, IMotionKey<TKeyValue>[]>();
		own.set(path, [...(own.get(path) ?? []), ...keys]);
		settings.set(ownerId, own);
	};

	const effect = (part: IPart, rest: Pick<TEffect, "kind" | "amount"> & Partial<TEffect>) => {
		const own = effects.get(part.id) ?? { part, list: [] };
		own.list.push({
			id: nextId(),
			enabled: true,
			cycleCount: 1,
			angle: 90,
			waveLength: 120,
			...rest,
			phase: roundTo(mod(rest.phase ?? 0, 1), 4),
			amount: roundTo(rest.amount, 4),
		});
		effects.set(part.id, own);
	};

	const replaceShape = (id: string, change: (shape: TShape) => TShape) => {
		const at = shapes.findIndex((shape) => shape.id === id);

		if (at >= 0) {
			shapes[at] = change(shapes[at]);
		}
	};
	const replaceGroup = (id: string, change: (group: TGroup) => TGroup) => {
		const at = groups.findIndex((group) => group.id === id);

		if (at >= 0) {
			groups[at] = change(groups[at]);
		}
	};

	/** Changes a setting of a shape that's no keyframe's, and says so, so it can be put back. */
	const change = (shape: TShape, path: string, after: unknown) => {
		const steps = path.split(".");
		const read = (from: unknown) =>
			steps.reduce<unknown>((at, step) => (at as Record<string, unknown>)?.[step], from);
		const before = read(shapes.find((one) => one.id === shape.id));

		if (JSON.stringify(before) === JSON.stringify(after)) {
			return;
		}

		replaceShape(shape.id, (one) => withPath(one, steps, after));

		if (!madeIds.includes(shape.id)) {
			changes.push({
				ownerId: shape.id,
				path,
				before: (before ?? null) as null,
				after: (after ?? null) as null,
			});
		}
	};

	/** A shape of the motion's own with ids that are the same each time the motion is made. */
	const namedAfter = (shape: TShape, name: string): TShape => {
		const ids = new Map(shape.points.map((point, i) => [point.id, `${name}p${i}`]));

		return {
			...shape,
			points: shape.points.map((point) => ({ ...point, id: ids.get(point.id) ?? point.id })),
			edges: shape.edges.map((edge, i) => ({
				...edge,
				id: `${name}e${i}`,
				a: ids.get(edge.a) ?? edge.a,
				b: ids.get(edge.b) ?? edge.b,
			})),
		};
	};

	/** Puts a shape of the motion's own into the drawing, right over or under another. */
	const addShape = (shape: TShape, beside: TShape, where: "over" | "under" = "over") => {
		const made = { ...shape, id: nextId() };
		madeIds.push(made.id);
		const at = shapes.findIndex((one) => one.id === beside.id);
		shapes.splice(where === "over" ? at + 1 : at, 0, made);

		return made;
	};

	/** A shape that goes wherever another goes: it takes the keyframes that move that one and show it. */
	const goAlong = (made: TShape, other: TShape) => {
		for (const track of tracks.filter((one) => one.shapeId === other.id)) {
			if (/^(transform|origin|opacity|pt:)/.test(track.property)) {
				const keys = track.keys.map((key) => ({ ...key, id: nextId() }));
				tracks.push({ ...track, id: nextId(), shapeId: made.id, keys });
			}
		}
	};

	/** The group or shape as it is now, to write on. */
	const isGroupId = (id: string) => groups.some((group) => group.id === id);

	/** A group of the motion's own round something, for what the thing itself can't take. */
	const wrap = (ids: string[], name: string, rest: Partial<TGroup> = {}): TGroup => {
		const first = ids[0];
		const parentId = isGroupId(first)
			? (groups.find((group) => group.id === first)?.parentId ?? null)
			: (shapes.find((shape) => shape.id === first)?.groupId ?? null);
		const made = makeGroup(name, { id: nextId(), parentId, ...rest });
		groups.push(made);
		madeIds.push(made.id);

		for (const id of ids) {
			const path = isGroupId(id) ? "parentId" : "groupId";

			if (isGroupId(id)) {
				replaceGroup(id, (group) => ({ ...group, parentId: made.id }));
			} else {
				replaceShape(id, (shape) => ({ ...shape, groupId: made.id }));
			}

			if (!madeIds.includes(id)) {
				changes.push({ ownerId: id, path, before: parentId, after: made.id });
			}
		}

		return made;
	};

	const parentOf = (part: IPart) =>
		part.isGroup
			? (groups.find((group) => group.id === part.id)?.parentId ?? null)
			: (shapes.find((shape) => shape.id === part.id)?.groupId ?? null);

	/**
	 * Shows parts only inside an outline on the page: what's outside it is behind something. Parts
	 * drawn one right after another share one mask; the rest get one each. A shape that's no part
	 * (hidden, say) between two of them parts them too: a group's shapes are drawn together, so
	 * one mask for both would change the order things lie in.
	 */
	const hideOutside = (those: IPart[], inside: TVec[], name: string): TShape[] => {
		const runs: IPart[][] = [];
		const wantedIds = new Set(those.map((part) => part.id));
		const placeOf = new Map(shapes.map((shape, i) => [shape.id, i]));
		const placesOf = (part: IPart) => part.shapes.map((shape) => placeOf.get(shape.id) ?? 0);
		const follows = (before: IPart, part: IPart) =>
			Math.min(...placesOf(part)) === Math.max(...placesOf(before)) + 1;
		let run: IPart[] | null = null;

		for (const part of parts) {
			if (!wantedIds.has(part.id)) {
				run = null;
				continue;
			}

			if (run && parentOf(run[0]) === parentOf(part) && follows(run[run.length - 1], part)) {
				run.push(part);
			} else {
				run = [part];
				runs.push(run);
			}
		}

		return runs.map((own) => {
			const group = wrap(
				own.map((part) => part.id),
				name,
				{ isClipped: true },
			);
			const mask = polylineShape(inside, true, { name: "Mask", groupId: group.id });
			mask.stroke.enabled = false;

			return addShape(namedAfter(mask, group.id), own[0].shapes[0], "under");
		});
	};

	/** Whether a part goes along a line, so it's somewhere else than where it was measured. */
	const rides = (part: IPart) =>
		part.shapes.some(
			(shape) =>
				shape.follow !== null ||
				pathOfGroup(given, shape.groupId).some((group) => group.follow !== null),
		);

	// ---- Writing it down ----

	const asKeys = (keys: IMotionKey<TKeyValue>[]): TKeyframe[] => {
		const sorted = [...keys].sort((a, b) => a.at - b.at);

		return sorted.map(({ at, value, ease }) => ({
			id: nextId(),
			time: roundTo(Math.min(Math.max(at, 0), duration), 4),
			value: tidy(value),
			...(Array.isArray(ease)
				? { ease: "custom" as const, easeCurve: ease.map((one) => roundTo(one, 4)) as TEaseCurve }
				: { ease: ease ?? "linear" }),
		}));
	};

	/**
	 * What's gone out waits where it is until the loop's very end, then is back where it comes
	 * in from, unseen: so every track ends as it starts, and the loop closes to the last digit.
	 */
	const closed = (keys: TKeyframe[]): TKeyframe[] => {
		const [first, last] = [keys[0], keys[keys.length - 1]];

		return !motion.goesOut || last.time >= duration || isSame(first.value, last.value)
			? keys
			: [
					...keys.slice(0, -1),
					{ ...last, ease: "hold" },
					{ id: nextId(), time: duration, value: first.value, ease: "linear" },
				];
	};

	/** What's written on a shape or a group's setting: beside keyframes that are there already, or not at all. */
	const canWrite = (ownerId: string, path: string, keys: IMotionKey<TKeyValue>[]) => {
		const known = tracks.find((track) => track.shapeId === ownerId && track.property === path);

		if (!known || known.keys.length === 0) {
			return true;
		}

		return (
			mergedKeys(
				known.keys,
				[...keys]
					.sort((a, b) => a.at - b.at)
					.map(({ at, value }) => ({ id: "", time: at, value, ease: "linear" })),
			) !== null
		);
	};

	const write = (ownerId: string, path: string, keys: IMotionKey<TKeyValue>[]) => {
		const made = closed(asKeys(keys));
		const at = tracks.findIndex(
			(track) => track.shapeId === ownerId && track.property === path && track.keys.length > 0,
		);

		if (at < 0) {
			tracks.push({ id: nextId(), shapeId: ownerId, property: path, keys: made });

			return;
		}

		const merged = mergedKeys(tracks[at].keys, made);

		if (merged) {
			tracks[at] = { ...tracks[at], keys: merged };
		}
	};

	/** A part's poses as keyframes of each thing that moves, on something resting at `base`. */
	const channelsOf = (part: IPart, pivot: TVec) => {
		const byChannel = new Map<TChannel, IMotionKey[]>();
		const add = (channel: TChannel, key: IMotionKey) => {
			byChannel.set(channel, [...(byChannel.get(channel) ?? []), key]);
		};

		for (const { around, keys } of poses.get(part.id) ?? []) {
			const away: TVec = [around[0] - pivot[0], around[1] - pivot[1]];
			const isAside = Math.hypot(...away) > 0.05;
			const says = (names: (keyof IPose)[]) =>
				keys.some((key) => names.some((name) => key[name] !== undefined));
			const resizes = says(["scale", "scaleX", "scaleY"]);
			const turns = says(["rotation"]);

			for (const key of keys) {
				const scaleX = (key.scale ?? 1) * (key.scaleX ?? 1);
				const scaleY = (key.scale ?? 1) * (key.scaleY ?? 1);
				const rotation = key.rotation ?? 0;
				const { at, ease } = key;

				if (resizes) {
					add("scaleX", { at, value: scaleX, ease });
					add("scaleY", { at, value: scaleY, ease });
				}

				if (turns) {
					add("rotation", { at, value: rotation, ease });
				}

				if (key.opacity !== undefined) {
					add("opacity", { at, value: key.opacity, ease });
				}

				if (says(["x", "y"]) || (isAside && (resizes || turns))) {
					// Turning or growing around a point that isn't its own is that and a move.
					const turned = (rotation * Math.PI) / 180;
					const [ax, ay] = isAside ? away : [0, 0];
					const sx = ax * scaleX;
					const sy = ay * scaleY;
					const cos = Math.cos(turned);
					const sin = Math.sin(turned);
					const own = applyToDirection(part.toOwn, [
						(key.x ?? 0) + ax - (sx * cos - sy * sin),
						(key.y ?? 0) + ay - (sx * sin + sy * cos),
					]);
					add("x", { at, value: own[0], ease });
					add("y", { at, value: own[1], ease });
				}
			}
		}

		for (const channel of CHANNELS) {
			const keys = byChannel.get(channel);

			if (keys?.every((key) => near(key.value, REST[channel], 1e-5))) {
				byChannel.delete(channel);
			}
		}

		return byChannel;
	};

	const finish = () => {
		for (const [ownerId, own] of settings) {
			for (const [path, keys] of own) {
				if (canWrite(ownerId, path, keys)) {
					write(ownerId, path, keys);
				}
			}
		}

		for (const part of parts) {
			const channels = channelsOf(part, part.pivot);
			const own = part.isGroup ? null : (shapes.find((shape) => shape.id === part.id) ?? null);
			const owner = own ?? groups.find((group) => group.id === part.id);
			const lively = effects.get(part.id)?.list ?? [];

			if (!owner || (channels.size === 0 && lively.length === 0)) {
				continue;
			}

			const valueOn = (channel: TChannel, value: number) => {
				const base = readProperty(owner, PATHS[channel]) as number;

				return REST[channel] === 0 ? base + value : base * value;
			};
			const keysOn = (channel: TChannel, keys: IMotionKey[]) =>
				keys.map((key) => ({ ...key, value: valueOn(channel, key.value) }));
			const { rotation } = owner.transform;
			const isUneven = (channels.get("scaleX") ?? []).some(
				(key, i) => !near(key.value, channels.get("scaleY")?.[i]?.value ?? 1),
			);
			// What it can't take itself goes on a group of its own round it: beside keyframes made by
			// hand, squashing something that lies at an angle, or an effect its linked copies would take too.
			const isTaken = [...channels].some(
				([channel, keys]) => !canWrite(part.id, PATHS[channel], keysOn(channel, keys)),
			);
			const isRider = owner.follow !== null && (channels.has("x") || channels.has("y"));
			const isLinked = own !== null && lively.length > 0 && linkedWith(given, own).length > 1;

			if (!isTaken && !isRider && !isLinked && !(isUneven && !near(mod(rotation, 180), 0))) {
				for (const [channel, keys] of channels) {
					write(part.id, PATHS[channel], keysOn(channel, keys));
				}

				if (lively.length > 0) {
					const withEffects = <T extends TShape | TGroup>(one: T): T => ({
						...one,
						effects: [...one.effects, ...lively],
					});

					if (own) {
						replaceShape(part.id, withEffects);
					} else {
						replaceGroup(part.id, withEffects);
					}
				}

				continue;
			}

			const around = wrap([part.id], owner.name, { effects: lively });
			// A group turns around the middle of the points in it.
			const pivot = part.isGroup ? part.pivot : middleOfPoints(part);

			for (const [channel, keys] of channelsOf(part, pivot)) {
				write(around.id, PATHS[channel], keys);
			}
		}

		const doc: TDoc = {
			...given,
			shapes,
			groups,
			animation: { ...given.animation, tracks },
		};

		return { doc, madeIds, changes };
	};

	return {
		doc: given,
		parts,
		bodies,
		box,
		middle: centerOf(box),
		width: box.maxX - box.minX,
		height: box.maxY - box.minY,
		/** What distances are measured by: about how large the drawing looks. */
		size: Math.sqrt(Math.max((box.maxX - box.minX) * (box.maxY - box.minY), 1)),
		inRow,
		amount: motion.amount,
		order: wanted,
		duration,
		goesOut: motion.goesOut,
		length: motion.length,
		start,
		inLength,
		outStart,
		outLength,
		calm,
		isJoined,
		/** The shapes of a part as they are now, with what the motion has changed in them. */
		shapeOf: (shape: TShape) => shapes.find((one) => one.id === shape.id) ?? shape,
		comesIn,
		goesOutAt,
		turnsIn,
		/** A number from 0 to 1 for a part, the same each time: how it differs from the others. */
		chance: (part: { id: string }, what: string) => hashToUnit(`${part.id}${what}`),
		pose,
		setting,
		effect,
		change,
		addShape,
		goAlong,
		hideOutside,
		rides,
		nextId,
		namedAfter,
		finish,
	};
};

/** How many things lie on each other at most: a window on a house on a hill is 2 deep. */
const depthOf = (parts: IPart[]) => {
	const depths = new Map<IPart, number>();

	for (const part of parts) {
		depths.set(part, part.on ? (depths.get(part.on) ?? 0) + 1 : 0);
	}

	return Math.max(...depths.values(), 0);
};

export type TStage = ReturnType<typeof makeStage>;

const middleOfPoints = (part: IPart): TVec => {
	const [shape] = part.shapes;
	const matrix = placeOnPage(shape);
	const spots = shape.points.map(
		(point): TVec => [
			matrix[0] * point.x + matrix[2] * point.y + matrix[4],
			matrix[1] * point.x + matrix[3] * point.y + matrix[5],
		],
	);
	const xs = spots.map((spot) => spot[0]);
	const ys = spots.map((spot) => spot[1]);

	return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
};

/** The box around a shape's lines on the page, their width left out. */
export const boxOnPage = (shape: TShape): IBounds => {
	const { minX, minY, maxX, maxY } = localBoundsOf(shape);
	const matrix = placeOnPage(shape);
	const corners: TVec[] = [
		[minX, minY],
		[maxX, minY],
		[maxX, maxY],
		[minX, maxY],
	];

	return boundsOf(corners.map((corner) => applyMatrix(matrix, corner)));
};

/** How much larger a shape's own lengths are on the page. */
export const sizeOnPage = (shape: TShape) => Math.max(scaleOf(placeOnPage(shape)), 1e-6);

/** An object with the setting at a path another, everything on the way copied. */
export const withPath = <T>(owner: T, [step, ...rest]: string[], value: unknown): T => {
	const own = owner as Record<string, unknown>;

	return {
		...own,
		[step]: rest.length === 0 ? value : withPath(own[step], rest, value),
	} as T;
};
