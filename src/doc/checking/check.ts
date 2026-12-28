import { applyMatrix } from "#/lib/math";

import {
	GROUP_PROPERTIES,
	pointOfProperty,
	SHAPE_PROPERTIES,
	settingOfProperty,
	surfaceOfProperty,
} from "../animation/animatable";
import { clipTimesOf } from "../animation/clips";
import { matrixOfShape } from "../display/posed";
import { freshTopologyOf } from "../geometry/topology";
import { pathOfGroup } from "../groups";
import { isPainted, problemsInPixels } from "../pixels/shape";
import { DOCUMENT_ID, DocSchema, docOwnerOf, type TDoc } from "../schema";
import { type TShape } from "../schema/shape";
import { hasOutline } from "../text/characters";

import { plainIssues } from "./issues";
import { unknownKeysIn } from "./unknownKeys";

/**
 * Checking a document written outside the editor (by hand, by a script, by a model) before
 * it's opened. A document that isn't in today's shape doesn't open at all, and one that is can
 * still hold things that are quietly dropped or never drawn: an edge to a point that isn't
 * there, a fill for a surface the lines don't close, keyframes for a property nothing has.
 * `checkDoc()` names each of those in a sentence, so whoever wrote the document can put it right.
 */

export interface IDocCheck {
	/** Whether the editor will open it. */
	opens: boolean;
	/** Why it won't open: where in the document, and what's wrong there. */
	errors: string[];
	/** It opens, but this is dropped, ignored or never seen. */
	warnings: string[];
	/** Worth a look: right in some drawings and a mistake in others. */
	notes: string[];
	/** What's in it, to compare with what was meant. */
	summary: Record<string, number> | null;
}

const MAX_LISTED = 40;

const isSame = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Ids used more than once in a list. */
const repeated = (ids: string[]) => {
	const seen = new Set<string>();
	const twice = new Set<string>();

	for (const id of ids) {
		if (seen.has(id)) {
			twice.add(id);
		}

		seen.add(id);
	}

	return [...twice];
};

const draws = (shape: TShape) =>
	(shape.stroke.enabled && shape.stroke.width > 0 && shape.edges.some((edge) => !edge.isHidden)) ||
	shape.fill !== null ||
	Object.values(shape.surfaces).some((paint) => paint !== null) ||
	(shape.dots.enabled && shape.points.length > 0) ||
	(shape.stamps.enabled && shape.stamps.sourceId !== "") ||
	(shape.pixels !== undefined && isPainted(shape.pixels));

