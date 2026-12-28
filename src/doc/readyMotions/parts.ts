import {
	applyMatrix,
	boundsOf,
	centerOf,
	degToRad,
	type IBounds,
	invert,
	isEmptyBounds,
	multiply,
	rotation,
	scaling,
	type TMatrix,
	type TVec,
	unionBounds,
} from "#/lib/math";

import { atRest } from "../animation/pose";
import { buildDisplayList } from "../display/buildDisplayList";
import { matrixOfShape } from "../display/posed";
import { sceneOf } from "../display/scene";
import { drawnBoxOf } from "../geometry/drawnBox";
import { membersOf, pathOfGroup } from "../groups";
import { type TDoc, type TGroup } from "../schema";
import { type TMotionParts } from "../schema/animation";
import { type TShape } from "../schema/shape";

import { areApart, areaOf, cutOf, type ICut, overlapOf, withCuts } from "./partPieces";

/**
 * What a ready-made motion moves: the drawing as parts that lie apart, in the order they go in.
 * A part is a shape, a group that's one thing, or a letter of a text or a word that's one path.
 */

export interface IPart {
	id: string;
	isGroup: boolean;
	shapes: TShape[];
	box: IBounds;
	middle: TVec;
	width: number;
	height: number;
	/** The point on the page it turns and resizes around by itself. */
	pivot: TVec;
	toOwn: TMatrix;
	/** The part it lies on, if any: a window's house, a star's badge. */
	on: IPart | null;
	/** Its place in the order the parts come in, from 0 (first) to 1. */
	turn: number;
	/** The same for going out: in the same direction, but what was built up is taken down. */
	leaves: number;
	/** How large it is beside the whole drawing, from 0 to 1: large things move less. */
	bulk: number;
}

const places = new WeakMap<TShape, TMatrix>();

/** From a shape's own space to the page, as it's drawn at rest. */
export const placeOnPage = (shape: TShape): TMatrix => places.get(shape) ?? matrixOfShape(shape);

/** A copy of a shape made for a motion lies where the shape does. */
export const placedAs = (copy: TShape, shape: TShape): TShape => {
	places.set(copy, placeOnPage(shape));

	return copy;
};

type TUnit = { group: TGroup } | { shape: TShape };

const isGroupUnit = (unit: TUnit): unit is { group: TGroup } => "group" in unit;

const shapesOfUnit = (doc: TDoc, unit: TUnit) =>
	isGroupUnit(unit) ? membersOf(doc, unit.group.id) : [unit.shape];

/** The shapes a motion is put on: those named, those in the groups named, or the whole drawing. */
export const shapesOfOwners = (doc: TDoc, ownerIds: string[]): TShape[] => {
	if (ownerIds.length === 0) {
		return doc.shapes.filter((shape) => !shape.isLocked && !shape.isHidden);
	}

	const ids = new Set(ownerIds);

	return doc.shapes.filter(
		(shape) =>
			ids.has(shape.id) || pathOfGroup(doc, shape.groupId).some((group) => ids.has(group.id)),
	);
};

const unitsIn = (doc: TDoc, wanted: Set<string>, insideId: string | null): TUnit[] => {
	const units: TUnit[] = [];
	const seen = new Set<string>();
	const step = (parentId: string | null) => {
		const depth = parentId === null ? 0 : pathOfGroup(doc, parentId).length;
		const own = parentId === null ? doc.shapes : membersOf(doc, parentId);

		for (const shape of own) {
			if (!wanted.has(shape.id)) {
				continue;
			}

			const next = pathOfGroup(doc, shape.groupId)[depth];

			if (!next) {
				units.push({ shape });
				continue;
			}

			if (seen.has(next.id)) {
				continue;
			}

			seen.add(next.id);
			const members = membersOf(doc, next.id);

			if (members.every((member) => member.isHidden || wanted.has(member.id))) {
				units.push({ group: next });
			} else {
				step(next.id);
			}
		}
	};
	step(insideId);

	return units;
};

/** A group that's always moved as one: what's in it is held together by a mask or by its settings. */
const isSealed = (group: TGroup) => group.isClipped || group.pattern !== null;

export interface IPartsFound {
	doc: TDoc;
	parts: IPart[];
	cuts: ICut[];
	box: IBounds;
}

