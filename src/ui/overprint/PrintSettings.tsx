import { useState } from "react";

import type { TOverprint } from "#/doc/overprint";
import { OFFERED_PRINTS, PAPERS, printAround, SHEETS, turnedSheet } from "#/editor/overprints";

import {
	Button,
	ColorField,
	IconButton,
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
				hint="The bare edge round the print."
				value={Math.round(print.margin * 1000) / 10}
				min={0}
				max={25}
				step={0.5}
				suffix="%"
				onChange={(margin) => onChange({ ...print, margin: margin / 100 })}
			/>

			{print.margin > 0 && (
				<SwitchField
					label="Clip to margin"
					hint={CLIP_HINT}
					checked={print.clipsToMargin}
					onChange={(clipsToMargin) => onChange({ ...print, clipsToMargin })}
				/>
			)}

			<SliderField
				label="Texture"
				hint="How unevenly the ink lies, with pinholes where the paper shows."
				value={Math.round(print.texture * 100)}
				min={0}
				max={100}
				step={1}
				suffix="%"
				onChange={(texture) => onChange({ ...print, texture: texture / 100 })}
			/>
		</>
	);
};