const checkShape = (doc: TDoc, shape: TShape, usedIds: Set<string>, warnings: string[]) => {
	const say = (text: string) => warnings.push(`Shape "${shape.name}" (${shape.id}): ${text}`);

	for (const id of repeated(shape.points.map((point) => point.id))) {
		say(`point id "${id}" is used more than once; edges can't tell them apart.`);
	}

	for (const id of repeated(shape.edges.map((edge) => edge.id))) {
		say(`edge id "${id}" is used more than once; surfaces are named by edge ids.`);
	}

	const { enabled, shape: dotShape, character = "" } = shape.dots;

	if (enabled && dotShape === "character" && !hasOutline(character)) {
		say(
			`its dots are the character "${character}", which there's no outline of: an empty box is drawn.`,
		);
	}

	const pointIds = new Set(shape.points.map((point) => point.id));

	for (const edge of shape.edges) {
		if (!pointIds.has(edge.a) || !pointIds.has(edge.b)) {
			say(`edge "${edge.id}" joins a point that isn't in this shape; it's dropped on opening.`);
		} else if (edge.a === edge.b) {
			say(`edge "${edge.id}" joins a point to itself; it's dropped on opening.`);
		}
	}

	const sound = {
		crossing: shape.crossing,
		points: shape.points,
		edges: shape.edges.filter(
			(edge) => pointIds.has(edge.a) && pointIds.has(edge.b) && edge.a !== edge.b,
		),
	};
	const surfaceKeys = new Set(freshTopologyOf(sound).surfaces.map((surface) => surface.key));

	for (const key of Object.keys(shape.surfaces)) {
		if (!surfaceKeys.has(key)) {
			say(
				`"surfaces" has the key "${key}", but no surface has exactly those edges around it, so that fill is never drawn. A key is the ids of the edges around one surface, sorted and joined by "+".`,
			);
		}
	}

	if (shape.fill !== null && surfaceKeys.size === 0 && !shape.text && shape.edges.length > 0) {
		say(
			"it has a fill, but its lines close no loop, so nothing is filled. Join the last point back to the first.",
		);
	}

	if (shape.pixels) {
		for (const problem of problemsInPixels(shape.pixels)) {
			say(problem);
		}

		if (surfaceKeys.size === 0) {
			say("it has pixels, but its lines close no loop, so none are drawn. Give it a rectangle's.");
		}
	}

	if (shape.groupId !== null && !doc.groups.some((group) => group.id === shape.groupId)) {
		say(`its group "${shape.groupId}" isn't in "groups"; it's left ungrouped.`);
	}

	if (shape.follow && !doc.shapes.some((other) => other.id === shape.follow?.lineId)) {
		say(`it follows the line "${shape.follow.lineId}", which isn't a shape here; it stays put.`);
	}

	if (shape.stamps.enabled) {
		const { sourceId } = shape.stamps;
		const isThere =
			doc.shapes.some((other) => other.id === sourceId) ||
			doc.groups.some((group) => group.id === sourceId);

		if (!isThere) {
			say(
				`its stamps name "${sourceId}", which is no shape or group here; its stroke is drawn instead.`,
			);
		}
	}

	if (shape.stroke.dashLength === 0 && shape.effects.some((effect) => effect.kind === "flow")) {
		say('the "flow" effect moves dashes, and its stroke has none (dashLength is 0).');
	}

	for (const lightId of shape.facets.lightIds) {
		if (!doc.shapes.some((other) => other.id === lightId && other.id !== shape.id)) {
			say(
				`a light of its facets is "${lightId}", which is no other shape here and lights nothing.`,
			);
		}
	}

	const { source, pointId } = shape.light;

	if (source === "point" && !shape.points.some((point) => point.id === pointId)) {
		say(
			`its light shines from the point "${pointId}", which it doesn't have, so it shines from its middle.`,
		);
	}

	if (shape.facets.enabled && shape.fill?.kind !== "solid") {
		say(
			'its facets shade a plain color, and its fill isn\'t one (fill must be { "kind": "solid" }).',
		);
	}

	// A pattern that moves keeps a shape for what comes up later on, empty until then.
	const isForLater =
		shape.points.length === 0 && pathOfGroup(doc, shape.groupId).some(({ pattern }) => pattern);

	if (!shape.isHidden && !isForLater && !draws(shape) && !shape.finish && !usedIds.has(shape.id)) {
		say(
			"it draws nothing: no stroke, no fill, no dots, no stamps, and nothing rides or is masked by it.",
		);
	}

	if (!shape.isHidden && draws(shape) && shape.points.length > 0 && !shape.follow) {
		const matrix = matrixOfShape(shape);
		const reach = shape.stroke.enabled ? shape.stroke.width : 0;
		const spots = shape.points.map((point) => applyMatrix(matrix, [point.x, point.y]));
		const isOutside =
			spots.every(([x]) => x < -reach) ||
			spots.every(([x]) => x > doc.width + reach) ||
			spots.every(([, y]) => y < -reach) ||
			spots.every(([, y]) => y > doc.height + reach);
		const isMoved = doc.animation.tracks.some((track) => track.shapeId === shape.id);

		if (isOutside && !isMoved && shape.groupId === null && shape.effects.length === 0) {
			say(
				`every point is outside the artboard (${doc.width} × ${doc.height}), so exports don't show it. Points are in the shape's own space; its transform moves them onto the page.`,
			);
		}
	}
};

