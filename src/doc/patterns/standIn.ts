import { parseColor } from "#/lib/color";
import { boundsOf, type IBounds, isEmptyBounds, type TVec } from "#/lib/math";

import { worksOnGroupAsOne } from "../animation/effects";
import { tracksOfShape } from "../animation/pose";
import { buildDisplayList } from "../display/buildDisplayList";
import { BARE_GROUND, shareSeen } from "../finishes/finishReading";
import { groupIdsUnder, membersOf, pathOfGroup } from "../groups";
import { makeGroup, newDocOf, polylineShape } from "../makers";
import { type TDoc, type TGroup } from "../schema";
import { type TShape, type TTransform } from "../schema/shape";

import { movingPatternsOf } from "./motion/patternsAt";
import { hiddenOfPattern, patternShapesOf, transformOfPattern, uncarriedShapesOf } from "./remake";

/**
 * A moving pattern shown by a picture of it instead of its shapes, while it plays
 * (`render/playing/patternPlayer.ts`): in the document that's drawn then, one plain rectangle stands in
 * for all the pattern made, as large as they were. Whatever moves, turns, masks, fades or stamps
 * the pattern's group does so to the rectangle by the same code, and the picture is drawn where
 * that ends up. The document itself is never changed.
 */

export interface IStandingPattern {
	group: TGroup;
	/** What it made, bottom first, but not a clipped group's mask, which stays a shape. */
	shapes: TShape[];
}

/** Everything the document's shapes and groups name to ride, follow, stamp or be lit by. */
const namedIn = (doc: TDoc): Set<string> => {
	const named = new Set<string>();
	const add = (id: string | null | undefined) => {
		if (id) {
			named.add(id);
		}
	};

	for (const { follow, text, stamps, facets } of doc.shapes) {
		add(follow?.lineId);
		add(text?.onPath?.lineId);
		add(stamps.enabled ? stamps.sourceId : null);

		for (const id of facets.lightIds) {
			add(id);
		}
	}

	for (const { follow } of doc.groups) {
		add(follow?.lineId);
	}

	return named;
};

const AT_REST: TTransform = { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 };

/**
 * What a pattern made in a document whose patterns have been made for a time
 * (`withPatternsAt()`), alone and where its settings make it, in a group that does nothing.
 */
export const patternMadeAt = (
	posed: TDoc,
	{ group }: IStandingPattern,
): Pick<TDoc, "shapes" | "groups"> => {
	const own = posed.groups.find((one) => one.id === group.id) ?? group;
	const under = groupIdsUnder(posed, group.id);

	return {
		shapes: uncarriedShapesOf(posed, own),
		groups: posed.groups
			.filter((one) => under.has(one.id))
			.map((one) => (one.id === group.id ? makeGroup(one.name, { id: one.id }) : one)),
	};
};

const isBlending = ({ blend, finish }: TShape) =>
	blend !== "normal" || Boolean(finish?.finishes.length);

/** By a pattern's lowest shape, which stays as it is while only its finishes are set. */
const bareUnder = new WeakMap<TShape, boolean>();

/**
 * Whether something in a pattern blends with what's under it (its finishes do) where it leaves
 * the page bare. A picture of it is made on nothing, so there it would come out otherwise.
 */
const blendsWithPage = (doc: TDoc, pattern: IStandingPattern) => {
	const [lowest] = pattern.shapes;

	if (!pattern.shapes.some(isBlending)) {
		return false;
	}

	const known = bareUnder.get(lowest);

	if (known !== undefined) {
		return known;
	}

	const { shapes, groups } = patternMadeAt(doc, pattern);
	const under = newDocOf({ shapes: shapes.filter((shape) => !isBlending(shape)), groups });
	const drawn = buildDisplayList(under, 0).groups;
	const isBare = shapes.filter(isBlending).some(({ points }) => {
		const box = boundsOf(points.map(({ x, y }): TVec => [x, y]));
		const { bare } = shareSeen(drawn, box, (color) => ({ value: 0, alpha: parseColor(color).a }));

		return bare > BARE_GROUND;
	});
	bareUnder.set(lowest, isBare);

	return isBare;
};

const hasGlowFinish = ({ finish }: TShape) =>
	Boolean(finish?.finishes.some(({ kind }) => kind === "glow"));

/**
 * Whether a picture can stand in for the pattern: its settings, and what's done to its group as
 * one, are all there is to how it looks. It can't where a shape of it is hidden, keyframed, lit
 * by others, or a line or a light to something else, or an effect works on each shape by itself,
 * or where it blends with the page, or glows by what a mask lets show of it.
 */
