import {
	applyMatrix,
	boundsOf,
	centerOf,
	degToRad,
	hashToUnit,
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

import { curveOfEdge, flattenCurve, isInsidePolygons } from "../bezier";
import { buildDisplayList, localBoundsOf, matrixOfShape, sceneOf } from "../displayList";
import { drawnBoxOf } from "../drawnBox";
import { isMask, membersOf, pathOfGroup } from "../groups";
import { makeGroup } from "../makers";
import { gradientAxisOf } from "../paint";
import { tracksOfShape } from "../pose";
import type { TDoc, TGroup, TMotionOrder, TMotionParts, TPaint, TShape } from "../schema";

/**
 * What a ready-made motion moves: the drawing as parts that lie apart, in the order they go in.
 * A part is a shape, a group that's one thing (a tree, a house), or a letter of a text or a
 * word that's one path, which is cut into its letters for this.
 */

export interface IPart {
	/** The shape or group that's moved. */
	id: string;
	isGroup: boolean;
	/** The shapes in it, bottom first; just the one when it's a shape. */
	shapes: TShape[];
	/** What it covers on the page, its lines' width included. */
	box: IBounds;
	middle: TVec;
	width: number;
	height: number;
	/** The point on the page it turns and resizes around by itself. */
	pivot: TVec;
	/** From a direction on the page to one in the space its position is measured in. */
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

/** A shape cut into its pieces for a motion: they're drawn in its place while the motion is there. */
export interface ICut {
	shapeId: string;
	group: TGroup;
	pieces: TShape[];
}

/** Longer runs of pieces than this stay one shape: each piece is a shape with keyframes of its own. */
const MOST_PIECES = 120;

/** Where each part's shapes are on the page: their own place, and that of the groups around them. */
const places = new WeakMap<TShape, TMatrix>();

/** From a shape's own space to the page, as it's drawn at rest. */
export const placeOnPage = (shape: TShape): TMatrix => places.get(shape) ?? matrixOfShape(shape);

/** A copy of a shape made for a motion lies where the shape does. */
export const placedAs = (copy: TShape, shape: TShape): TShape => {
	places.set(copy, placeOnPage(shape));
	return copy;
};

const areaOf = (box: IBounds) =>
	Math.max(box.maxX - box.minX, 0) * Math.max(box.maxY - box.minY, 0);

const overlapOf = (a: IBounds, b: IBounds) =>
	Math.max(Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX), 0) *
	Math.max(Math.min(a.maxY, b.maxY) - Math.max(a.minY, b.minY), 0);

/**
 * Whether two things lie on each other or across each other (a fence's post and its rail), so
 * moving one alone would take them apart; a corner that just reaches over the other doesn't.
 */
const holdTogether = (a: IBounds, b: IBounds, share: number) => {
	const across = Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX);
	const down = Math.min(a.maxY, b.maxY) - Math.max(a.minY, b.minY);
	if (across <= 0 || down <= 0) {
		return false;
	}
	const isCrossed =
		across > 0.8 * Math.min(a.maxX - a.minX, b.maxX - b.minX) &&
		down > 0.8 * Math.min(a.maxY - a.minY, b.maxY - b.minY);
	return isCrossed || across * down > share * Math.min(areaOf(a), areaOf(b));
};

/** Whether things lie beside each other rather than on each other: letters in a word, birds in a sky. */
const areApart = (boxes: IBounds[]) => {
	const sorted = [...boxes].sort((a, b) => a.minX - b.minX);
	return sorted.every((box, i) => {
		for (let j = i + 1; j < sorted.length && sorted[j].minX < box.maxX; j++) {
			if (holdTogether(box, sorted[j], 0.3)) {
				return false;
			}
		}
		return true;
	});
};

/** The document with nothing moving, which is what's measured: the drawing itself. */
export const atRest = (doc: TDoc): TDoc => ({
	...doc,
	shapes: doc.shapes.map((shape) => (shape.effects.length > 0 ? { ...shape, effects: [] } : shape)),
	groups: doc.groups.map((group) => (group.effects.length > 0 ? { ...group, effects: [] } : group)),
	animation: { ...doc.animation, tracks: [] },
});

// ---- Cutting a shape into its pieces ----

interface IPiece {
	pointIds: Set<string>;
	outlines: TVec[][];
	box: IBounds;
}

const unionFind = (count: number) => {
	const parent = Array.from({ length: count }, (_, i) => i);
	const rootOf = (i: number): number => {
		let at = i;
		while (parent[at] !== at) {
			parent[at] = parent[parent[at]];
			at = parent[at];
		}
		return at;
	};
	return {
		rootOf,
		join: (a: number, b: number) => {
			parent[rootOf(a)] = rootOf(b);
		},
	};
};

