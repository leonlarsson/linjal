import {
	CUSTOM_PAPER,
	canTurnPaper,
	isPoster,
	MOST_SHEETS_ACROSS,
	mmOf,
	PAPERS,
	PICTURE_PAPER,
	PRINT_UNITS,
	paperLabelOf,
	SHEETS_SIZE,
	type TMarkKind,
	type TPosterMarkKind,
	type TPosterSettings,
	type TPrintSettings,
} from "#/doc/print/paper";
import { printOrientationOf } from "#/doc/print/printLayout";
import { type TDoc } from "#/doc/schema";
import { isRepeatingDoc, printSettingsFor } from "#/render/exports/printExport";

import {
	NumberField,
	NumbersField,
	OwnedFields,
	SegmentedField,
	SelectField,
	SwitchField,
	VectorField,
} from "../kit";

type TBleedChoice = "none" | "3mm" | "eighth" | "custom";

/** The bleeds print shops ask for, in millimetres, and any other. */
const BLEEDS: { id: TBleedChoice; label: string; bleed?: number }[] = [
	{ id: "none", label: "None", bleed: 0 },
	{ id: "3mm", label: "3 mm", bleed: 3 },
	{ id: "eighth", label: "1/8 in", bleed: 3.175 },
	{ id: "custom", label: "Custom" },
];

const MARKS: { kind: TMarkKind; label: string; hint: string }[] = [
	{
		kind: "crop",
		label: "Crop marks",
		hint: "Lines at the corners, outside the picture, that show where to cut.",
	},
	{
		kind: "registration",
		label: "Registration",
		hint: "Registration marks: a cross in a circle on each side, which a print shop lines its inks up by.",
	},
];

const POSTER_MARKS: { kind: TPosterMarkKind; label: string; hint: string }[] = [
	{
		kind: "lines",
		label: "Glue lines",
		hint: "Lines to cut each sheet along, and dashed lines that the next sheet just covers.",
	},
	{
		kind: "label",
		label: "Sheet labels",
		hint: "Each sheet's row and column, small, where the next sheet covers it.",
	},
];

/** A list of marks with one of a kind put in or taken out. */
const withMark = <TKind extends string>(
	marks: { id: string; kind: TKind }[],
	kind: TKind,
	isOn: boolean,
) => (isOn ? [...marks, { id: kind, kind }] : marks.filter((mark) => mark.kind !== kind));

interface IPrintFieldsProps {
	/** What's printed: the paper lies as it does, and only some patterns can repeat. */
	doc: TDoc;
	settings: TPrintSettings;
	onChange: (settings: TPrintSettings) => void;
}