const checkTracks = (doc: TDoc, warnings: string[], notes: string[]) => {
	const seams: string[] = [];
	const { duration, tracks, clips = [] } = doc.animation;
	const held = new Set(clipTimesOf({ shapes: [], animation: doc.animation }).map(({ id }) => id));

	for (const { id, name, start, end } of clips) {
		if (!held.has(id)) {
			warnings.push(
				`Animation "${name}" can't be played: it runs from ${start} to ${end} s, and has to end after it starts, inside the loop (${duration} s).`,
			);
		}
	}

	const shapes = new Map(doc.shapes.map((shape) => [shape.id, shape]));
	const groups = new Set(doc.groups.map((group) => group.id));

	for (const track of tracks) {
		const shape = shapes.get(track.shapeId);
		const group = doc.groups.find((each) => each.id === track.shapeId);
		const isOfDoc = track.shapeId === DOCUMENT_ID;
		const owner = isOfDoc
			? "the document"
			: shape
				? `shape "${shape.name}"`
				: group
					? `group "${group.name}"`
					: `"${track.shapeId}"`;
		const say = (text: string) => warnings.push(`Track "${track.property}" of ${owner}: ${text}`);

		if (!shape && !groups.has(track.shapeId) && !isOfDoc) {
			say("no shape or group has that id; the track is dropped on opening.");
			continue;
		}

		if (track.keys.length === 0) {
			say("it has no keyframes.");
			continue;
		}

		const { property } = track;
		const values = track.keys.map((key) => key.value);
		const pointId = shape ? pointOfProperty(property) : null;
		const isSurface = shape !== undefined && surfaceOfProperty(property) !== null;
		const setting = settingOfProperty(
			shape ?? group ?? (isOfDoc ? docOwnerOf(doc) : undefined),
			property,
		);
		const holds = (type: string) =>
			values.every((value) =>
				type === "number"
					? typeof value === "number"
					: type === "color"
						? typeof value === "string"
						: type === "position"
							? Array.isArray(value)
							: typeof value === "object" && !Array.isArray(value),
			);

		if (pointId !== null) {
			if (!shape?.points.some((point) => point.id === pointId)) {
				say("the shape has no point with that id.");
			} else if (!holds("position")) {
				say("a point's keyframes hold positions, [x, y], in the shape's own space.");
			}
		} else if (isSurface) {
			if (!holds("paint")) {
				say('its keyframes hold whole paints, like { "kind": "solid", "color": "#ff0000" }.');
			}
		} else if (!setting) {
			const known = (shape ? SHAPE_PROPERTIES : GROUP_PROPERTIES).slice(0, 12).join(", ");
			say(
				`nothing is animated by that name. A property is a setting's path, such as ${known}, … (every number, color, position and paint of a ${shape ? "shape" : "group"}), ${shape ? "or surface:<key>, or pt:<point id>" : "with the group's id as shapeId"}.`,
			);
		} else if (!holds(setting.type)) {
			say(
				setting.type === "paint"
					? 'its keyframes hold whole paints, like { "kind": "solid", "color": "#ff0000" }.'
					: `its keyframes hold a ${setting.type}, and one of these isn't one.`,
			);
		}

		const times = track.keys.map((key) => key.time);

		if (times.some((time) => time > duration + 1e-6)) {
			say(`a keyframe is after the loop's end (${duration} s) and never plays.`);
		}

		const first = values[0];
		const last = values[values.length - 1];
		// A whole number of turns ends where it began.
		const isWholeTurns =
			/(rotation|angle)$/i.test(property) &&
			typeof first === "number" &&
			typeof last === "number" &&
			Math.abs((last - first) / 360 - Math.round((last - first) / 360)) < 1e-6;

		if (track.keys.length > 1 && !isSame(first, last) && !isWholeTurns) {
			seams.push(`"${property}" of ${owner}`);
		}
	}

	if (seams.length > 0) {
		const named = seams.slice(0, 6).join(", ");
		notes.push(
			`${seams.length} ${seams.length === 1 ? "track ends" : "tracks end"} on another value than ${seams.length === 1 ? "it starts" : "they start"} with, so ${seams.length === 1 ? "it jumps" : "they jump"} when the loop starts over (a value holds before the first keyframe and after the last): ${named}${seams.length > 6 ? ", …" : ""}. Fine where the shape is out of sight or faded out then; otherwise end on the value it starts with.`,
		);
	}
};

const summaryOf = (doc: TDoc) => {
	const sum = (pick: (shape: TShape) => number) =>
		doc.shapes.reduce((total, shape) => total + pick(shape), 0);

	return {
		shapes: doc.shapes.length,
		groups: doc.groups.length,
		points: sum((shape) => shape.points.length),
		edges: sum((shape) => shape.edges.length),
		surfaces: sum((shape) => freshTopologyOf(shape).surfaces.length),
		glowingShapes: sum((shape) => Number(shape.glow.enabled)),
		effects:
			sum((shape) => shape.effects.length) +
			doc.groups.reduce((total, group) => total + group.effects.length, 0),
		tracks: doc.animation.tracks.length,
		keyframes: doc.animation.tracks.reduce((total, track) => total + track.keys.length, 0),
		loopSeconds: doc.animation.duration,
	};
};

