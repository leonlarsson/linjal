import { lineOfShape } from "#/doc/display/followers";
import { sceneOf } from "#/doc/display/scene";
import { newShape } from "#/doc/makers";
import { withWordsInStep } from "#/doc/readyMotions/keepUp";
import { type TDoc } from "#/doc/schema";
import { type TShape, type TText } from "#/doc/schema/shape";
import { sizedCurves } from "#/doc/text/textOnPath";
import { notify } from "#/editor/asking/toasts";
import { boundsOfShape } from "#/editor/canvas/hitTest";
import { textSpot } from "#/editor/canvas/textInHand";
import { editor, NO_SELECTION, selectedShapes, shapeById } from "#/editor/store/store";
import { isEmptyBounds, type TVec } from "#/lib/math";

import { setDocFollower, setDocOpened } from "../../store/store";

import {
	bringTextsUpToDate,
	changeText,
	middleOf,
	outlineAgain,
	outlineOf,
	titleOf,
} from "./changingText";
import { fontNow, loadFont } from "./fonts";

interface IPlaceTextOptions extends TText {
	color: string;
}

/**
 * Puts text in the document as a shape of its own, and selects it.
 * Given a line, the text is set along it, in the same undo step.
 */
export const placeText = async (
	{ color, ...text }: IPlaceTextOptions,
	lineId: string | null = null,
) => {
	const font = await loadFont(text.fontId);
	const { layout, points, edges, surfaces } = outlineOf(font, text);

	if (edges.length === 0) {
		notify("Nothing to place", "The font has no glyphs for this text.", "error");

		return null;
	}

	const state = editor();
	const at = textSpot() ?? [state.doc.width / 2, state.doc.height / 2];
	const middle = middleOf(layout);
	const shape = newShape({
		name: titleOf(text.content),
		text,
		points,
		edges,
		surfaces,
		fill: { kind: "solid", color },
		origin: middle,
		transform: { x: at[0] - middle[0], y: at[1] - middle[1], rotation: 0, scaleX: 1, scaleY: 1 },
	});
	shape.stroke.enabled = false;
	state.commit(
		(doc) => {
			doc.shapes.push(shape);
		},
		{ coalesce: `text-${shape.id}` },
	);
	state.setTool("select");
	state.select({ ...NO_SELECTION, shapeIds: [shape.id] });

	if (lineId === null || !putTextOnLine(shape.id, lineId)) {
		state.endCoalescing();
	}

	if (layout.missing.length > 0) {
		notify(
			"Some characters were left out",
			`Not in the font: ${[...new Set(layout.missing)].join(" ")}`,
		);
	}

	return shape.id;
};

/** The text and the line of a selection that is one of each, for putting the one on the other. */
export const textAndLineOf = (shapes: TShape[]) => {
	const [text, ...moreText] = shapes.filter((shape) => shape.text);
	const [line, ...moreLines] = shapes.filter(canCarryText);

	return text && line && moreText.length === 0 && moreLines.length === 0 && shapes.length === 2
		? { text, line }
		: null;
};

/**
 * Keeps every text that follows a line on that line.
 * After a change to the line or to the text's own place, the text is laid along the line as it is now.
 * A text whose line is gone keeps the line as it last was.
 */
export const textsOnTheirLines = (before: TDoc, next: TDoc): TDoc => {
	if (next.shapes === before.shapes) {
		return next;
	}

	const beforeById = new Map(before.shapes.map((shape) => [shape.id, shape]));
	const nextById = new Map(next.shapes.map((shape) => [shape.id, shape]));
	const changes = new Map<string, TShape>();

	for (const shape of next.shapes) {
		const onPath = shape.text?.onPath;

		if (!shape.text || !onPath?.lineId) {
			continue;
		}

		const found = nextById.get(onPath.lineId);

		if (!found || found.text) {
			changes.set(shape.id, {
				...shape,
				text: { ...shape.text, onPath: { ...onPath, lineId: null } },
			});
			continue;
		}

		// Neither has changed: nothing to do (unchanged shapes are the very same objects).
		if (beforeById.get(found.id) === found && beforeById.get(shape.id) === shape) {
			continue;
		}

		const textBefore = beforeById.get(shape.id);
		const placeOf = (one: TShape) => JSON.stringify([one.transform, one.origin]);
		let line: TShape = found;

		if (
			beforeById.get(found.id) === found &&
			textBefore?.text?.onPath?.lineId === found.id &&
			placeOf(textBefore) !== placeOf(shape)
		) {
			// The text itself was moved, turned or resized: its line goes with it.
			// The text has no size of its own on a line, so resizing it resizes the line.
			line = {
				...found,
				transform: {
					...shape.transform,
					scaleX: found.transform.scaleX * shape.transform.scaleX,
					scaleY: found.transform.scaleY * shape.transform.scaleY,
				},
				origin: [...shape.origin] as TVec,
			};
			changes.set(line.id, line);
		}

		const chain = lineOfShape(line);

		if (!chain) {
			continue;
		}

		// Along the line at the size it's resized to, at its place and turn.
		const curves = sizedCurves(chain.curves, line);
		const place = {
			transform: { ...line.transform, scaleX: 1, scaleY: 1 },
			origin: [...line.origin] as TVec,
		};
		const isSame =
			JSON.stringify(curves) === JSON.stringify(onPath.curves) &&
			chain.isClosed === onPath.isClosed &&
			JSON.stringify([place.transform, place.origin]) ===
				JSON.stringify([shape.transform, shape.origin]);

		if (isSame) {
			continue;
		}

		const text = {
			...shape.text,
			onPath: { ...onPath, curves, isClosed: chain.isClosed },
		};
		const font = fontNow(text.fontId);
		const placed = { ...shape, text, ...place };

		if (!font) {
			// Its font isn't read yet: the letters are set again as soon as it is.
			changes.set(shape.id, placed);
			void loadFont(text.fontId).then((loaded) => outlineAgain(shape.id, loaded));
			continue;
		}

		const laid = outlineOf(font, text);
		changes.set(shape.id, {
			...placed,
			text: laid.text,
			points: laid.points,
			edges: laid.edges,
			surfaces: laid.surfaces,
		});
	}

	return changes.size === 0
		? next
		: { ...next, shapes: next.shapes.map((shape) => changes.get(shape.id) ?? shape) };
};

