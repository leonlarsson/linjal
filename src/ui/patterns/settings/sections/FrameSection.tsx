import { useState } from "react";

import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { isRepeating } from "#/doc/patterns/shared/repeats";
import { PaintField } from "#/ui/inspector/PaintField";
import {
	Button,
	ColorField,
	OwnedFields,
	SegmentedField,
	SliderField,
	SwitchField,
} from "#/ui/kit";

import { LINE_STYLES } from "../lineChoices";
import { PickList, PickRow } from "../PickList";
import { Group } from "../SettingsGroup";
import { useSettingsPanel } from "../settingsPanel";
import { frameInWords } from "../sharedWords";

import styles from "../PatternSettings.module.css";

type TBorder = TPatternSettings["borders"][number];

const MOST_BORDERS = 6;

/** What a border's line looks like, small. */
const BorderSample = ({ border }: { border: TBorder }) => (
	<span className={styles.borderChip}>
		<span
			className={styles.borderSample}
			style={{
				borderTop: `${Math.min(Math.max(border.width, 1), 6)}px ${border.style} ${border.color}`,
			}}
		/>
	</span>
);

interface IBorderFieldsProps {
	border: TBorder;
	onChange: (patch: Partial<TBorder>) => void;
}

/** The settings of the border picked in the list. */
const BorderFields = ({ border, onChange }: IBorderFieldsProps) => {
	const { settings, swatches } = useSettingsPanel();

	return (
		<>
			<ColorField
				label="Color"
				value={border.color}
				swatches={swatches}
				onChange={(color) => onChange({ color })}
			/>

			<SliderField
				label="Width"
				value={border.width}
				min={0.5}
				max={40}
				step={0.5}
				suffix="px"
				onChange={(width) => onChange({ width })}
			/>

			<SegmentedField
				label="Style"
				value={border.style}
				options={LINE_STYLES}
				onChange={(style) => onChange({ style })}
			/>

			<SliderField
				label="Offset"
				hint="How far out into the margin the border lies: 0 is along the pattern's edge."
				value={Math.min(border.offset, settings.margin)}
				min={0}
				max={Math.max(settings.margin, 1)}
				step={1}
				suffix="px"
				disabled={settings.margin === 0}
				onChange={(offset) => onChange({ offset })}
			/>
		</>
	);
};

/** The lines round the pattern, listed from its edge outward, and the settings of the one picked. */
const Borders = ({ frameOff }: { frameOff: string | null }) => {
	const { settings, change } = useSettingsPanel();
	const changeBorder = (index: number, patch: Partial<TPatternSettings["borders"][number]>) =>
		change({
			borders: settings.borders.map((one, other) => (other === index ? { ...one, ...patch } : one)),
		});
	// The border whose settings show under the list: the one picked there, or the last added.
	const [pickedBorder, setPickedBorder] = useState(0);
	const picked = settings.borders[Math.min(pickedBorder, settings.borders.length - 1)];
	// The list runs from the pattern's edge outward, as they lie, whatever order they were added in.
	const bordersByOffset = settings.borders
		.map((border, index) => ({ border, index }))
		.sort((one, other) => one.border.offset - other.border.offset);
	// A new border is like the last one, a little further out: stacked, they make a frame.
	const addBorder = () => {
		const last = settings.borders.at(-1);
		const next = last
			? { ...last, offset: Math.min(last.offset + Math.max(last.width * 3, 8), settings.margin) }
			: { color: "#ffffff", width: 2, style: "solid" as const, offset: 0 };
		change({ borders: [...settings.borders, next] });
		setPickedBorder(settings.borders.length);
	};

	return (
		<PickList
			label="Borders"
			keywords={settings.borders.length === 0 ? "color width style offset" : ""}
			hint={
				frameOff ??
				"Lines round the pattern, from its edge out into the margin: one, or several for a frame."
			}
			add={
				<Button
					size="sm"
					icon="plus"
					disabled={!!frameOff || settings.borders.length >= MOST_BORDERS}
					disabledReason={frameOff ?? `${MOST_BORDERS} borders at most`}
					onClick={addBorder}
				>
					Add border
				</Button>
			}
		>
			{(frameOff ? [] : bordersByOffset).map(({ border, index }, place) => (
				<OwnedFields
					key={index}
					name={`Border ${place + 1}`}
					namePrefix="Border"
					owner={
						<PickRow
							name={`Border ${place + 1}`}
							sample={<BorderSample border={border} />}
							text={`${border.width} px ${border.style} · ${Math.min(border.offset, settings.margin)} px out`}
							isPicked={border === picked}
							onPick={() => setPickedBorder(index)}
							onRemove={() => {
								change({
									borders: settings.borders.filter((_, other) => other !== index),
								});
								setPickedBorder((now) => Math.max(now > index ? now - 1 : now, 0));
							}}
						/>
					}
				>
					{border === picked && (
						<BorderFields border={picked} onChange={(patch) => changeBorder(pickedBorder, patch)} />
					)}
				</OwnedFields>
			))}
		</PickList>
	);
};

/** What's round the pattern: its margin and its borders. */
export const FrameSection = () => {
	const { settings, swatches, keyOf, change } = useSettingsPanel();
	// A frame is kept while the pattern repeats, but not drawn: it would lie between the copies.
	const frameOff = isRepeating(settings)
		? "A tile that repeats has no margin or borders: they'd show between its copies."
		: null;

	return (
		<Group title="Frame" isFolding summary={frameInWords(settings)} keywords="border margin edge">
			<SliderField
				label="Margin"
				action={keyOf("margin", "margin")}
				hint={frameOff ?? "How far inside what it fills the pattern stops."}
				disabled={!!frameOff}
				value={settings.margin}
				min={0}
				max={200}
				step={1}
				suffix="px"
				onChange={(margin) => change({ margin })}
			/>

			{/* What cuts it off at the margin and fills it is only there once there's one. */}
			{settings.margin > 0 && !frameOff && (
				<SwitchField
					label="Clip to margin"
					hint="Cuts the pattern off where the margin starts, so nothing of it reaches into the margin."
					checked={settings.clipsToMargin}
					onChange={(clipsToMargin) => change({ clipsToMargin })}
				/>
			)}

			{settings.margin > 0 && !frameOff && (
				<PaintField
					label="Margin fill"
					value={settings.marginPaint}
					isOneSurface
					fallbackColor={settings.colors[0]}
					swatches={swatches}
					onChange={(marginPaint) => change({ marginPaint })}
				/>
			)}

			<Borders frameOff={frameOff} />
		</Group>
	);
};