/** What a picture is printed on and how it lies there: the same fields wherever one is printed. */
export const PrintFields = ({ doc, settings, onChange }: IPrintFieldsProps) => {
	const set = (part: Partial<TPrintSettings>) => onChange({ ...settings, ...part });
	const { paper, unit, pixelsPerInch, placement, bleed, marks, poster } = settings;
	const setPoster = (part: Partial<TPosterSettings>) => set({ poster: { ...poster, ...part } });
	const hasSheets = isPoster(settings);
	const margin = hasSheets ? poster.margin : settings.margin;
	const {
		step,
		decimals,
		label: suffix,
	} = PRINT_UNITS.find(({ id }) => id === unit) ?? PRINT_UNITS[0];
	const inMm = mmOf(unit, pixelsPerInch);
	/** A length as it's shown in the unit picked, and the props of a field that sets it. */
	const shown = (mm: number) => {
		const times = 10 ** decimals;

		return Math.round((mm / inMm) * times) / times;
	};
	const isPicture = paper === PICTURE_PAPER;
	// Whether the finished print, one sheet or many, is as large as the picture is.
	const isPictureSize = hasSheets ? poster.size === PICTURE_PAPER : isPicture;
	const canRepeat = isRepeatingDoc(doc);
	const isActual = isPictureSize || placement === "actual" || placement === "repeat";
	const known = BLEEDS.find(
		(each) => each.bleed !== undefined && Math.abs(each.bleed - bleed) < 1e-6,
	);
	const usesPixels = isActual || unit === "px";
	const place = hasSheets ? "poster" : "paper";

	return (
		<>
			<OwnedFields
				name="Paper"
				owner={
					<SelectField
						label="Paper"
						value={paper}
						options={[
							...PAPERS.map((each) => ({ value: each.id, label: paperLabelOf(each) })),
							{ value: PICTURE_PAPER, label: "As large as the picture" },
							{ value: CUSTOM_PAPER, label: "Custom size" },
						]}
						onChange={(next) => set({ paper: next })}
						hint={
							hasSheets
								? "The sheets in the printer."
								: "How large the finished print is. Bleed and marks go outside it."
						}
					/>
				}
			>
				{paper === CUSTOM_PAPER && (
					<VectorField
						label="Size"
						labels={["W", "H"]}
						value={[shown(settings.customWidth), shown(settings.customHeight)]}
						step={step}
						min={shown(5)}
						max={shown(5000)}
						suffix={suffix}
						onChange={([width, height]) =>
							set({ customWidth: width * inMm, customHeight: height * inMm })
						}
					/>
				)}
			</OwnedFields>

			<SegmentedField
				label="Orientation"
				value={printOrientationOf(doc, printSettingsFor(doc, settings))}
				disabled={!canTurnPaper(settings)}
				options={[
					{ value: "portrait", label: "Portrait" },
					{ value: "landscape", label: "Landscape" },
				]}
				onChange={(orientation) => set({ orientation })}
				hint={
					canTurnPaper(settings)
						? undefined
						: isPicture
							? "The paper lies as the picture does."
							: paper === CUSTOM_PAPER
								? "Its width and height say which way it lies."
								: "It's as wide as it's tall."
				}
			/>

			<OwnedFields
				name="Poster"
				namePrefix="Poster"
				keywords="tiled sheets overlap glue finished size"
				owner={
					<SwitchField
						label="Poster"
						checked={hasSheets}
						disabled={isPicture}
						onChange={(enabled) => setPoster({ enabled })}
						hint={
							isPicture
								? "Pick the paper in the printer first."
								: "Spreads the picture over several sheets, to cut and glue into one."
						}
					/>
				}
			>
				{hasSheets && (
					<>
						<OwnedFields
							name="Finished size"
							owner={
								<SelectField
									label="Finished size"
									value={poster.size}
									options={[
										{ value: SHEETS_SIZE, label: "By number of sheets" },
										...PAPERS.map((each) => ({ value: each.id, label: paperLabelOf(each) })),
										{ value: PICTURE_PAPER, label: "As large as the picture" },
										{ value: CUSTOM_PAPER, label: "Custom size" },
									]}
									onChange={(size) => setPoster({ size })}
									hint="How large the poster is once it's glued. It takes as many sheets as that needs."
								/>
							}
						>
							{poster.size === SHEETS_SIZE && (
								<NumbersField
									label="Sheets"
									numbers={[
										{
											word: "Across",
											name: "Sheets across",
											value: poster.columnCount,
											min: 1,
											max: MOST_SHEETS_ACROSS,
											step: 1,
											onChange: (columnCount) =>
												setPoster({ columnCount: Math.round(columnCount) }),
										},
										{
											word: "Down",
											name: "Sheets down",
											value: poster.rowCount,
											min: 1,
											max: MOST_SHEETS_ACROSS,
											step: 1,
											onChange: (rowCount) => setPoster({ rowCount: Math.round(rowCount) }),
										},
									]}
								/>
							)}

							{poster.size === CUSTOM_PAPER && (
								<VectorField
									label="Size"
									labels={["W", "H"]}
									value={[shown(poster.customWidth), shown(poster.customHeight)]}
									step={step}
									min={shown(5)}
									max={shown(5000)}
									suffix={suffix}
									onChange={([width, height]) =>
										setPoster({ customWidth: width * inMm, customHeight: height * inMm })
									}
								/>
							)}
						</OwnedFields>

						<NumberField
							label="Overlap"
							value={shown(poster.overlap)}
							min={0}
							max={shown(100)}
							step={step}
							suffix={suffix}
							onChange={(next) => setPoster({ overlap: next * inMm })}
							hint="How much of each sheet lies under the next one, for the glue."
						/>

						{POSTER_MARKS.map(({ kind, label, hint }) => (
							<SwitchField
								key={kind}
								label={label}
								checked={poster.marks.some((mark) => mark.kind === kind)}
								onChange={(isOn) => setPoster({ marks: withMark(poster.marks, kind, isOn) })}
								hint={hint}
							/>
						))}
					</>
				)}
			</OwnedFields>

			<SegmentedField
				label="Placement"
				value={isPictureSize ? "actual" : placement}
				disabled={isPictureSize}
				options={[
					{
						value: "fit",
						label: "Fit",
						about: `All of the picture, as large as the ${place} takes.`,
					},
					{
						value: "fill",
						label: "Fill",
						about: `Covers the ${place}. What doesn't fit its shape is cut off.`,
					},
					{
						value: "actual",
						label: "Actual size",
						about: `As large as Resolution makes it, in the middle of the ${place}.`,
					},
					{
						value: "repeat",
						label: "Repeat",
						about: `Goes on all over the ${place}, each tile as large as Resolution makes it.`,
						disabled: !canRepeat,
						disabledReason: "Only for a pattern with Repeats on, and nothing else in the drawing.",
					},
				]}
				keepsLabelsWhole
				onChange={(next) => set({ placement: next })}
				hint={isPictureSize ? `The ${place} is as large as the picture.` : undefined}
			/>

			<NumberField
				label="Resolution"
				value={pixelsPerInch}
				min={1}
				max={2400}
				step={1}
				suffix="px/in"
				disabled={!usesPixels}
				onChange={(next) => set({ pixelsPerInch: next })}
				hint={
					usesPixels
						? "How many of the picture's px go to an inch. Fewer make it larger, and it's as sharp."
						: `Only for Actual size, Repeat, and a ${hasSheets ? "poster" : "paper"} as large as the picture.`
				}
			/>

			<NumberField
				label="Margin"
				value={shown(margin)}
				min={0}
				max={shown(hasSheets ? 100 : 500)}
				step={step}
				suffix={suffix}
				onChange={(next) =>
					hasSheets ? setPoster({ margin: next * inMm }) : set({ margin: next * inMm })
				}
				hint={
					hasSheets
						? "What's left empty round each sheet, and cut off. Most home printers can't print the outer 5 mm (1/4 in)."
						: "Empty paper round the picture. Most home printers can't print the outer 5 mm (1/4 in)."
				}
			/>

			<OwnedFields
				name="Bleed"
				namePrefix="Bleed"
				owner={
					<SegmentedField<TBleedChoice>
						label="Bleed"
						value={known?.id ?? "custom"}
						disabled={hasSheets || margin > 0}
						options={BLEEDS.map(({ id, label }) => ({ value: id, label }))}
						onChange={(next) =>
							set({
								bleed: BLEEDS.find(({ id }) => id === next)?.bleed ?? (known ? 5 : bleed),
							})
						}
						keepsLabelsWhole
						hint={
							hasSheets
								? "Not for a poster you cut and glue yourself."
								: margin > 0
									? "Set Margin to 0 first. A picture that ends inside the paper isn't cut."
									: "How far the picture goes on past where the paper is cut, so no white edge shows if the knife is a little off."
						}
					/>
				}
			>
				{!known && (
					<NumberField
						label="Width"
						value={shown(bleed)}
						min={0}
						max={shown(50)}
						step={step}
						suffix={suffix}
						disabled={hasSheets || margin > 0}
						onChange={(next) => set({ bleed: next * inMm })}
					/>
				)}
			</OwnedFields>

			{MARKS.map(({ kind, label, hint }) => (
				<SwitchField
					key={kind}
					label={label}
					checked={!hasSheets && marks.some((mark) => mark.kind === kind)}
					disabled={hasSheets}
					onChange={(isOn) => set({ marks: withMark(marks, kind, isOn) })}
					hint={hasSheets ? "For a print shop. A poster's sheets have Glue lines." : hint}
				/>
			))}

			<SegmentedField
				label="Unit"
				value={unit}
				options={PRINT_UNITS.map(({ id, label }) => ({ value: id, label }))}
				onChange={(next) => set({ unit: next })}
				hint="What lengths are shown and typed in here."
			/>
		</>
	);
};
