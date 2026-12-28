import { formatForDisplay } from "@tanstack/react-hotkeys";

import { PATTERN_COLOR_SETS } from "#/doc/patterns/colors";
import { changeSymmetry, linesMove, SYMMETRY_KEY } from "#/editor/commands/symmetry";
import type { ISymmetryOptions } from "#/editor/commands/symmetryOptions";
import { useEditor } from "#/editor/store/store";
import { pickSymmetryCenter } from "#/editor/tools/symmetryCenter";

import {
	Button,
	IconButton,
	InlineNumber,
	LabeledSwitch,
	Menu,
	MenuPopup,
	MenuRadioGroup,
	MenuRadioItem,
	MenuTrigger,
	Popover,
	Tooltip,
} from "../kit";
import { ColorSets } from "../patterns/settings/ColorSets";

import styles from "./SymmetryOptions.module.css";

type TChoice = "mirrorX" | "mirrorY" | "mirrorBoth" | "radial" | "kaleidoscope";

/** The ways it can repeat, called what the inspector's Symmetry section calls them. */
const CHOICES: { value: TChoice; label: string }[] = [
	{ value: "kaleidoscope", label: "Kaleidoscope" },
	{ value: "radial", label: "Radial" },
	{ value: "mirrorX", label: "Mirror horizontal" },
	{ value: "mirrorY", label: "Mirror vertical" },
	{ value: "mirrorBoth", label: "Mirror both" },
];

const choiceOf = ({ kind, isMirrored }: ISymmetryOptions): TChoice =>
	kind === "radial" && isMirrored ? "kaleidoscope" : kind;

const settingsOf = (choice: TChoice): Partial<ISymmetryOptions> =>
	choice === "kaleidoscope"
		? { kind: "radial", isMirrored: true }
		: { kind: choice, isMirrored: false };

/**
 * Drawing with symmetry, in the bar of every tool that draws: a switch, and once it's on, how
 * it repeats, and what each new line gets by itself (a color, a glow, a spin).
 */
export const SymmetryOptions = () => {
	const symmetry = useEditor((s) => s.toolOptions.symmetry);
	const glow = useEditor((s) => s.brush.glow);
	const setBrush = useEditor((s) => s.setBrush);
	const choice = choiceOf(symmetry);
	const nameOfChoice = CHOICES.find(({ value }) => value === choice)?.label ?? "";
	const isTurned = symmetry.kind === "radial";
	const moves = linesMove(symmetry);

	return (
		<>
			<Tooltip
				label="Symmetry"
				shortcut={formatForDisplay(SYMMETRY_KEY)}
				about="What you draw repeats around a center while you draw it. Each line is a shape of its own."
			>
				<span className={styles.switch}>
					<LabeledSwitch
						label="Symmetry"
						checked={symmetry.enabled}
						onChange={(enabled) => changeSymmetry({ enabled })}
					/>
				</span>
			</Tooltip>

			{symmetry.enabled && (
				<>
					<Menu>
						<MenuTrigger label={`Symmetry type, ${nameOfChoice}`}>{nameOfChoice}</MenuTrigger>

						<MenuPopup>
							<MenuRadioGroup
								value={choice}
								onValueChange={(value) => changeSymmetry(settingsOf(value))}
							>
								{CHOICES.map(({ value, label }) => (
									<MenuRadioItem key={value} value={value} label={label} />
								))}
							</MenuRadioGroup>
						</MenuPopup>
					</Menu>

					<InlineNumber
						label="Copies"
						value={symmetry.copyCount}
						min={symmetry.isMirrored ? 2 : 1}
						max={64}
						// A kaleidoscope's copies come in pairs.
						step={symmetry.isMirrored ? 2 : 1}
						width={92}
						disabled={!isTurned}
						onChange={(count) => changeSymmetry({ copyCount: Math.round(count) })}
					/>

					<span className={styles.looks}>
						<Popover
							label="Line colors"
							trigger={
								<IconButton
									icon="palette"
									label="Line colors"
									about="Each new line takes the next color of a set."
									isActive={symmetry.lineColors.length > 0}
								/>
							}
						>
							<div className={styles.colors}>
								<ColorSets
									sets={PATTERN_COLOR_SETS}
									colors={symmetry.lineColors}
									label="Line colors"
									onPick={(lineColors) => changeSymmetry({ lineColors })}
									hasRandom
								/>

								<Button
									size="sm"
									disabled={symmetry.lineColors.length === 0}
									onClick={() => changeSymmetry({ lineColors: [] })}
								>
									Use the brush color
								</Button>
							</div>
						</Popover>

						<IconButton
							icon="glow"
							label="Glow"
							about="New lines glow in their own color."
							isActive={glow.enabled}
							onClick={() => setBrush({ glow: { ...glow, enabled: !glow.enabled } })}
						/>

						<IconButton
							icon="rotateCw"
							label="Spin"
							about={
								isTurned
									? "New lines turn around the center, each the other way from the last."
									: "Only Kaleidoscope and Radial can spin."
							}
							isActive={moves}
							disabled={!isTurned && !moves}
							onClick={() => changeSymmetry({ spins: !moves })}
						/>

						<IconButton
							icon="target"
							label="Move center"
							about="Then click or drag on the canvas."
							isActive={symmetry.isMovingCenter}
							onClick={() =>
								symmetry.isMovingCenter
									? changeSymmetry({ isMovingCenter: false })
									: pickSymmetryCenter()
							}
						/>
					</span>
				</>
			)}
		</>
	);
};
