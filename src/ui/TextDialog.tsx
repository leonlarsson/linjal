import { useEffect, useRef, useState } from "react";

import { mainColorOf } from "#/doc/paint";
import type { TText } from "#/doc/schema";
import { DEFAULT_FONT_ID, fontFilesFor, type ITextFont, loadFont } from "#/editor/fonts";
import { shapeById, useEditor } from "#/editor/store";
import { changeText, placeText } from "#/editor/text";
import { type ITextLayout, layoutText } from "#/editor/textLayout";
import { textLineId, textTargetId } from "#/editor/tools/text";

import { FontField } from "./FontField";
import { ColorField, Dialog, Hint, NumberField, SegmentedField, TextAreaField } from "./kit";

import styles from "./TextDialog.module.css";

const PREVIEW_WIDTH = 300;
const PREVIEW_HEIGHT = 150;

/** The text as it will look, fitted into the box. */
const Preview = ({ layout, color }: { layout: ITextLayout | null; color: string }) => {
	const canvas = useRef<HTMLCanvasElement>(null);
	useEffect(() => {
		const ctx = canvas.current?.getContext("2d");
		if (!ctx) {
			return;
		}
		const ratio = window.devicePixelRatio || 1;
		ctx.canvas.width = PREVIEW_WIDTH * ratio;
		ctx.canvas.height = PREVIEW_HEIGHT * ratio;
		if (!layout || layout.width <= 0 || layout.height <= 0) {
			return;
		}
		const fit = Math.min(
			(PREVIEW_WIDTH - 24) / layout.width,
			(PREVIEW_HEIGHT - 24) / layout.height,
			1,
		);
		ctx.setTransform(
			fit * ratio,
			0,
			0,
			fit * ratio,
			(PREVIEW_WIDTH / 2 - (layout.x + layout.width / 2) * fit) * ratio,
			(PREVIEW_HEIGHT / 2 - (layout.y + layout.height / 2) * fit) * ratio,
		);
		ctx.fillStyle = color;
		for (const letter of layout.letters) {
			ctx.fill(new Path2D(letter.d));
		}
	}, [layout, color]);
	return <canvas ref={canvas} className={styles.preview} aria-label="Text preview" />;
};

const ALIGNMENTS: { value: TText["align"]; label: string }[] = [
	{ value: "left", label: "Left" },
	{ value: "center", label: "Center" },
	{ value: "right", label: "Right" },
];

/**
 * What to write, in which font, how large: for new text, or for a text shape whose words are
 * being changed (`editText`). Either way it stays text, to change again later.
 */