/** Whether a shape can carry a text along it: anything drawn with lines, but not a text or an image. */
export const canCarryText = (shape: TShape) => !shape.text && shape.edges.length > 0;

/** The texts set along a line, for showing the line what it carries. */
export const textsOnLine = (doc: TDoc, lineId: string) =>
	doc.shapes.filter((shape) => shape.text?.onPath?.lineId === lineId);

/**
 * Sets a text along a line.
 * The line stays a shape of its own, to change, hide or delete.
 * The text follows it for as long as it's there.
 */
export const putTextOnLine = (textId: string, lineId: string) => {
	const state = editor();
	const text = shapeById(state.doc, textId);
	const line = shapeById(state.doc, lineId);

	if (!text?.text || text.isLocked || !line || !canCarryText(line)) {
		return false;
	}

	const chain = lineOfShape(line);

	if (!chain) {
		return false;
	}

	const id = text.id;
	// The text takes the line's place, turn and size, so the line's own space is the text's.
	state.commit(
		(doc) => {
			const shape = doc.shapes.find((candidate) => candidate.id === id);

			if (shape) {
				// The line's place and turn, not its size: the letters keep theirs.
				shape.transform = { ...line.transform, scaleX: 1, scaleY: 1 };
				shape.origin = [...line.origin];
				doc.animation.tracks = doc.animation.tracks.filter(
					(track) =>
						!(
							track.shapeId === id &&
							[
								"transform.x",
								"transform.y",
								"transform.rotation",
								"transform.scaleX",
								"transform.scaleY",
							].includes(track.property)
						),
				);
			}
		},
		{ coalesce: `text-${id}` },
	);
	changeText(id, {
		onPath: {
			lineId: line.id,
			curves: sizedCurves(chain.curves, line),
			isClosed: chain.isClosed,
			offset: 0,
			width: 0,
			letters: [],
		},
		boxWidth: null,
	});
	state.endCoalescing();
	state.select({ ...NO_SELECTION, shapeIds: [id] });

	return true;
};

/** Sets the selected text along the selected line. */
export const putTextOnPath = () => {
	const pair = textAndLineOf(selectedShapes(editor()));

	if (!pair || !putTextOnLine(pair.text.id, pair.line.id)) {
		notify("Select a text and a line", "The text is set along the line.");
	}
};

const middleOnPage = (shapeId: string): TVec | null => {
	const state = editor();
	const posed = sceneOf(state.doc, state.time).byId.get(shapeId);

	if (!posed) {
		return null;
	}

	const box = boundsOfShape(posed);

	return isEmptyBounds(box) ? null : [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2];
};

/** Sets a text that follows a line in rows again, where it is. */
export const releaseTextFromPath = () => {
	const state = editor();

	for (const shape of selectedShapes(state)) {
		if (!shape.text?.onPath || shape.isLocked) {
			continue;
		}

		const { id } = shape;
		const was = middleOnPage(id);
		changeText(id, { onPath: null });
		const now = middleOnPage(id);

		if (was && now && fontNow(shape.text.fontId)) {
			state.commit(
				(doc) => {
					const text = doc.shapes.find((candidate) => candidate.id === id);

					if (text) {
						text.transform.x += was[0] - now[0];
						text.transform.y += was[1] - now[1];
					}
				},
				{ coalesce: `text-${id}` },
			);
		}

		state.endCoalescing();
	}
};

setDocFollower((before, next) => withWordsInStep(before, textsOnTheirLines(before, next)));

setDocOpened(bringTextsUpToDate);
