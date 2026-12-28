import { type Font } from "opentype.js";

import { isOutlineProperty } from "#/doc/animation/animatable";
import { moveOrigin } from "#/doc/operations";
import { type TDoc } from "#/doc/schema";
import { type TPaint } from "#/doc/schema/paint";
import { type TText } from "#/doc/schema/shape";
import { filledShapeFromPathData } from "#/doc/svg/svgPath";
import { changeAnimated } from "#/editor/animating/change";
import { editor, shapeById } from "#/editor/store/store";
import { type TVec } from "#/lib/math";

import { fontNow, loadFont } from "./fonts";
import { type ITextLayout, type ITextOptions, layoutText } from "./layout";

export const titleOf = (content: string) =>
	content.replace(/\s+/g, " ").trim().slice(0, 32) || "Text";

export const optionsOf = (text: TText): ITextOptions => ({
	text: text.content,
	size: text.size,
	letterSpacing: text.letterSpacing,
	lineHeight: text.lineHeight,
	align: text.align,
	boxWidth: text.boxWidth,
	onPath: text.onPath,
});

export const INK: TPaint = { kind: "solid", color: "#000000" };

export const outlineOf = (font: Font, text: TText) => {
	const layout = layoutText(font, optionsOf(text));
	const d = layout.letters.map((letter) => letter.d).join(" ");
	const made = d === "" ? null : filledShapeFromPathData(d, "", INK);

	return {
		layout,
		// On a line, the text keeps where its letters stand, for riding the line as it moves.
		text:
			text.onPath && layout.run
				? {
						...text,
						onPath: { ...text.onPath, width: layout.run.width, letters: layout.run.letters },
					}
				: text,
		points: made?.points ?? [],
		edges: made?.edges ?? [],
		surfaces: made?.surfaces ?? {},
	};
};

export const middleOf = (layout: ITextLayout): TVec => [
	layout.x + layout.width / 2,
	layout.y + layout.height / 2,
];

/** The property that keyframes where a text starts on its line. */
export const PATH_OFFSET = "text.onPath.offset";

/** Which change of a text is the latest asked for, so an earlier one still waiting for its font gives way. */
const asked = new Map<string, number>();

const setText = (shapeId: string, text: TText, font: Font) => {
	const state = editor();
	const before = shapeById(state.doc, shapeId);

	if (!before?.text) {
		return;
	}

	const { layout, points, edges, surfaces, text: laid } = outlineOf(font, text);
	// A change of alignment alone leaves the words where they are: only the side they grow from changes.
	// So the shape is moved back by as far as its outline moved over.
	const fontBefore = fontNow(before.text.fontId);
	const slide =
		text.align !== before.text.align && fontBefore
			? middleOf(layoutText(fontBefore, optionsOf(before.text)))[0] -
				middleOf(layoutText(fontBefore, optionsOf({ ...before.text, align: text.align })))[0]
			: 0;
	state.commit(
		(doc) => {
			const shape = doc.shapes.find((candidate) => candidate.id === shapeId);

			if (!shape?.text) {
				return;
			}

			if (shape.name === titleOf(shape.text.content)) {
				shape.name = titleOf(text.content);
			}

			shape.text = laid;
			shape.points = points;
			shape.edges = edges;
			shape.surfaces = surfaces;

			if (slide !== 0) {
				const turn = (shape.transform.rotation * Math.PI) / 180;
				const along = slide * shape.transform.scaleX;
				shape.transform.x += along * Math.cos(turn);
				shape.transform.y += along * Math.sin(turn);
			}

			if (layout.width > 0 && layout.height > 0 && !text.onPath) {
				// Around its new middle, without the words moving on the page.
				moveOrigin(shape, middleOf(layout));
			}

			doc.animation.tracks = doc.animation.tracks.filter(
				(track) =>
					track.shapeId !== shapeId ||
					!(isOutlineProperty(track.property) || (!text.onPath && track.property === PATH_OFFSET)),
			);
		},
		{ coalesce: `text-${shapeId}` },
	);
};

/**
 * Changes a text shape's words or how they're set, and draws its outline again.
 * At once when the font is at hand (so typing stays in step), else as soon as it has been read.
 */
export const changeText = (shapeId: string, changes: Partial<TText>) => {
	const shape = shapeById(editor().doc, shapeId);

	if (!shape?.text) {
		return;
	}

	const text = { ...shape.text, ...changes };
	const turn = (asked.get(shapeId) ?? 0) + 1;
	asked.set(shapeId, turn);
	const font = fontNow(text.fontId);

	if (font) {
		setText(shapeId, text, font);

		return;
	}

	void loadFont(text.fontId).then((loaded) => {
		if (asked.get(shapeId) === turn) {
			setText(shapeId, text, loaded);
		}
	});
};

/**
 * Moves a text along its line.
 * With keyframes it's a keyframe at the playhead, and the display list slides the letters.
 * Without, the text is laid out again where it now starts (and with Auto-key on, both).
 */
export const setPathOffset = (shapeId: string, offset: number) => {
	const { doc, autoKey } = editor();
	const shape = shapeById(doc, shapeId);

	if (!shape?.text?.onPath) {
		return;
	}

	const hasKeys = doc.animation.tracks.some(
		(track) => track.shapeId === shapeId && track.property === PATH_OFFSET && track.keys.length > 0,
	);

	if (!hasKeys) {
		changeText(shapeId, { onPath: { ...shape.text.onPath, offset } });
	}

	if (hasKeys || autoKey) {
		changeAnimated([shapeId], PATH_OFFSET, offset);
	}
};

export const outlineAgain = (shapeId: string, font: Font) => {
	editor().amendDoc((doc) => {
		const shape = doc.shapes.find((candidate) => candidate.id === shapeId);

		if (!shape?.text) {
			return;
		}

		const laid = outlineOf(font, shape.text);
		shape.text = laid.text;
		shape.points = laid.points;
		shape.edges = laid.edges;
		shape.surfaces = laid.surfaces;
	});
};

/**
 * A text set along a line before it kept where each letter stands can't ride it in playback.
 * Such texts are laid out again when their document is opened.
 */
export const bringTextsUpToDate = (doc: TDoc) => {
	for (const shape of doc.shapes) {
		const onPath = shape.text?.onPath;

		if (shape.text && onPath && onPath.letters.length === 0 && shape.points.length > 0) {
			void loadFont(shape.text.fontId).then(
				(font) => outlineAgain(shape.id, font),
				// A font that can't be read leaves the text as it is.
				() => {},
			);
		}
	}
};
