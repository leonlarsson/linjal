import { useState } from "react";

import {
	FIRST_FRAME,
	type TOverprint,
	type TOverprintFrame,
	WIDEST_FRAME,
} from "#/doc/print/overprint";
import {
	framedPrint,
	OFFERED_PRINTS,
	PAPERS,
	printAround,
	SHEETS,
	turnedSheet,
} from "#/editor/overprint/overprints";

import {
	Button,
	ColorField,
	IconButton,
	OwnedFields,
	PictureTile,
	Popover,
	SegmentedField,
	SliderField,
	SwitchField,
} from "../kit";

import { CLIP_HINT } from "./InkSettings";
import { ownPatternFor } from "./ownPattern";
import { PrintPicture } from "./PrintPicture";

import styles from "./Settings.module.css";

/** Black, white, oak and walnut, and one in brass. */
const FRAME_COLORS = [FIRST_FRAME.color, "#ffffff", "#c9a26b", "#5b3a26", "#b08d3c"];

interface IPrintSettingsProps {
	print: TOverprint;
	/** The print the page was opened on by a link, first among those to start from. */
	linked: TOverprint | null;
	onChange: (print: TOverprint) => void;
	/** Its button's icon alone, where there's no room for the word. */
	isCompact: boolean;
}

/** What isn't needed at first, behind one button: prints to start from, and the sheet itself. */
export const PrintSettings = ({ print, linked, onChange, isCompact }: IPrintSettingsProps) => (
	<Popover
		label="Prints and sheet"
		side="top"
		align="end"
		trigger={
			isCompact ? <IconButton icon="more" label="Prints and sheet" /> : <Button>More</Button>
		}
	>
		<div className={styles.fields}>
			<OfferedPrints print={print} linked={linked} onChange={onChange} />

			<SheetFields print={print} onChange={onChange} />
		</div>
	</Popover>
);

type TPrintFieldsProps = Pick<IPrintSettingsProps, "print" | "onChange">;

const OfferedPrints = ({
	print,
	linked,
	onChange,
}: TPrintFieldsProps & Pick<IPrintSettingsProps, "linked">) => {
	const [offered] = useState(() => {
		const own = ownPatternFor(print);
		const first = [
			...(linked ? [{ id: "linked", name: "Your link", print: linked }] : []),
			...(own ? [{ id: "own", name: "Yours", print: printAround(own, own.seed) }] : []),
		];

		return [...first, ...OFFERED_PRINTS].slice(0, OFFERED_PRINTS.length);
	});

	return (
		<fieldset className={styles.prints}>
			<legend>Prints to start from</legend>

			{offered.map((one) => (
				<PictureTile
					key={one.id}
					name={one.name}
					isPicked={print === one.print}
					onPick={() => onChange(one.print)}
				>
					<PrintPicture print={one.print} />
				</PictureTile>
			))}
		</fieldset>
	);
};

const SheetFields = ({ print, onChange }: TPrintFieldsProps) => {
	const sheet = SHEETS.find(
		({ width, height }) => Math.sign(width - height) === Math.sign(print.width - print.height),
	);
	const isCutAtMargin =
		print.inks.length === 0 || print.inks.some((ink) => ink.clipsToMargin ?? print.clipsToMargin);

	return (
		<>
			<SegmentedField
				label="Sheet"
				value={sheet?.value ?? "portrait"}
				options={SHEETS.map(({ value, label }) => ({ value, label }))}
				onChange={(value) => onChange(turnedSheet(print, value))}
			/>

			<ColorField
				label="Paper"
				hint="Inks darken pale paper where they cross. On dark paper they light it up."
				value={print.paper.color}
				swatches={PAPERS.map(({ color }) => color)}
				onChange={(color) => onChange({ ...print, paper: { ...print.paper, color } })}
			/>

			<SliderField
				label="Margin"
				hint={
					isCutAtMargin
						? "The bare edge round the print."
						: "Clip to margin is off, so no ink stops at it."
				}
				disabled={!isCutAtMargin}
				value={Math.round(print.margin * 1000) / 10}
				min={0}
				max={25}
				step={0.5}
				suffix="%"
				onChange={(margin) => onChange({ ...print, margin: margin / 100 })}
			/>

			{(print.margin > 0 || !isCutAtMargin) && (
				<SwitchField
					label="Clip to margin"
					hint={CLIP_HINT}
					checked={print.clipsToMargin}
					onChange={(clipsToMargin) => onChange({ ...print, clipsToMargin })}
				/>
			)}

			<SliderField
				label="Ink texture"
				hint="How unevenly the ink lies, with pinholes where the paper shows."
				value={Math.round(print.texture * 100)}
				min={0}
				max={100}
				step={1}
				suffix="%"
				onChange={(texture) => onChange({ ...print, texture: texture / 100 })}
			/>

			<FrameFields print={print} onChange={onChange} />
		</>
	);
};

/** Whether it's saved in a frame, and what that one looks like. */
const FrameFields = ({ print, onChange }: TPrintFieldsProps) => {
	const [frame] = print.frames;
	const change = (next: Partial<TOverprintFrame>) =>
		onChange({
			...print,
			frames: print.frames.map((one) => (one.id === frame?.id ? { ...one, ...next } : one)),
		});
	const isFramed = (
		<SwitchField
			label="Frame"
			hint="Saves the print in a frame, outside the sheet."
			checked={!!frame}
			onChange={(checked) => onChange(framedPrint(print, checked))}
		/>
	);

	return (
		<OwnedFields name="Frame" owner={isFramed} namePrefix="Frame">
			{frame && (
				<>
					<ColorField
						label="Color"
						value={frame.color}
						swatches={FRAME_COLORS}
						onChange={(color) => change({ color })}
					/>

					<SliderField
						label="Width"
						value={Math.round(frame.width * 1000) / 10}
						min={0.5}
						max={WIDEST_FRAME * 100}
						step={0.5}
						suffix="%"
						onChange={(width) => change({ width: width / 100 })}
					/>
				</>
			)}
		</OwnedFields>
	);
};
