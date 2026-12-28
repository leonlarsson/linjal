import { AT_REST } from "#/doc/schema/shape";
import type { TVec } from "#/lib/math";

import { finishIdOf, isSameUnfinished, withFinishSheet } from "../finishes/finishSheet";
import { membersOf } from "../groups";
import type { TDoc, TGroup } from "../schema";
import type { TShape, TTransform } from "../schema/shape";

import { doneKnown, doneTo, transformCarried } from "./carry";
import { callingBySize, newIdsIn, pairedPlaces } from "./ids";
import type { TBox } from "./kinds/kindTypes";
import { makePattern } from "./makePattern";
import type { TPattern } from "./patternSchema";
import type { IPatternMade } from "./shared/parts";

type TShapesAndGroups = Pick<TDoc, "shapes" | "groups">;

/**
 * A document with a pattern added as a group of its own, under everything or over it.
 * With an outline, the group is clipped by that shape: the pattern shows only inside it.
 */
export const withPatternAdded = (
	doc: TShapesAndGroups,
	options: TPattern,
	isBehind: boolean,
	outline: TShape | null = null,
): TShapesAndGroups & { addedIds: string[] } => {
	const made = makePattern(options);

	if (made.shapes.length === 0) {
		return { shapes: doc.shapes, groups: doc.groups, addedIds: [] };
	}

	const [group] = made.groups;
	const mask: TShape[] = outline
		? [
				{
					...structuredClone(outline),
					id: `${group.id}-outline`,
					name: "Outline",
					groupId: group.id,
					linkId: null,
					fill: null,
					stroke: { ...outline.stroke, enabled: false },
					glow: { ...outline.glow, enabled: false },
					effects: [],
					follow: null,
					isHidden: false,
					opacity: 1,
				},
			]
		: [];
	const added = [...mask, ...made.shapes];

	return {
		shapes: isBehind ? [...added, ...doc.shapes] : [...doc.shapes, ...added],
		groups: [...doc.groups, { ...group, isClipped: mask.length > 0 }, ...made.groups.slice(1)],
		addedIds: added.map((shape) => shape.id),
	};
};

/** How a pattern has been moved, turned and resized since it was made, all its shapes as one. */
export interface ICarried {
	turn: Pick<TTransform, "rotation" | "scaleX" | "scaleY">;
	/** What's added to a place once it's turned and resized around the page's corner. */
	by: TVec;
}

/**
 * What a pattern's group holds that making it again replaces, bottom first: all but a clipped
 * group's mask, which stays the shape it is.
 */
export const patternShapesOf = (doc: TShapesAndGroups, group: TGroup) =>
	membersOf(doc, group.id).slice(group.isClipped ? 1 : 0);

/** A pattern with other finishes and nothing else changed: its own shapes stay as they are. */
const withFinishesRemade = (
	doc: TShapesAndGroups,
	group: TGroup,
	pattern: TPattern,
	options: TPattern,
): TShapesAndGroups => {
	const old = patternShapesOf(doc, group);
	const { made, madeAt, carried, hidden } = doneTo(pattern, old);
	const under = old.filter((shape) => !shape.finish);
	const before = old.find((shape) => shape.finish);
	const isHidden = old.every((shape) => shape.isHidden)
		? hidden.size > 0
		: before !== undefined && hidden.has(old.indexOf(before));
	const { shapes } = withFinishSheet({ shapes: under, groups: [group] }, options);
	const sheets = shapes.slice(under.length).map((sheet) => ({
		...sheet,
		id: before?.id ?? sheet.id,
		transform: carried ? transformCarried(carried, sheet.origin, sheet.transform) : sheet.transform,
		isHidden,
		isLocked: before?.isLocked ?? sheet.isLocked,
	}));
	const fresh = [...under, ...sheets];
	const madeUnder = made.filter((shape) => !shape.finish);
	const wasHidden = new Set([...hidden].map((i) => old[i].id));
	doneKnown.set(options, {
		shapes: fresh,
		made: [...madeUnder, ...shapes.slice(under.length)],
		// The sheet lies over the rest, so their places are the same without it.
		madeAt: [
			...madeAt.filter((_, i) => !old[i].finish),
			...sheets.map((_, i) => madeUnder.length + i),
		],
		carried,
		hidden: new Set(
			[...fresh.keys()].filter((i) => (fresh[i].finish ? isHidden : wasHidden.has(fresh[i].id))),
		),
	});
	const last = under.at(-1);

	return {
		shapes: doc.shapes
			.filter((shape) => !(shape.finish && old.includes(shape)))
			.flatMap((shape) => (shape === last ? [shape, ...sheets] : [shape])),
		groups: doc.groups.map((one) => (one === group ? { ...one, pattern: options } : one)),
	};
};

