import antonUrl from "@fontsource/anton/files/anton-latin-400-normal.woff?url";
import serifUrl from "@fontsource/dm-serif-display/files/dm-serif-display-latin-400-normal.woff?url";
import interUrl from "@fontsource/inter/files/inter-latin-700-normal.woff?url";
import monoUrl from "@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff?url";
import groteskUrl from "@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff?url";
import type { Font } from "opentype.js";

import { isOutlineProperty } from "#/doc/animation/animatable";
import { lineOfShape } from "#/doc/display/followers";
import { sceneOf } from "#/doc/display/scene";
import { newId } from "#/doc/ids";
import { makeGroup, newShape } from "#/doc/makers";
import { moveOrigin } from "#/doc/operations";
import { withWordsInStep } from "#/doc/readyMotions/keepUp";
import { type TDoc } from "#/doc/schema";
import { type TPaint } from "#/doc/schema/paint";
import { FONT_IDS, type TFontId, type TShape, type TText } from "#/doc/schema/shape";
import { filledShapeFromPathData } from "#/doc/svg/svgPath";
import { measurePath, sizedCurves, startOnPath } from "#/doc/text/textOnPath";
import { keepOnHotReload } from "#/lib/hot";
import { isEmptyBounds, type TVec } from "#/lib/math";

import { changeAnimated } from "../animating/change";
import { notify } from "../asking/toasts";
import { boundsOfShape } from "../canvas/hitTest";
import {
	editor,
	NO_SELECTION,
	selectedShapes,
	setDocFollower,
	setDocOpened,
	shapeById,
} from "../store/store";
import { textSpot } from "../tools/text";

/**
 * Text: a shape that remembers its words (`shape.text`), so they can be retyped, set in
 * another font or resized for as long as it stays text. Its points and edges are the letters'
 * outlines, drawn again here whenever the words or their setting change; everything else
 * about it (fill, stroke, glow, transform, effects, keyframes) is a shape's. Converting it to
 * shapes gives the letters as shapes of their own, with points to edit.
 */

export interface IFontChoice {
	id: TFontId;
	label: string;
}

/** The fonts that come with the app, each a file fetched when text is first set in it. */
const BUILT_IN: Record<TFontId, { label: string; url: string }> = {
	inter: { label: "Inter Bold", url: interUrl },
	grotesk: { label: "Space Grotesk Bold", url: groteskUrl },
	serif: { label: "DM Serif Display", url: serifUrl },
	anton: { label: "Anton", url: antonUrl },
	mono: { label: "JetBrains Mono Bold", url: monoUrl },
};

const fonts = keepOnHotReload("fonts", () => ({
	loading: new Map<TFontId, Promise<Font>>(),
	/** The fonts read so far, to set text without waiting. */
	ready: new Map<TFontId, Font>(),
}));

export const fontChoices = (): IFontChoice[] =>
	FONT_IDS.map((id) => ({ id, label: BUILT_IN[id].label }));

export const DEFAULT_FONT_ID: TFontId = FONT_IDS[0];

/** A font already read, or null while it's still on its way (`loadFont` fetches it). */
export const fontNow = (id: TFontId): Font | null => fonts.ready.get(id) ?? null;

/** Reads a font: its file is fetched once, and the font reader with the first one. */
export const loadFont = (id: TFontId): Promise<Font> => {
	const known = fonts.loading.get(id);

	if (known) {
		return known;
	}

	const loading = fetch(BUILT_IN[id].url)
		.then((response) => response.arrayBuffer())
		.then(async (data) => (await import("opentype.js")).parse(data))
		.then((font) => {
			fonts.ready.set(id, font);

			return font;
		});
	fonts.loading.set(id, loading);
	// A failed load is tried again the next time it's asked for.
	loading.catch(() => fonts.loading.delete(id));

	return loading;
};

export interface ITextOptions {
	text: string;
	/** The height of the font's em box, in document units. */
	size: number;
	/** Added between letters, as a share of the size. */
	letterSpacing: number;
	/** From one line's baseline to the next, as a multiple of the size. */
	lineHeight: number;
	/** Which side of x = 0 the lines are set from; centred on it when left out. */
	align?: TText["align"];
	/** Lines longer than this are broken between words. */
	boxWidth?: number | null;
	/** A line the letters follow, on one row. */
	onPath?: TText["onPath"];
}

export interface ILetter {
	character: string;
	/** Its outline as path data, where it sits in the text. */
	d: string;
}

export interface ITextLayout {
	letters: ILetter[];
	/** On a line: the run's width and where each letter drawn stands in it (`onPath.letters`). */
	run?: { width: number; letters: [number, number][] };
	/** The box around all of it. */
	x: number;
	y: number;
	width: number;
	height: number;
	/** Characters the font has no letter for. */
	missing: string[];
}

