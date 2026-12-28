import { type Font } from "opentype.js";

import { newId } from "#/doc/ids";
import { makeGroup } from "#/doc/makers";
import { moveOrigin } from "#/doc/operations";
import { type TShape, type TText } from "#/doc/schema/shape";
import { filledShapeFromPathData } from "#/doc/svg/svgPath";
import { notify } from "#/editor/asking/toasts";
import { editor, NO_SELECTION, selectedShapes } from "#/editor/store/store";

import { INK, optionsOf, titleOf } from "./changingText";
import { DEFAULT_FONT_ID, loadFont } from "./fonts";
import { layoutText } from "./layout";

const lettersOf = (shape: TShape, text: TText, font: Font, groupId: string) =>
	layoutText(font, optionsOf(text)).letters.flatMap((letter) => {
		const made = filledShapeFromPathData(letter.d, letter.character, INK);

		if (!made) {
			return [];
		}

		const one: TShape = {
			...structuredClone(shape),
			id: newId(),
			name: letter.character,
			text: null,
			groupId,
			points: made.points,
			edges: made.edges,
			surfaces: made.surfaces,
		};
		// Each turns and resizes around its own middle from here on.
		moveOrigin(one, made.origin);

		return [one];
	});

/**
 * Turns the selected text into plain shapes, one for each letter, kept together in a group.
 * Their points can then be edited.
 * The words can't be retyped any more.
 */
export const convertTextToShapes = async () => {
	const texts = selectedShapes(editor()).filter((shape) => shape.text && !shape.isLocked);

	if (texts.length === 0) {
		return;
	}

	const fontsById = new Map<string, Font>();

	for (const shape of texts) {
		const id = shape.text?.fontId ?? DEFAULT_FONT_ID;

		if (!fontsById.has(id)) {
			fontsById.set(id, await loadFont(id));
		}
	}

	const state = editor();
	const madeIds: string[] = [];
	state.commit((doc) => {
		for (const source of texts) {
			const { id } = source;
			const at = doc.shapes.findIndex((shape) => shape.id === id);
			const shape = doc.shapes[at];
			const font = source.text ? fontsById.get(source.text.fontId) : undefined;

			if (!shape?.text || !source.text) {
				continue;
			}

			if (!font) {
				// Its font is no longer at hand: the outline it has is kept, as one shape.
				shape.text = null;
				madeIds.push(shape.id);
				continue;
			}

			const group = makeGroup(titleOf(source.text.content), { parentId: source.groupId });
			// Made from the shape as it was before this change began: a plain copy, not a draft.
			const letters = lettersOf(source, source.text, font, group.id);

			if (letters.length < 2) {
				shape.text = null;
				madeIds.push(shape.id);
				continue;
			}

			doc.groups.push(group);
			doc.shapes.splice(at, 1, ...letters);
			doc.animation.tracks = doc.animation.tracks.filter((track) => track.shapeId !== id);
			madeIds.push(...letters.map((letter) => letter.id));
		}
	});
	state.select({ ...NO_SELECTION, shapeIds: madeIds });
	notify("Converted to shapes", "The letters are shapes now. Their points can be edited.");
};