/**
 * The transform, around the page's corner, that takes a pattern as its settings make it to where
 * the one in a document has been moved, turned and resized to; null when it's where it was made.
 */
export const transformOfPattern = (doc: TShapesAndGroups, group: TGroup): TTransform | null => {
	const carried = group.pattern && doneTo(group.pattern, patternShapesOf(doc, group)).carried;

	return carried && transformCarried(carried, [0, 0]);
};

/** A pattern's shapes in a document where its settings make them, however it has been moved since. */
export const uncarriedShapesOf = (doc: TShapesAndGroups, group: TGroup): TShape[] => {
	const shapes = patternShapesOf(doc, group);
	const done = group.pattern && doneTo(group.pattern, shapes);

	if (!done?.carried) {
		return shapes;
	}

	const { made, madeAt } = done;

	return shapes.map((shape, i) => {
		const at = madeAt[i];

		return { ...shape, transform: at === null ? AT_REST : made[at].transform };
	});
};

/** How much of a pattern in a document was hidden since it was made, by hand or by Solo. */
export const hiddenOfPattern = (doc: TShapesAndGroups, group: TGroup): "none" | "some" | "all" => {
	const shapes = patternShapesOf(doc, group);

	// Most are as they were made, with nothing hidden: that's known without making it again.
	if (!group.pattern || !shapes.some((shape) => shape.isHidden)) {
		return "none";
	}

	const { size } = doneTo(group.pattern, shapes).hidden;

	return size === 0 ? "none" : shapes.every((shape) => shape.isHidden) ? "all" : "some";
};

const hasOtherColors = (before: TPattern, now: TPattern) =>
	before.colorOffset !== now.colorOffset || before.colors.join() !== now.colors.join();

/**
 * For each shape just made, the place of the one it is among those the settings before made, or
 * null for one that's new.
 */
const placesTaken = (
	old: TShape[],
	fresh: TShape[],
	before: TPattern | null,
	now: TPattern,
): (number | null)[] => {
	const isRecolored = !before || hasOtherColors(before, now);
	const places = pairedPlaces(old, fresh, isRecolored);
	// The sheet its finishes are on comes last, and says nothing of how many the rest are.
	const countOf = (shapes: TShape[]) => shapes.filter((shape) => !shape.finish).length;
	const isSameStyle = before?.kind === now.kind && before.variant === now.variant;

	if (isSameStyle ? !isRecolored : countOf(old) !== countOf(fresh)) {
		return places;
	}

	// What's numbered by its color (Thread 2) has another number once the colors have turned, and
	// another kind has other names: those left are each other, in order.
	const taken = new Set(places);
	const left = [...old.keys()].filter((i) => !taken.has(i));
	const withoutNumber = ({ name }: TShape) => (isSameStyle ? name.replace(/[\d.]+/g, "") : "");
	const namesLeft = left.map((one) => withoutNumber(old[one]));

	return places.map((place, i) => {
		if (place !== null) {
			return place;
		}

		const at = namesLeft.indexOf(withoutNumber(fresh[i]));

		if (at < 0) {
			return null;
		}

		namesLeft.splice(at, 1);

		return left.splice(at, 1)[0];
	});
};

/** The ids a pattern's groups go by in a document, by the ids they were just made with. */
const pairedInner = (
	doc: TShapesAndGroups,
	groupId: string,
	innerIds: Set<string>,
	{ groups: [top, ...fresh] }: IPatternMade,
): Map<string, string> => {
	const inner = doc.groups.filter((one) => innerIds.has(one.id));
	const left = [...inner];
	const idOf = newIdsIn(
		groupId,
		doc.groups.map((one) => one.id),
	);
	const ids = new Map([[top.id, groupId]]);
	const kept = fresh.map(({ name }) => {
		const at = left.findIndex((one) => one.name === name);

		return at < 0 ? null : left.splice(at, 1)[0].id;
	});
	// As many as there were, one of another name was renamed.
	const isAsMany = inner.length === fresh.length;

	for (const [i, { id, name }] of fresh.entries()) {
		ids.set(id, idOf(name, kept[i] ?? (isAsMany ? (left.shift()?.id ?? null) : null)));
	}

	return ids;
};

