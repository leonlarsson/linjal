import { tidyGroups } from "../groups";
import { newId } from "../ids";
import { DOCUMENT_ID, DocSchema, type TDoc } from "../schema";

/**
 * Reads a document from outside (a file, storage, a paste): anything that isn't trusted to be
 * in today's shape. What it holds that can't be used (tracks of shapes that are gone, edges
 * to missing points) is taken out. Returns null when it can't be a document at all.
 */
export const repairDoc = (input: unknown): TDoc | null => {
	if (typeof input !== "object" || input === null || Array.isArray(input)) {
		return null;
	}

	const raw = { ...(input as Record<string, unknown>) };

	if (typeof raw.id !== "string") {
		raw.id = newId();
	}

	const parsed = DocSchema.safeParse(raw);

	if (!parsed.success) {
		return null;
	}

	const doc = parsed.data;
	// Tracks sorted by time, and none for shapes or groups that are gone. The document's own stay.
	const shapeIds = new Set([
		DOCUMENT_ID,
		...doc.shapes.map((shape) => shape.id),
		...doc.groups.map((group) => group.id),
	]);
	doc.animation.tracks = doc.animation.tracks
		.filter((track) => shapeIds.has(track.shapeId))
		.map((track) => ({ ...track, keys: [...track.keys].sort((a, b) => a.time - b.time) }));

	// Edges whose points are missing can't be drawn.
	for (const shape of doc.shapes) {
		const pointIds = new Set(shape.points.map((point) => point.id));
		shape.edges = shape.edges.filter(
			(edge) => pointIds.has(edge.a) && pointIds.has(edge.b) && edge.a !== edge.b,
		);
	}

	tidyGroups(doc);

	return doc;
};