/** The dot of an i, the two of an ö: small, right over or under the rest of its letter. */
const isMarkOf = (small: IBounds, large: IBounds) => {
	if (areaOf(small) > 0.4 * areaOf(large)) {
		return false;
	}
	const across = Math.min(small.maxX, large.maxX) - Math.max(small.minX, large.minX);
	const gap = Math.max(small.minY - large.maxY, large.minY - small.maxY);
	return (
		across >= 0.5 * Math.min(small.maxX - small.minX, large.maxX - large.minX) &&
		gap < 0.35 * (large.maxY - large.minY)
	);
};

/** The separate pieces of a shape's outline: each with its holes, and a letter with its dots. */
const piecesOf = (shape: TShape): IPiece[] => {
	const place = new Map(shape.points.map((point, i) => [point.id, i]));
	const { rootOf, join } = unionFind(shape.points.length);
	for (const edge of shape.edges) {
		const a = place.get(edge.a);
		const b = place.get(edge.b);
		if (a !== undefined && b !== undefined) {
			join(a, b);
		}
	}
	const pointById = new Map(shape.points.map((point) => [point.id, point]));
	const byRoot = new Map<number, IPiece>();
	for (const edge of shape.edges) {
		const a = pointById.get(edge.a);
		const b = pointById.get(edge.b);
		if (!a || !b) {
			continue;
		}
		const root = rootOf(place.get(edge.a) ?? 0);
		let piece = byRoot.get(root);
		if (!piece) {
			piece = { pointIds: new Set(), outlines: [[]], box: boundsOf([]) };
			byRoot.set(root, piece);
		}
		piece.pointIds.add(a.id).add(b.id);
		piece.outlines[0].push(...flattenCurve(curveOfEdge(edge, [a.x, a.y], [b.x, b.y]), 8));
	}
	const loose = [...byRoot.values()];
	for (const piece of loose) {
		piece.box = boundsOf(piece.outlines[0]);
	}
	const groups = unionFind(loose.length);
	loose.forEach((one, i) => {
		loose.forEach((other, j) => {
			if (i === j || areaOf(one.box) > areaOf(other.box)) {
				return;
			}
			const isInside =
				overlapOf(one.box, other.box) > 0.98 * areaOf(one.box) &&
				isInsidePolygons(other.outlines, one.outlines[0][0]);
			if (isInside || isMarkOf(one.box, other.box)) {
				groups.join(i, j);
			}
		});
	});
	const joined = new Map<number, IPiece>();
	loose.forEach((piece, i) => {
		const root = groups.rootOf(i);
		const known = joined.get(root);
		joined.set(
			root,
			known
				? {
						pointIds: new Set([...known.pointIds, ...piece.pointIds]),
						outlines: [...known.outlines, ...piece.outlines],
						box: unionBounds(known.box, piece.box),
					}
				: piece,
		);
	});
	return [...joined.values()];
};

/** Whether pieces stand in a row, as a word's letters do. */
const isRow = (boxes: IBounds[]) => {
	if (boxes.length < 3) {
		return false;
	}
	const all = boxes.reduce(unionBounds);
	const heights = boxes.map((box) => box.maxY - box.minY).sort((a, b) => a - b);
	const usual = heights[Math.floor(heights.length / 2)];
	return all.maxY - all.minY < 2.2 * usual && all.maxX - all.minX > 1.4 * usual && areApart(boxes);
};

/** A paint laid across a whole shape, as one of its pieces has it: the same colours in the same places. */
const paintInPiece = (paint: TPaint, whole: IBounds, piece: IBounds): TPaint => {
	const size = [piece.maxX - piece.minX || 1, piece.maxY - piece.minY || 1];
	const shareIn = ([x, y]: TVec): TVec => [(x - piece.minX) / size[0], (y - piece.minY) / size[1]];
	if (!("span" in paint) || paint.span !== "shape") {
		return paint;
	}
	if (paint.kind === "linear") {
		const [from, to] = gradientAxisOf(paint, whole);
		return { ...paint, gradientLine: [shareIn(from), shareIn(to)] };
	}
	if (paint.kind === "radial" || paint.kind === "conic") {
		const [x, y] = paint.gradientCenter;
		const longer = Math.max(whole.maxX - whole.minX, whole.maxY - whole.minY);
		return {
			...paint,
			gradientCenter: shareIn([
				whole.minX + x * (whole.maxX - whole.minX),
				whole.minY + y * (whole.maxY - whole.minY),
			]),
			gradientRadius: Math.min((paint.gradientRadius * longer) / Math.max(...size), 4),
		};
	}
	return paint;
};