/**
 * A document with a pattern's group made again from other settings: everything in it but a
 * clipped group's mask is replaced, where it was, moved, turned and resized as it was, and
 * hidden or locked if it was. What takes a shape's place keeps its id and its facets' lights, so
 * what lights it, what's keyframed on it and what's selected carry over, though others come or go
 * (`pairedPlaces()`). `shown` is how much of one that repeats is made, as for `makePattern()`.
 */
export const withPatternRemade = (
	doc: TShapesAndGroups,
	groupId: string,
	options: TPattern,
	shown?: TBox,
): TShapesAndGroups => {
	const group = doc.groups.find((one) => one.id === groupId);

	if (!group) {
		return doc;
	}

	if (!shown && group.pattern && isSameUnfinished(group.pattern, options)) {
		return withFinishesRemade(doc, group, group.pattern, options);
	}

	const made = makePattern(options, shown);

	if (made.shapes.length === 0) {
		return doc;
	}

	const old = patternShapesOf(doc, group);
	const done = group.pattern ? doneTo(group.pattern, old) : null;
	const carried = done?.carried ?? null;
	// The groups inside it (the one that cuts it off at the margin) are made again too.
	const [madeTop, ...madeInner] = made.groups;
	const innerIds = new Set<string>();

	for (let grew = true; grew; ) {
		grew = false;

		for (const one of doc.groups) {
			if (!innerIds.has(one.id) && (one.parentId === groupId || innerIds.has(one.parentId ?? ""))) {
				innerIds.add(one.id);
				grew = true;
			}
		}
	}

	const gone = new Set(old.map((shape) => shape.id));
	// Told by what the settings before make, and not by the shapes themselves: anyone can rename
	// those, as a copy is, or give them other colors, and the settings say the same all along.
	const placeOf = new Map(
		(done?.madeAt ?? [...old.keys()]).flatMap((at, i) => (at === null ? [] : [[at, i]])),
	);
	const wasMade = done?.made ?? old;
	const places = placesTaken(wasMade, made.shapes, group.pattern, options);
	const nameOf = callingBySize(wasMade, made.shapes);
	const idOf = newIdsIn(
		groupId,
		doc.shapes.map((shape) => shape.id),
	);
	// The groups inside it stay the ones they are as well, so one that's stepped into still is.
	const inner = pairedInner(doc, groupId, innerIds, made);
	const isAllHidden = Boolean(done?.hidden.size) && old.every((shape) => shape.isHidden);
	const isLocked = old.length > 0 && old.every((shape) => shape.isLocked);
	const hidden = new Set<number>();
	const fresh = made.shapes.map((shape, i) => {
		const at = places[i];
		const place = at === null ? undefined : placeOf.get(at);
		const before = place === undefined ? undefined : old[place];
		const lit =
			before && shape.facets.enabled && before.facets.enabled
				? { ...shape.facets, lightIds: before.facets.lightIds, lightTint: before.facets.lightTint }
				: shape.facets;
		const ownGroupId = shape.groupId && (inner.get(shape.groupId) ?? shape.groupId);
		const same = at !== null && wasMade[at].name === shape.name ? before : undefined;
		const wasHidden = isAllHidden || (same !== undefined && done?.hidden.has(place as number));

		if (wasHidden) {
			hidden.add(i);
		}

		return {
			...shape,
			id: shape.finish
				? (before?.id ?? finishIdOf(groupId))
				: idOf(nameOf(shape), before?.id ?? null),
			groupId: ownGroupId,
			facets: lit,
			transform: carried
				? transformCarried(carried, shape.origin, shape.transform)
				: shape.transform,
			// Hidden (Solo hides what it leaves out) or locked, it stays so.
			isHidden: wasHidden || shape.isHidden,
			isLocked: same?.isLocked ?? (isLocked || shape.isLocked),
		};
	});
	// What was done to it needn't be worked out again from the shapes just made so.
	const madeAt = [...fresh.keys()];
	doneKnown.set(options, { shapes: fresh, made: made.shapes, madeAt, carried, hidden });
	const at = doc.shapes.findIndex((shape) => gone.has(shape.id));
	const rest = doc.shapes.filter((shape) => !gone.has(shape.id));
	const place = at < 0 ? rest.length : at;

	return {
		shapes: [...rest.slice(0, place), ...fresh, ...rest.slice(place)],
		groups: [
			...doc.groups
				.filter((one) => !innerIds.has(one.id))
				.map((one) =>
					one.id === groupId ? { ...one, name: madeTop.name, pattern: options } : one,
				),
			...madeInner.map((one) => ({
				...one,
				id: inner.get(one.id) ?? one.id,
				parentId: one.parentId && (inner.get(one.parentId) ?? one.parentId),
			})),
		],
	};
};