/** How wide a run of text is set. */
const widthOf = (font: Font, text: string, options: ITextOptions) => {
	const scale = options.size / font.unitsPerEm;
	const glyphs = font.stringToGlyphs(text);
	let width = 0;
	glyphs.forEach((glyph, i) => {
		const next = glyphs[i + 1];
		width += ((glyph.advanceWidth ?? 0) + (next ? font.getKerningValue(glyph, next) : 0)) * scale;

		if (next) {
			width += options.letterSpacing * options.size;
		}
	});

	return width;
};

/** A typed line as the lines that fit the box: broken between words, never inside one. */
const wrapLine = (font: Font, line: string, options: ITextOptions, width: number) => {
	const lines: string[] = [];
	let current = "";

	for (const word of line.split(" ")) {
		const longer = current === "" ? word : `${current} ${word}`;

		if (current !== "" && widthOf(font, longer, options) > width) {
			lines.push(current);
			current = word;
		} else {
			current = longer;
		}
	}

	lines.push(current);

	return lines;
};

const tidy = (value: number) => Math.round(value * 1000) / 1000;

/** The letters of one row, each turned to follow the line under it. */
const layoutOnPath = (font: Font, options: ITextOptions): ITextLayout => {
	const onPath = options.onPath as NonNullable<TText["onPath"]>;
	const scale = options.size / font.unitsPerEm;
	const path = measurePath(onPath);
	const line = options.text.replace(/\s*\n\s*/g, " ");
	const glyphs = font.stringToGlyphs(line);
	const characters = [...line];
	const width = widthOf(font, line, options);
	const align = options.align ?? "center";
	const start = startOnPath(path.total, width, align, onPath.offset);
	const letters: ILetter[] = [];
	const stands: [number, number][] = [];
	const missing: string[] = [];
	let x = 0;
	glyphs.forEach((glyph, i) => {
		const advance = (glyph.advanceWidth ?? 0) * scale;
		const next = glyphs[i + 1];
		const character = characters[i] ?? "";
		const middle = x + advance / 2;
		const { spot, angle } = path.at(start + middle);
		x += advance + (next ? font.getKerningValue(glyph, next) * scale : 0);

		if (next) {
			x += options.letterSpacing * options.size;
		}

		if (glyph.index === 0 && character.trim() !== "") {
			missing.push(character);

			return;
		}

		const cos = Math.cos(angle);
		const sin = Math.sin(angle);
		const place = (px: number, py: number) =>
			`${tidy(spot[0] + px * cos - py * sin)} ${tidy(spot[1] + px * sin + py * cos)}`;
		// Drawn around the middle of its own width, then turned and put on the line.
		const d = glyph
			.getPath(-advance / 2, 0, options.size)
			.commands.map((command) => {
				switch (command.type) {
					case "M":
					case "L":
						return `${command.type}${place(command.x, command.y)}`;
					case "C":
						return `C${place(command.x1, command.y1)} ${place(command.x2, command.y2)} ${place(command.x, command.y)}`;
					case "Q":
						return `Q${place(command.x1, command.y1)} ${place(command.x, command.y)}`;
					default:
						return "Z";
				}
			})
			.join("");

		if (d !== "") {
			letters.push({ character, d });
			stands.push([tidy(middle), tidy(advance)]);
		}
	});
	const xs = path.spots.map((spot) => spot[0]);
	const ys = path.spots.map((spot) => spot[1]);
	const left = Math.min(...xs) - options.size;
	const top = Math.min(...ys) - options.size;

	return {
		letters,
		run: { width, letters: stands },
		x: left,
		y: top,
		width: Math.max(...xs) + options.size - left,
		height: Math.max(...ys) + options.size - top,
		missing,
	};
};

/** Where every letter of the text goes: each line set from x = 0 by its alignment, the first baseline at y = 0. */
export const layoutText = (font: Font, options: ITextOptions): ITextLayout => {
	if (options.onPath) {
		return layoutOnPath(font, options);
	}

	const scale = options.size / font.unitsPerEm;
	const letters: ILetter[] = [];
	const missing: string[] = [];
	let minX = Number.POSITIVE_INFINITY;
	let maxX = Number.NEGATIVE_INFINITY;
	const align = options.align ?? "center";
	const { boxWidth } = options;
	const lines = options.text
		.split("\n")
		.flatMap((line) => (boxWidth ? wrapLine(font, line, options, boxWidth) : [line]));
	lines.forEach((line, lineIndex) => {
		const glyphs = font.stringToGlyphs(line);
		const characters = [...line];
		// Where each letter starts, before the line is centred.
		const starts: number[] = [];
		let x = 0;
		glyphs.forEach((glyph, i) => {
			starts.push(x);
			const next = glyphs[i + 1];
			const kerning = next ? font.getKerningValue(glyph, next) : 0;
			x += ((glyph.advanceWidth ?? 0) + kerning) * scale;

			if (next) {
				x += options.letterSpacing * options.size;
			}
		});
		const baseline = lineIndex * options.size * options.lineHeight;
		const left = align === "left" ? 0 : align === "right" ? -x : -x / 2;
		glyphs.forEach((glyph, i) => {
			const character = characters[i] ?? "";

			if (glyph.index === 0 && character.trim() !== "") {
				missing.push(character);

				return;
			}

			const d = glyph.getPath(starts[i] + left, baseline, options.size).toPathData(3);

			if (d !== "") {
				letters.push({ character, d });
			}
		});
		minX = Math.min(minX, left);
		maxX = Math.max(maxX, left + x);
	});
	const top = -font.ascender * scale;
	const bottom = (lines.length - 1) * options.size * options.lineHeight - font.descender * scale;

	return { letters, x: minX, y: top, width: maxX - minX, height: bottom - top, missing };
};