/** Whether a document will open, and what in it won't do what its writer meant. */
export const checkDoc = (input: unknown): IDocCheck => {
	if (typeof input !== "object" || input === null || Array.isArray(input)) {
		return {
			opens: false,
			errors: ['A document is one JSON object: { "id": …, "width": …, "shapes": [ … ] }.'],
			warnings: [],
			notes: [],
			summary: null,
		};
	}

	const parsed = DocSchema.safeParse(input);

	if (!parsed.success) {
		const issues = plainIssues(parsed.error.issues);
		const errors = issues
			.slice(0, MAX_LISTED)
			.map((issue) => `${issue.path.join(".") || "(the document)"}: ${issue.message}`);

		if (issues.length > MAX_LISTED) {
			errors.push(`… and ${issues.length - MAX_LISTED} more.`);
		}

		// The one mistake that isn't a mistake: the editor gives a document without an id one.
		const onlyId = parsed.error.issues.every((issue) => issue.path.join(".") === "id");

		if (!onlyId || "id" in input) {
			return { opens: false, errors, warnings: [], notes: [], summary: null };
		}

		return checkDoc({ ...input, id: "unnamed" });
	}

	const doc = parsed.data;
	const warnings: string[] = [];
	const notes: string[] = [];

	for (const { path, meant } of unknownKeysIn(DocSchema, input)) {
		warnings.push(
			`${path}: there's no setting with that name here, so it does nothing.${meant ? ` "${meant}" was meant?` : ""}`,
		);
	}

	for (const id of repeated([
		...doc.shapes.map((shape) => shape.id),
		...doc.groups.map((group) => group.id),
	])) {
		warnings.push(
			`The id "${id}" is used by more than one shape or group; tracks, groups and riders can't tell them apart.`,
		);
	}

	for (const group of doc.groups) {
		if (group.parentId !== null && !doc.groups.some((other) => other.id === group.parentId)) {
			warnings.push(
				`Group "${group.name}" (${group.id}): its parent "${group.parentId}" isn't in "groups".`,
			);
		}

		if (
			!doc.shapes.some((shape) => shape.groupId === group.id) &&
			!doc.groups.some((other) => other.parentId === group.id)
		) {
			warnings.push(
				`Group "${group.name}" (${group.id}): nothing is in it; it's dropped on opening.`,
			);
		}

		if (group.follow && !doc.shapes.some((shape) => shape.id === group.follow?.lineId)) {
			warnings.push(
				`Group "${group.name}" (${group.id}): it follows a line that isn't a shape here.`,
			);
		}
	}

	// What a group holds lies together in the order of the shapes: opening moves it together,
	// which changes what's drawn over what.
	for (const group of doc.groups) {
		// Something in a group inside this one is in this one too.
		const isInside = (shape: TShape) => {
			let parentId = shape.groupId;

			while (parentId !== null && parentId !== group.id) {
				parentId = doc.groups.find((other) => other.id === parentId)?.parentId ?? null;
			}

			return parentId === group.id;
		};
		const spots = doc.shapes.flatMap((shape, spot) => (isInside(shape) ? [spot] : []));
		const between =
			spots.length > 0
				? doc.shapes
						.slice(spots[0], spots[spots.length - 1] + 1)
						.filter((shape) => !isInside(shape))
				: [];

		if (between.length > 0) {
			warnings.push(
				`Group "${group.name}" (${group.id}): "${between[0].name}" lies between its shapes in "shapes" without being in it. A group's shapes are moved together on opening, which changes the draw order; put them next to each other, or split the group.`,
			);
		}
	}

	// Shapes that are there for others: a line something rides, a text's line, a stamp's source, a mask.
	const usedIds = new Set<string>();

	for (const shape of doc.shapes) {
		for (const id of [shape.follow?.lineId, shape.text?.onPath?.lineId, shape.stamps.sourceId]) {
			if (id) {
				usedIds.add(id);
			}
		}
	}

	for (const group of doc.groups) {
		if (group.follow) {
			usedIds.add(group.follow.lineId);
		}

		if (group.isClipped) {
			const mask = doc.shapes.find((shape) => shape.groupId === group.id);

			if (mask) {
				usedIds.add(mask.id);
			}
		}
	}

	for (const shape of doc.shapes) {
		checkShape(doc, shape, usedIds, warnings);
	}

	checkTracks(doc, warnings, notes);
	const glowing = doc.shapes.filter((shape) => shape.glow.enabled && !shape.isHidden).length;

	if (glowing > 80) {
		notes.push(
			`${glowing} shapes glow. Each is drawn on a canvas of its own first, so this many play slowly: put what glows alike into one shape (several lines that don't touch can be one shape).`,
		);
	}

	const listed = (all: string[]) =>
		all.length > MAX_LISTED
			? [...all.slice(0, MAX_LISTED), `… and ${all.length - MAX_LISTED} more.`]
			: all;

	return {
		opens: true,
		errors: [],
		warnings: listed(warnings),
		notes: listed(notes),
		summary: summaryOf(doc),
	};
};