const canStandIn = (doc: TDoc, group: TGroup, shapes: TShape[], named: Set<string>) => {
	const path = pathOfGroup(doc, group.id);
	const [bottom] = shapes;

	return (
		bottom !== undefined &&
		hiddenOfPattern(doc, group) === "none" &&
		!shapes.some(
			(shape) =>
				named.has(shape.id) ||
				shape.facets.lightIds.length > 0 ||
				tracksOfShape(doc, shape.id).length > 0,
		) &&
		!named.has(group.id) &&
		!path.some((one) =>
			one.effects.some((effect) => effect.enabled && !worksOnGroupAsOne(effect.kind)),
		) &&
		// The bottom of a clipping mask cuts the rest by its own outline.
		!path.some((one) => one.isClipped && shapes.includes(membersOf(doc, one.id)[0])) &&
		!(path.some((one) => one.isClipped) && shapes.some(hasGlowFinish)) &&
		!blendsWithPage(doc, { group, shapes })
	);
};

const standing = new WeakMap<TDoc, IStandingPattern[]>();

/** The patterns that move in a document and can be shown by a picture. Worked out once for it. */
export const standingPatternsOf = (doc: TDoc): IStandingPattern[] => {
	const known = standing.get(doc);

	if (known) {
		return known;
	}

	const moving = movingPatternsOf(doc);
	const named = moving.length > 0 ? namedIn(doc) : new Set<string>();
	const found = moving
		.map((group) => ({ group, shapes: patternShapesOf(doc, group) }))
		.filter(({ group, shapes }) => canStandIn(doc, group, shapes, named));
	standing.set(doc, found);

	return found;
};

/** Which shape stands in for a pattern: it goes by the id of the lowest, so a click on it is on the pattern. */
export const standInIdOf = ({ shapes }: IStandingPattern) => shapes[0].id;

const rectangleOf = (
	{ group, shapes }: IStandingPattern,
	box: IBounds,
	transform: TTransform,
): TShape => {
	const { minX, minY, maxX, maxY } = isEmptyBounds(box)
		? { minX: 0, minY: 0, maxX: 0, maxY: 0 }
		: box;
	const corners: TVec[] = [
		[minX, minY],
		[maxX, minY],
		[maxX, maxY],
		[minX, maxY],
	];
	const fill = { kind: "solid", color: "#808080" } as const;
	const look = {
		name: "Pattern",
		groupId: group.id,
		fill,
		transform,
		origin: [0, 0] as TVec,
		isLocked: shapes.every((shape) => shape.isLocked),
	};

	return { ...polylineShape(corners, true, look), id: standInIdOf({ group, shapes }) };
};

const MOST_RECTANGLES = 32;
/** The rectangles made last, by the shape they stand in for: most patterns stay as large as they are. */
const rectangles = new Map<string, { of: string; shape: TShape }>();

const keptRectangle = (doc: TDoc, pattern: IStandingPattern, box: IBounds) => {
	const id = standInIdOf(pattern);
	const transform = transformOfPattern(doc, pattern.group) ?? AT_REST;
	const isLocked = pattern.shapes.every((shape) => shape.isLocked);
	const of = JSON.stringify([pattern.group.id, box, transform, isLocked]);
	const known = rectangles.get(id);

	if (known?.of === of) {
		return known.shape;
	}

	const shape = rectangleOf(pattern, box, transform);
	rectangles.delete(id);
	rectangles.set(id, { of, shape });

	if (rectangles.size > MOST_RECTANGLES) {
		rectangles.delete(rectangles.keys().next().value as string);
	}

	return shape;
};

let last: { doc: TDoc; rectangles: TShape[]; shown: TDoc } | null = null;

/**
 * The document with a rectangle in place of each pattern's shapes, as large as the box given, which
 * is around the pattern as its settings make it: the rectangle is moved as the pattern has been.
 */
export const withStandIns = (doc: TDoc, sizes: { of: IStandingPattern; box: IBounds }[]): TDoc => {
	const made = sizes.map(({ of, box }) => keptRectangle(doc, of, box));

	if (
		last?.doc === doc &&
		last.rectangles.length === made.length &&
		last.rectangles.every((shape, i) => shape === made[i])
	) {
		return last.shown;
	}

	const byShape = new Map<TShape, TShape | null>();

	for (const [i, { of }] of sizes.entries()) {
		for (const [at, shape] of of.shapes.entries()) {
			byShape.set(shape, at === 0 ? made[i] : null);
		}
	}

	const shapes = doc.shapes.flatMap((shape) => {
		const standIn = byShape.get(shape);

		return standIn === undefined ? [shape] : standIn === null ? [] : [standIn];
	});
	// The rest is as it was the last time where only a rectangle's size is new.
	const isSameDoc =
		last?.doc === doc &&
		last.rectangles.length === made.length &&
		last.rectangles.every((shape, i) => shape.id === made[i].id);
	const ids = new Set(sizes.map(({ of }) => of.group.id));
	const shown: TDoc =
		isSameDoc && last
			? { ...last.shown, shapes }
			: {
					...doc,
					shapes,
					groups: doc.groups.map((group) =>
						ids.has(group.id) ? { ...group, pattern: null } : group,
					),
					animation: {
						...doc.animation,
						tracks: doc.animation.tracks.filter(
							({ shapeId, property }) => !ids.has(shapeId) || !property.startsWith("pattern."),
						),
					},
				};
	last = { doc, rectangles: made, shown };

	return shown;
};