const canBeCut = (doc: TDoc, shape: TShape) =>
	shape.symmetry.kind === "none" &&
	!shape.crossing &&
	!shape.stamps.enabled &&
	!shape.follow &&
	!shape.effects.some((effect) => effect.enabled) &&
	tracksOfShape(doc, shape.id).length === 0 &&
	!isMask(doc, shape);

/**
 * A text, or a word that's one path, as a group of its letters. Null when it stays whole: it has
 * one piece, or its pieces aren't things by themselves (`isAlone` cuts what's the whole drawing
 * wherever it comes apart).
 */
const cutOf = (doc: TDoc, shape: TShape, prefix: string, isAlone: boolean): ICut | null => {
	if (!canBeCut(doc, shape)) {
		return null;
	}
	const pieces = piecesOf(shape);
	if (pieces.length < 2 || pieces.length > MOST_PIECES) {
		return null;
	}
	if (!shape.text && !isAlone && !isRow(pieces.map((piece) => piece.box))) {
		return null;
	}
	const whole = localBoundsOf(shape);
	const group = makeGroup(shape.name, {
		id: `${prefix}letters-${shape.id}`,
		parentId: shape.groupId,
	});
	const base = matrixOfShape(shape);
	const words = shape.text ? [...shape.text.content.replace(/\s/g, "")] : [];
	return {
		shapeId: shape.id,
		group,
		pieces: pieces.map((piece, i) => {
			const points = shape.points.filter((point) => piece.pointIds.has(point.id));
			const edges = shape.edges.filter((edge) => piece.pointIds.has(edge.a));
			const edgeIds = new Set(edges.map((edge) => edge.id));
			const own: TShape = {
				...shape,
				id: `${prefix}letter-${shape.id}-${i}`,
				name: words.length === pieces.length ? words[i] : `${shape.name} ${i + 1}`,
				groupId: group.id,
				linkId: null,
				text: null,
				points,
				edges,
				surfaces: Object.fromEntries(
					Object.entries(shape.surfaces).filter(([key]) =>
						key.split("+").every((id) => edgeIds.has(id)),
					),
				),
			};
			const box = localBoundsOf(own);
			// It turns and resizes around its own middle, from where it is.
			own.origin = centerOf(box);
			const at = applyMatrix(base, own.origin);
			const now = applyMatrix(matrixOfShape(own), own.origin);
			own.transform = {
				...shape.transform,
				x: shape.transform.x + at[0] - now[0],
				y: shape.transform.y + at[1] - now[1],
			};
			if (shape.fill) {
				own.fill = paintInPiece(shape.fill, whole, box);
			}
			own.stroke = {
				...shape.stroke,
				paint: paintInPiece(shape.stroke.paint, whole, box) as TShape["stroke"]["paint"],
			};
			return own;
		}),
	};
};

// ---- Finding the parts ----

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

/** What's one step inside a group (or the document) of those shapes: whole groups as one, the rest by itself. */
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
	/** The document with what had to be cut up cut up, its pieces in place of the whole. */
	doc: TDoc;
	parts: IPart[];
	cuts: ICut[];
	/** What the parts cover together. */
	box: IBounds;
}

/** The document with shapes cut into pieces: each hidden, its pieces right over it. */
const withCuts = (doc: TDoc, cuts: ICut[]): TDoc => {
	if (cuts.length === 0) {
		return doc;
	}
	const byId = new Map(cuts.map((cut) => [cut.shapeId, cut]));
	return {
		...doc,
		shapes: doc.shapes.flatMap((shape) => {
			const cut = byId.get(shape.id);
			return cut ? [{ ...shape, isHidden: true }, ...cut.pieces] : [shape];
		}),
		groups: [...doc.groups, ...cuts.map((cut) => cut.group)],
	};
};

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
		// A drawing that's one group is what's in it.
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
		// A direction on the page, as the groups around it (turned or resized by hand) have it.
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

// ---- The order they go in ----

/** Whether parts stand in a row across, as a wordmark does: they then go in as it's read. */
export const standInRow = (parts: IPart[], box: IBounds) =>
	parts.length > 1 &&
	box.maxX - box.minX > 1.6 * (box.maxY - box.minY) &&
	parts.filter((part) => part.height > 0.4 * (box.maxY - box.minY)).length > parts.length / 2 &&
	parts.filter((part) => part.on === null).length > parts.length / 2;

const placeIn = (
	order: Exclude<TMotionOrder, "auto">,
	part: IPart,
	i: number,
	middle: TVec,
): number => {
	switch (order) {
		case "drawing":
			return i;
		case "leftToRight":
			return part.box.minX + part.width * 0.2;
		case "rightToLeft":
			return -part.box.maxX + part.width * 0.2;
		case "topToBottom":
			return part.box.minY + part.height * 0.2;
		case "bottomToTop":
			return -part.box.maxY + part.height * 0.2;
		case "fromMiddle":
		case "toMiddle": {
			const away = Math.hypot(part.middle[0] - middle[0], part.middle[1] - middle[1]);
			return order === "fromMiddle" ? away : -away;
		}
		case "largestFirst":
			return -areaOf(part.box);
		case "smallestFirst":
			return areaOf(part.box);
		case "random":
			return hashToUnit(`${part.id}order`);
	}
};