export const findParts = (
	given: TDoc,
	{
		ownerIds,
		partsBy,
		cuts: wantsCuts,
		prefix,
		leavesOut,
	}: {
		ownerIds: string[];
		partsBy: TMotionParts;
		cuts: boolean;
		prefix: string;
		/** Shapes that are no part of the drawing: another motion's masks and dots. */
		leavesOut: Set<string>;
	},
): IPartsFound => {
	const owned = shapesOfOwners(given, ownerIds).filter(
		(shape) => !shape.isHidden && !leavesOut.has(shape.id),
	);
	let units = unitsIn(given, new Set(owned.map((shape) => shape.id)), null);
	const open = (doc: TDoc, group: TGroup) =>
		unitsIn(doc, new Set(membersOf(doc, group.id).map((shape) => shape.id)), group.id).filter(
			(unit) => isGroupUnit(unit) || !unit.shape.isHidden,
		);
	const still = atRest(given);
	const drawn = new Map(
		buildDisplayList(still, 0).groups.map((group) => [group.shapeId, drawnBoxOf(group)]),
	);
	const boxOfUnit = (doc: TDoc, unit: TUnit) =>
		shapesOfUnit(doc, unit)
			.map((shape) => drawn.get(shape.id))
			.filter((box) => box !== undefined && !isEmptyBounds(box))
			.reduce<IBounds>((all, box) => (box ? unionBounds(all, box) : all), boundsOf([]));

	if (partsBy !== "whole") {
		while (units.length === 1 && isGroupUnit(units[0]) && !isSealed(units[0].group)) {
			units = open(given, units[0].group);
		}

		// A group whose things lie apart (a word's letters) is opened; one that's a thing (a tree) isn't.
		const opened = (unit: TUnit): TUnit[] => {
			if (!isGroupUnit(unit) || isSealed(unit.group) || partsBy === "groups") {
				return [unit];
			}

			const inside = open(given, unit.group);

			return partsBy === "shapes" ||
				(inside.length > 1 && areApart(inside.map((one) => boxOfUnit(given, one))))
				? inside.flatMap(opened)
				: [unit];
		};
		units = units.flatMap(opened);
	}

	const cuts =
		wantsCuts && partsBy !== "whole"
			? units.flatMap((unit) => {
					const cut = isGroupUnit(unit)
						? null
						: cutOf(given, unit.shape, prefix, units.length === 1 || partsBy === "shapes");

					return cut ? [cut] : [];
				})
			: [];
	const doc = withCuts(given, cuts);

	if (cuts.length > 0) {
		const byId = new Map(cuts.map((cut) => [cut.shapeId, cut]));
		units = units.flatMap((unit) => {
			const cut = isGroupUnit(unit) ? undefined : byId.get(unit.shape.id);

			return cut ? cut.pieces.map((shape) => ({ shape })) : [unit];
		});

		for (const group of buildDisplayList(atRest(doc), 0).groups) {
			drawn.set(group.shapeId, drawnBoxOf(group));
		}
	}

	const scene = sceneOf(atRest(doc), 0);
	const parts = units.flatMap((unit): IPart[] => {
		const shapes = shapesOfUnit(doc, unit).filter((shape) => !shape.isHidden);
		const box = boxOfUnit(doc, unit);

		if (isEmptyBounds(box) || shapes.length === 0) {
			return [];
		}

		for (const shape of shapes) {
			places.set(shape, scene.byId.get(shape.id)?.matrix ?? matrixOfShape(shape));
		}

		const id = isGroupUnit(unit) ? unit.group.id : unit.shape.id;
		// A group turns around the middle of the points in it, a shape around its origin.
		const posed = scene.byId.get(id);
		const pivot: TVec = isGroupUnit(unit)
			? centerOf(
					boundsOf(
						shapesOfUnit(doc, unit).flatMap((shape) => {
							const matrix = scene.byId.get(shape.id)?.matrix;

							return matrix
								? shape.points.map((point) => applyMatrix(matrix, [point.x, point.y]))
								: [];
						}),
					),
				)
			: posed
				? applyMatrix(posed.matrix, unit.shape.origin)
				: centerOf(box);
		const path = pathOfGroup(doc, isGroupUnit(unit) ? unit.group.parentId : unit.shape.groupId);
		const turned = path
			.map(({ transform }) =>
				multiply(
					rotation(degToRad(transform.rotation)),
					scaling(transform.scaleX, transform.scaleY),
				),
			)
			.reduce<TMatrix>((all, one) => multiply(all, one), [1, 0, 0, 1, 0, 0]);

		return [
			{
				id,
				isGroup: isGroupUnit(unit),
				shapes,
				box,
				middle: centerOf(box),
				width: box.maxX - box.minX,
				height: box.maxY - box.minY,
				pivot,
				toOwn: invert(turned),
				on: null,
				turn: 0,
				leaves: 0,
				bulk: 0,
			},
		];
	});
	const box = parts.map((part) => part.box).reduce(unionBounds, boundsOf([]));
	const whole = Math.max(areaOf(box), 1);
	parts.forEach((part, i) => {
		part.bulk = Math.min(areaOf(part.box) / whole, 1);

		for (let j = i - 1; j >= 0; j--) {
			const under = parts[j];
			const [x, y] = part.middle;
			const isWithin = overlapOf(under.box, part.box) > 0.97 * areaOf(part.box);
			const isOver =
				x > under.box.minX && x < under.box.maxX && y > under.box.minY && y < under.box.maxY;

			if (areaOf(under.box) > (isWithin ? 1.02 : 1.8) * areaOf(part.box) && isOver) {
				part.on = under;
				break;
			}
		}
	});

	return { doc, parts, cuts, box };
};