const TextForm = ({ onClose }: { onClose: () => void }) => {
	const brush = useEditor((s) => s.brush);
	const palette = useEditor((s) => s.doc.palette);
	const artboardHeight = useEditor((s) => s.doc.height);
	// The text being changed, as it was when the dialog opened.
	const [target] = useState(() => {
		const shape = shapeById(useEditor.getState().doc, textTargetId());
		return shape?.text ? { id: shape.id, text: shape.text } : null;
	});
	const was = target?.text;
	// The line the Text tool was clicked on: new text is set along it.
	const [line] = useState(() => {
		const shape = target ? undefined : shapeById(useEditor.getState().doc, textLineId());
		return shape ? { id: shape.id, name: shape.name } : null;
	});

	const [content, setContent] = useState(was?.content ?? "Hello");
	const [fontId, setFontId] = useState(was?.fontId ?? DEFAULT_FONT_ID);
	// Until a size is chosen, a sixth of the artboard's height: readable on any artboard.
	// Along a line the letters start smaller, so a few words fit an ordinary line.
	const [size, setSize] = useState(
		was?.size ?? Math.max(Math.round(artboardHeight / (line ? 18 : 6)), 8),
	);
	const [letterSpacing, setLetterSpacing] = useState(Math.round((was?.letterSpacing ?? 0) * 100));
	const [lineHeight, setLineHeight] = useState(was?.lineHeight ?? 1.15);
	const [align, setAlign] = useState<TText["align"]>(was?.align ?? "center");
	const [ownColor, setOwnColor] = useState<string | null>(null);
	const [loaded, setLoaded] = useState<{
		id: string;
		files: string;
		font: ITextFont;
	} | null>(null);

	const color = ownColor ?? mainColorOf(brush.fill ?? brush.stroke.paint);

	// Typing a letter from another alphabet asks for the file that has it; until it's here, the
	// others go on showing.
	const files = fontFilesFor(fontId, content).join(" ");
	useEffect(() => {
		let isCurrent = true;
		loadFont(fontId, content).then(
			(font) => {
				if (isCurrent) {
					setLoaded({ id: fontId, files, font });
				}
			},
			() => undefined,
		);
		return () => {
			isCurrent = false;
		};
	}, [files]);

	const font = loaded?.id === fontId ? loaded.font : null;
	const text: TText = {
		content,
		fontId,
		size,
		letterSpacing: letterSpacing / 100,
		lineHeight,
		align,
		boxWidth: was?.boxWidth ?? null,
		onPath: was?.onPath ?? null,
	};
	const layout = font
		? layoutText(font, {
				text: content,
				size,
				letterSpacing: letterSpacing / 100,
				lineHeight,
				align,
				boxWidth: text.boxWidth,
				onPath: text.onPath,
			})
		: null;
	const missing = layout && loaded?.files === files ? [...new Set(layout.missing)] : [];

	return (
		<Dialog
			open
			onOpenChange={(open) => {
				if (!open) {
					onClose();
				}
			}}
			title={target ? "Edit text" : line ? "Text on a path" : "Text"}
			closeLabel="Cancel"
			wide
			confirm={{
				label: target ? "Update text" : "Place text",
				disabled: !layout || layout.letters.length === 0,
				onConfirm: () => {
					if (target) {
						changeText(target.id, text);
						useEditor.getState().endCoalescing();
					} else {
						void placeText({ ...text, color }, line?.id ?? null);
					}
				},
			}}
		>
			<div className={styles.layout}>
				<div className={styles.fields}>
					<TextAreaField
						label="Text"
						value={content}
						onChange={setContent}
						placeholder="Type here. Enter starts a new line."
						startsFocused
					/>

					<FontField value={fontId} onChange={setFontId} />

					<NumberField
						label="Size"
						value={size}
						min={4}
						max={2000}
						step={1}
						suffix="px"
						onChange={setSize}
					/>

					<NumberField
						label="Letter spacing"
						value={letterSpacing}
						min={-20}
						max={200}
						step={1}
						suffix="%"
						onChange={setLetterSpacing}
					/>

					<NumberField
						label="Line height"
						value={lineHeight}
						min={0.5}
						max={4}
						step={0.05}
						suffix="×"
						onChange={setLineHeight}
					/>

					<SegmentedField label="Align" value={align} options={ALIGNMENTS} onChange={setAlign} />

					{!target && (
						<ColorField label="Color" value={color} swatches={palette} onChange={setOwnColor} />
					)}
				</div>

				<div className={styles.side}>
					<Preview layout={layout} color={color} />

					{line && (
						<Hint>{`Set along “${line.name}”. Moving or reshaping that line moves the text.`}</Hint>
					)}

					{!font && <Hint>Loading font…</Hint>}

					{missing.length > 0 && (
						<Hint>
							This font has no glyph for {missing.join(" ")}. {missing.length === 1 ? "It" : "They"}{" "}
							will be left out.
						</Hint>
					)}

					{layout && (
						<Hint>
							{`${layout.letters.length} letter${layout.letters.length === 1 ? "" : "s"}, ${Math.round(layout.width)} × ${Math.round(layout.height)} px.`}
						</Hint>
					)}
				</div>
			</div>
		</Dialog>
	);
};

/** The Text tool's dialog. */
export const TextDialog = () => {
	const isOpen = useEditor((s) => s.dialog === "text");
	const setDialog = useEditor((s) => s.setDialog);
	// Mounted only while open, so it starts from the text it was opened for.
	return isOpen ? <TextForm onClose={() => setDialog(null)} /> : null;
};