/** Turns stretched to go from 0 to 1. */
const spreadOut = (turns: number[]) => {
	const first = Math.min(...turns);
	const reach = Math.max(...turns) - first;
	return turns.map((turn) => (reach > 0 ? (turn - first) / reach : 0));
};

/**
 * Says of each part when its turn is, from 0 to 1: by where it lies, so parts far apart in the
 * picture are apart in time and two at the same place go together.
 */
export const putInOrder = (parts: IPart[], order: Exclude<TMotionOrder, "auto">, box: IBounds) => {
	if (parts.length === 0) {
		return;
	}
	const middle = centerOf(box);
	const values = parts.map((part, i) => placeIn(order, part, i, middle));
	const sorted = [...new Set(values.map((value) => Math.round(value * 10) / 10))].sort(
		(a, b) => a - b,
	);
	const first = sorted[0];
	const reach = Math.max(sorted[sorted.length - 1] - first, 1e-6);
	const turns = values.map((value) => {
		const rank = sorted.indexOf(Math.round(value * 10) / 10) / Math.max(sorted.length - 1, 1);
		return Math.min(Math.max(((value - first) / reach + rank) / 2, 0), 1);
	});
	// Built up in the order it was drawn, it's taken down from the top.
	const goes = order === "drawing" ? turns.map((turn) => 1 - turn) : turns;
	const [turn, leaves] = [spreadOut(turns), spreadOut(goes)];
	parts.forEach((part, i) => {
		part.turn = turn[i];
		part.leaves = leaves[i];
	});
};

/** Things that hold together while a drawing stays: a cup and its handle, a house and its path. */
export interface IBody {
	id: string;
	parts: IPart[];
	box: IBounds;
	middle: TVec;
	width: number;
	height: number;
	bulk: number;
	/** What the rest lies on (a badge's disc, a hill): it keeps still while they move. */
	isGround: boolean;
	/** Its place among the bodies, from 0 (first) to 1. */
	turn: number;
}

/**
 * Parts gathered into what can move without anything coming apart: whatever lies on a thing or
 * half over it goes with it, but what lies on a ground is free of it. With nothing free, the
 * whole drawing is one body.
 */
export const bodiesOf = (parts: IPart[]): IBody[] => {
	if (parts.length === 0) {
		return [];
	}
	const isHost = new Set(parts.map((part) => part.on));
	const grounds = new Set<IPart>();
	for (const part of parts) {
		const isLarge = part.bulk > 0.3 || (part.on && grounds.has(part.on) && part.bulk > 0.1);
		if (isLarge && isHost.has(part)) {
			grounds.add(part);
		}
	}
	const free = parts.filter((part) => !grounds.has(part));
	const leader = new Map(free.map((part) => [part, part]));
	const leaderOf = (part: IPart): IPart => {
		const next = leader.get(part) ?? part;
		return next === part ? part : leaderOf(next);
	};
	free.forEach((part, i) => {
		for (const other of free.slice(0, i)) {
			if (part.on === other || holdTogether(part.box, other.box, 0.2)) {
				leader.set(leaderOf(part), leaderOf(other));
			}
		}
	});
	const together = new Map<IPart, IPart[]>();
	for (const part of free) {
		together.set(leaderOf(part), [...(together.get(leaderOf(part)) ?? []), part]);
	}
	const bodyOf = (own: IPart[], isGround: boolean): IBody => {
		const box = own.map((part) => part.box).reduce(unionBounds);
		return {
			id: own[0].id,
			parts: own,
			box,
			middle: centerOf(box),
			width: box.maxX - box.minX,
			height: box.maxY - box.minY,
			bulk: Math.max(...own.map((part) => part.bulk)),
			isGround,
			turn: Math.min(...own.map((part) => part.turn)),
		};
	};
	const bodies = [...together.values()].map((own) => bodyOf(own, false));
	const isStill = (body: IBody) => grounds.size > 0 && body.bulk > 0.2;
	if (bodies.every(isStill)) {
		return [{ ...bodyOf(parts, false), turn: 0 }];
	}
	const loose = bodies.filter((body) => !isStill(body));
	const turns = spreadOut(loose.map((body) => body.turn));
	return [
		...[...grounds].map((part) => bodyOf([part], true)),
		...bodies.filter(isStill).map((body) => ({ ...body, isGround: true })),
		...loose.map((body, i) => ({ ...body, turn: turns[i] })),
	];
};
