import { heldOnSheet, INK_SCALES, type TOverprintInk } from "#/doc/overprint";
import { INK_SETS } from "#/editor/overprints";

import { Button, ColorField, IconButton, Popover, SegmentedField, SliderField } from "../kit";

import styles from "./Settings.module.css";

const INK_COLORS = [...new Set(INK_SETS.flatMap(({ inkColors }) => inkColors))];

const PRINTS_CHOICES: { value: TOverprintInk["prints"]; label: string }[] = [
	{ value: "auto", label: "Auto" },
	{ value: "dark", label: "Dark" },
	{ value: "light", label: "Light" },
];

export const CLIP_HINT =
	"Cuts the pattern off where the margin starts, so nothing of it reaches into the margin.";

const CLIP_CHOICES = [
	{ value: "sheet", label: "As sheet" },
	{ value: "on", label: "On" },
	{ value: "off", label: "Off" },
];

interface IInkSettingsProps {
	ink: TOverprintInk;
	/** What the page calls it: "Blue". */
	name: string;
	/** Another print leaves it as it is. */
	isHeld: boolean;
	/** The sheet has a margin to stop at. */
	hasMargin: boolean;
	onHold: () => void;
	onRemove: () => void;
	onChange: (ink: TOverprintInk) => void;
}

/** The rest there is to set about the ink that's picked, behind one button beside its plate. */
export const InkSettings = ({
	ink,
	name,
	isHeld,
	hasMargin,
	onHold,
	onRemove,
	onChange,
}: IInkSettingsProps) => (
	<Popover
		label={`${name} ink`}
		side="bottom"
		align="end"
		trigger={
			<IconButton size="sm" icon="more" label={`More about the ${name.toLowerCase()} ink`} />
		}
	>
		<div className={styles.fields}>
			<ColorField
				label="Color"
				value={ink.color}
				swatches={INK_COLORS}
				onChange={(color) => onChange({ ...ink, color })}
			/>

			<SliderField
				label="Strength"
				hint="How much ink there is. Less lets more of what's under it through."
				value={Math.round(ink.strength * 100)}
				min={10}
				max={100}
				step={1}
				suffix="%"
				onChange={(strength) => onChange({ ...ink, strength: strength / 100 })}
			/>

			<SliderField
				label="Size"
				value={Math.round(ink.scale * 100)}
				min={INK_SCALES.min * 100}
				max={INK_SCALES.max * 100}
				step={1}
				suffix="%"
				onChange={(scale) => onChange(heldOnSheet({ ...ink, scale: scale / 100 }))}
			/>

			<SliderField
				label="Turn"
				value={ink.turn}
				min={-180}
				max={180}
				step={1}
				suffix="°"
				onChange={(turn) => onChange({ ...ink, turn })}
			/>

			<SegmentedField
				label="Prints"
				hint="Which parts of the pattern take the ink. Auto leaves what there's most of as paper."
				value={ink.prints}
				options={PRINTS_CHOICES}
				onChange={(prints) => onChange({ ...ink, prints })}
			/>

			{hasMargin && (
				<SegmentedField
					label="Clip to margin"
					hint={`${CLIP_HINT} As sheet goes by the switch under More.`}
					value={ink.clipsToMargin === null ? "sheet" : ink.clipsToMargin ? "on" : "off"}
					options={CLIP_CHOICES}
					onChange={(choice) =>
						onChange({ ...ink, clipsToMargin: choice === "sheet" ? null : choice === "on" })
					}
				/>
			)}

			<div className={styles.buttons}>
				<Button
					size="sm"
					icon="dice"
					block
					onClick={() =>
						onChange({
							...ink,
							pattern: { ...ink.pattern, seed: Math.floor(Math.random() * 1e6) },
						})
					}
				>
					Vary pattern
				</Button>

				<Button
					size="sm"
					icon="target"
					block
					disabled={ink.x === 0 && ink.y === 0 && ink.turn === 0 && ink.scale === 1}
					onClick={() => onChange({ ...ink, x: 0, y: 0, turn: 0, scale: 1 })}
				>
					Back in place
				</Button>

				<Button
					size="sm"
					icon={isHeld ? "lock" : "unlock"}
					block
					isActive={isHeld}
					onClick={onHold}
				>
					Hold
				</Button>

				<Button size="sm" icon="trash" block onClick={onRemove}>
					Remove ink
				</Button>
			</div>
		</div>
	</Popover>
);
