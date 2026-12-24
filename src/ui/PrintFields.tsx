import {
	CUSTOM_PAPER,
	canTurnPaper,
	mmOf,
	orientationOf,
	PAPERS,
	PICTURE_PAPER,
	PRINT_UNITS,
	paperLabelOf,
	type TMarkKind,
	type TPrintSettings,
} from "#/doc/printLayout";
import type { TDoc } from "#/doc/schema";
import { isRepeatingDoc } from "#/render/printExport";

import {
	NumberField,
	OwnedFields,
	SegmentedField,
	SelectField,
	SwitchField,
	VectorField,
} from "./kit";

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

interface IPrintFieldsProps {
	/** What's printed: the paper lies as it does, and only some patterns can repeat. */
	doc: TDoc;
	settings: TPrintSettings;
	onChange: (settings: TPrintSettings) => void;
}

/** What a picture is printed on and how it lies there: the same fields wherever one is printed. */
export const PrintFields = ({ doc, settings, onChange }: IPrintFieldsProps) => {
	const set = (part: Partial<TPrintSettings>) => onChange({ ...settings, ...part });
	const { paper, unit, pixelsPerInch, placement, margin, bleed, marks } = settings;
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
	const canRepeat = isRepeatingDoc(doc);
	const isActual = isPicture || placement === "actual" || placement === "repeat";
	const known = BLEEDS.find(
		(each) => each.bleed !== undefined && Math.abs(each.bleed - bleed) < 1e-6,
	);
	const usesPixels = isActual || unit === "px";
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
						hint="How large the finished print is. Bleed and marks go outside it."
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
				value={orientationOf(doc, settings)}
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

			<SegmentedField
				label="Placement"
				value={isPicture ? "actual" : placement}
				disabled={isPicture}
				options={[
					{ value: "fit", label: "Fit", about: "All of the picture, as large as the paper takes." },
					{
						value: "fill",
						label: "Fill",
						about: "Covers the paper. What doesn't fit its shape is cut off.",
					},
					{
						value: "actual",
						label: "Actual size",
						about: "As large as Resolution makes it, in the middle of the paper.",
					},
					{
						value: "repeat",
						label: "Repeat",
						about: "Goes on all over the paper, each tile as large as Resolution makes it.",
						disabled: !canRepeat,
						disabledReason: "Only for a pattern with Repeats on, and nothing else in the drawing.",
					},
				]}
				keepsLabelsWhole
				onChange={(next) => set({ placement: next })}
				hint={isPicture ? "The paper is as large as the picture." : undefined}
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
						: "Only for Actual size, Repeat, and paper as large as the picture."
				}
			/>

			<NumberField
				label="Margin"
				value={shown(margin)}
				min={0}
				max={shown(500)}
				step={step}
				suffix={suffix}
				onChange={(next) => set({ margin: next * inMm })}
				hint="Empty paper round the picture. Most home printers can't print the outer 5 mm (1/4 in)."
			/>

			<OwnedFields
				name="Bleed"
				namePrefix="Bleed"
				owner={
					<SegmentedField<TBleedChoice>
						label="Bleed"
						value={known?.id ?? "custom"}
						disabled={margin > 0}
						options={BLEEDS.map(({ id, label }) => ({ value: id, label }))}
						onChange={(next) =>
							set({
								bleed: BLEEDS.find(({ id }) => id === next)?.bleed ?? (known ? 5 : bleed),
							})
						}
						keepsLabelsWhole
						hint={
							margin > 0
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
						disabled={margin > 0}
						onChange={(next) => set({ bleed: next * inMm })}
					/>
				)}
			</OwnedFields>

			{MARKS.map(({ kind, label, hint }) => (
				<SwitchField
					key={kind}
					label={label}
					checked={marks.some((mark) => mark.kind === kind)}
					onChange={(isOn) =>
						set({
							marks: isOn
								? [...marks, { id: kind, kind }]
								: marks.filter((mark) => mark.kind !== kind),
						})
					}
					hint={hint}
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
