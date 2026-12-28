import { useEffect } from "react";

import type { TShape, TText } from "#/doc/schema/shape";
import { setOverlay } from "#/editor/canvas/toolOverlay";
import { changeText, PATH_OFFSET, setPathOffset } from "#/editor/commands/text/changingText";
import { loadFont } from "#/editor/commands/text/fonts";
import { convertTextToShapes } from "#/editor/commands/text/lettersAsShapes";
import { putTextOnPath, releaseTextFromPath } from "#/editor/commands/text/textOnLine";
import { NO_SELECTION, useEditor } from "#/editor/store/store";
import { pickLineForText } from "#/editor/tools/text";
import {
	Button,
	Field,
	NumberField,
	Section,
	SegmentedField,
	SliderField,
	SwitchField,
	TextAreaField,
	Tooltip,
} from "#/ui/kit";

import { Actions } from "../Actions";
import { FontField } from "../FontField";
import { KeyButton } from "../KeyButton";

import styles from "../Inspector.module.css";

export const TEXT_ALIGNMENTS: { value: TText["align"]; label: string }[] = [
	{ value: "left", label: "Left" },
	{ value: "center", label: "Center" },
	{ value: "right", label: "Right" },
];

/** A button that names a shape and selects it, outlining it on the canvas while pointed at. */
export const ShapeLink = ({ shape }: { shape: TShape }) => (
	<span
		className={styles.shapeLink}
		data-shape-link=""
		onPointerEnter={() => setOverlay({ pointedIds: [shape.id] })}
		onPointerLeave={() => setOverlay({ pointedIds: [] })}
	>
		<Button
			size="sm"
			block
			onClick={() => {
				setOverlay({ pointedIds: [] });
				useEditor.getState().select({ ...NO_SELECTION, shapeIds: [shape.id] });
			}}
		>
			{shape.name}
		</Button>
	</span>
);

/** What a text and a line selected together can become. */
export const TextAndLineSection = () => (
	<Section title="Text on a path" id="text-and-line">
		<Actions>
			<Tooltip label="Sets the text along the line. It follows the line from then on.">
				<Button size="sm" onClick={putTextOnPath}>
					Put text on path
				</Button>
			</Tooltip>
		</Actions>
	</Section>
);

/** The texts a line carries, each a click away. */
export const CarriedTextSection = ({ texts }: { texts: TShape[] }) => (
	<Section title="Text on this path" id="carried-text">
		{texts.map((text) => (
			<Field
				key={text.id}
				label="Text"
				hint="Follows this line. Moving or reshaping the line moves it."
			>
				<ShapeLink shape={text} />
			</Field>
		))}
	</Section>
);

/** `shape` is the text as the document holds it, `shown` as its keyframes have it at the playhead. */
export const TextSection = ({ shape, shown }: { shape: TShape; shown: TShape }) => {
	const text = shape.text;
	const lineId = text?.onPath?.lineId ?? null;
	const line = useEditor((s) =>
		lineId ? s.doc.shapes.find((one) => one.id === lineId) : undefined,
	);
	const fontId = text?.fontId;
	// At hand before the first key is pressed, so typing changes the document in step.
	useEffect(() => {
		if (fontId) {
			void loadFont(fontId).catch(() => undefined);
		}
	}, [fontId]);

	if (!text) {
		return null;
	}

	const change = (changes: Partial<TText>) => changeText(shape.id, changes);

	return (
		<Section title="Text" id="shape-text">
			<TextAreaField
				label="Text"
				value={text.content}
				rowCount={2}
				onChange={(content) => change({ content })}
			/>

			<FontField value={text.fontId} onChange={(next) => change({ fontId: next })} />

			<NumberField
				label="Size"
				value={text.size}
				min={4}
				max={2000}
				step={1}
				suffix="px"
				onChange={(size) => change({ size })}
			/>

			<NumberField
				label="Letter spacing"
				value={Math.round(text.letterSpacing * 100)}
				min={-20}
				max={200}
				step={1}
				suffix="%"
				onChange={(value) => change({ letterSpacing: value / 100 })}
			/>

			<NumberField
				label="Line height"
				value={text.lineHeight}
				min={0.5}
				max={4}
				step={0.05}
				suffix="×"
				onChange={(lineHeight) => change({ lineHeight })}
			/>

			<SegmentedField
				label="Align"
				value={text.align}
				options={TEXT_ALIGNMENTS}
				onChange={(align) => change({ align })}
			/>

			{text.onPath && (
				<Field
					label="Path"
					hint="The line this text is set along. Moving or reshaping it moves the text."
				>
					{line ? <ShapeLink shape={line} /> : <span className={styles.gone}>Line deleted</span>}
				</Field>
			)}

			{text.onPath ? (
				<SliderField
					label="Path offset"
					hint="Moves the text along its line. Keyframe it to send the text along the line."
					value={Math.round((shown.text?.onPath?.offset ?? text.onPath.offset) * 100)}
					min={-100}
					max={100}
					step={1}
					suffix="%"
					action={<KeyButton shapeIds={[shape.id]} property={PATH_OFFSET} name="path offset" />}
					onChange={(value) => setPathOffset(shape.id, value / 100)}
				/>
			) : (
				<>
					<SwitchField
						label="Wrap lines"
						hint="Breaks lines between words at the box width."
						checked={text.boxWidth !== null}
						onChange={(wraps) => change({ boxWidth: wraps ? Math.round(text.size * 6) : null })}
					/>

					<NumberField
						label="Box width"
						disabled={text.boxWidth === null}
						value={text.boxWidth ?? Math.round(text.size * 6)}
						min={1}
						max={20000}
						step={1}
						suffix="px"
						onChange={(boxWidth) => change({ boxWidth })}
					/>
				</>
			)}

			<Actions>
				{text.onPath ? (
					<Button size="sm" onClick={releaseTextFromPath}>
						Release from path
					</Button>
				) : (
					<Tooltip label="Then click a line: the text is set along it and follows it.">
						<Button size="sm" onClick={() => pickLineForText(shape.id)}>
							Put on path
						</Button>
					</Tooltip>
				)}

				<Tooltip label="Makes each letter a plain shape with points to edit. The words can't be retyped after.">
					<Button size="sm" onClick={() => void convertTextToShapes()}>
						Convert to shapes
					</Button>
				</Tooltip>
			</Actions>
		</Section>
	);
};