const titleOf = (content: string) => content.replace(/\s+/g, " ").trim().slice(0, 32) || "Text";

const optionsOf = (text: TText): ITextOptions => ({
	text: text.content,
	size: text.size,
	letterSpacing: text.letterSpacing,
	lineHeight: text.lineHeight,
	align: text.align,
	boxWidth: text.boxWidth,
	onPath: text.onPath,
});

/** Any paint will do to find which surfaces of an outline are holes. */
const INK: TPaint = { kind: "solid", color: "#000000" };

/** The points, edges and holes that the words draw, in the shape's own space. */
const outlineOf = (font: Font, text: TText) => {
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

const middleOf = (layout: ITextLayout): TVec => [
	layout.x + layout.width / 2,
	layout.y + layout.height / 2,
];

interface IPlaceTextOptions extends TText {
	color: string;
}

/**
 * Puts text in the document as a shape of its own, and selects it. Given a line, the text is
 * set along it, in the same undo step.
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
		// The middle of the text's box goes where it was asked for.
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
	// A change of alignment alone leaves the words where they are: only the side they grow
	// from changes. So the shape is moved back by as far as its outline moved over.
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

			// Keyframes of points are of an outline that's gone, and off its line there's nothing
			// left for those of the text's place along it to move.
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
 * Changes a text shape's words or how they're set, and draws its outline again. At once when
 * the font is at hand (so typing stays in step), else as soon as it has been read.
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
 * Moves a text along its line. With keyframes it's a keyframe at the playhead, and the display
 * list slides the letters; without, the text is laid out again where it now starts (and with
 * Auto-key on, both).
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

/** The text and the line of a selection that is one of each, for putting the one on the other. */
export const textAndLineOf = (shapes: TShape[]) => {
	const [text, ...moreText] = shapes.filter((shape) => shape.text);
	const [line, ...moreLines] = shapes.filter(canCarryText);

	return text && line && moreText.length === 0 && moreLines.length === 0 && shapes.length === 2
		? { text, line }
		: null;
};

/**
 * Draws a text's letters again as the document has it now, as part of the step the document
 * is at (no undo step of its own): for a text whose font wasn't read when it had to be laid.
 */
const outlineAgain = (shapeId: string, font: Font) => {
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
 * A text set along a line before it kept where each letter stands on it can't ride the line
 * as it moves in playback: such texts are laid out again when their document is opened.
 */
const bringTextsUpToDate = (doc: TDoc) => {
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

/**
 * Keeps every text that follows a line on that line: after a change to the line (its points,
 * its place, its turn or size) or to the text's own place, the text is laid along the line as
 * it is now. A text whose line is gone keeps the line as it last was.
 */
const textsOnTheirLines = (before: TDoc, next: TDoc): TDoc => {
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
			// The text itself was moved, turned or resized: its line goes with it. The text has
			// no size of its own on a line, so resizing it resizes the line.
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

// A text is laid along its line first: its letters in a ready-made motion are cut from that.
setDocFollower((before, next) => withWordsInStep(before, textsOnTheirLines(before, next)));
setDocOpened(bringTextsUpToDate);

/** Whether a shape can carry a text along it: anything drawn with lines, but not a text or an image. */
export const canCarryText = (shape: TShape) => !shape.text && shape.edges.length > 0;

/** The texts set along a line, for showing the line what it carries. */
export const textsOnLine = (doc: TDoc, lineId: string) =>
	doc.shapes.filter((shape) => shape.text?.onPath?.lineId === lineId);

/**
 * Sets a text along a line. The line stays a shape of its own, to change, hide or delete: the
 * text follows it for as long as it's there. Returns whether it did.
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

/** The middle of the box around a shape as it's drawn now, on the page. */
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
		// Its rows are laid out around the line's own start: put them back where the words were.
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

/** The letters of a text shape as shapes of their own, looking as the text did. */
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
 * Their points can then be edited; the words can't be retyped any more.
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

			// A group of the letters, inside whatever group the text was in.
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
