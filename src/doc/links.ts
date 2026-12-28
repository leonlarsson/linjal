import type { TDoc } from "./schema";
import type { TShape } from "./schema/shape";

/**
 * Linked copies: shapes that name the same `linkId` are one drawing used in several places.
 * Each keeps what's its own (its name, its place, turn and size, its group, whether it's
 * hidden or locked, the line it rides); everything else (the points, the lines, the fills, the
 * stroke, the glow, the effects) is shared, so changing one changes them all.
 */

/** What each linked copy keeps for itself. */
const OWN: (keyof TShape)[] = [
	"id",
	"name",
	"groupId",
	"transform",
	"isHidden",
	"isLocked",
	"follow",
	"linkId",
];

const isOwn = new Set<string>(OWN);

const sharedDiffers = (before: TShape, after: TShape) =>
	(Object.keys(after) as (keyof TShape)[]).some(
		(key) => !isOwn.has(key) && before[key] !== after[key],
	);

/**
 * After a change: where a linked shape's shared part changed, its copies take it. The first
 * changed shape of a link is the one the others follow. Unchanged documents come back as they are.
 */
export const syncLinked = (before: TDoc, next: TDoc): TDoc => {
	if (before.shapes === next.shapes || !next.shapes.some((shape) => shape.linkId !== null)) {
		return next;
	}

	const was = new Map(before.shapes.map((shape) => [shape.id, shape]));
	const sources = new Map<string, TShape>();

	for (const shape of next.shapes) {
		if (shape.linkId === null || sources.has(shape.linkId)) {
			continue;
		}

		const old = was.get(shape.id);

		if (old && old !== shape && old.linkId === shape.linkId && sharedDiffers(old, shape)) {
			sources.set(shape.linkId, shape);
		}
	}

	if (sources.size === 0) {
		return next;
	}

	return {
		...next,
		shapes: next.shapes.map((shape) => {
			const source = shape.linkId === null ? undefined : sources.get(shape.linkId);

			if (!source || source === shape) {
				return shape;
			}

			const kept = Object.fromEntries(OWN.map((key) => [key, shape[key]]));

			return { ...source, ...kept } as TShape;
		}),
	};
};

/** The shapes linked with a shape, itself included; just itself when it's linked to nothing. */
export const linkedWith = (doc: Pick<TDoc, "shapes">, shape: TShape) =>
	shape.linkId === null ? [shape] : doc.shapes.filter((other) => other.linkId === shape.linkId);
