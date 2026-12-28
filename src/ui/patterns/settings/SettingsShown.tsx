import { type TPatternSettingsMode } from "#/editor/commands/patterns";
import { FoldAllButton, Segmented, Tooltip } from "#/ui/kit";
import { BottomBar } from "#/ui/shell/BottomBar";

import styles from "./PatternSettings.module.css";

const SETTINGS_MODES: { value: TPatternSettingsMode; label: string }[] = [
	{ value: "simple", label: "Simple" },
	{ value: "all", label: "All" },
	{ value: "animate", label: "Animate" },
];

/** With every setting there: what the pattern editor shows. */
export type TFullSettingsMode = Exclude<TPatternSettingsMode, "simple">;

interface ISettingsShownProps {
	value: TPatternSettingsMode;
	onChange: (mode: TPatternSettingsMode) => void;
	/** Whether there's a Simple to pick; else it's All or Animate. */
	hasSimple?: boolean;
	/** What's changed under All that Simple doesn't show, which marks All (`changedUnderAll()`). */
	hiddenChanges?: string[];
	/** How many settings All adds (`settingsUnderAll()`), said beside the switch under Simple. */
	moreCount?: number;
	/** Why there's nothing to choose between right now (a grid with no tile picked). */
	disabledReason?: string;
	/** Searched: what's found is open whatever its fold, so there's nothing to fold. */
	isSearched?: boolean;
	/** Why Animate can't be picked here (nothing moves), when it can't. */
	animateOff?: string;
}

/**
 * The column's footer, pinned at its bottom: which settings the column lists, Simple, All or
 * Animate.
 * It's the column's own choice, so it's in the column's frame, in reach however long All is.
 */
export const SettingsShown = ({
	value,
	onChange,
	hasSimple = false,
	hiddenChanges = [],
	moreCount,
	disabledReason,
	isSearched = false,
	animateOff,
}: ISettingsShownProps) => {
	const strip = (
		<Segmented
			size="sm"
			label="Settings shown"
			value={value}
			disabled={disabledReason !== undefined}
			options={SETTINGS_MODES.filter((one) => hasSimple || one.value !== "simple").map((one) =>
				one.value === "all"
					? {
							...one,
							isMarked: value === "simple" && hiddenChanges.length > 0,
							markLabel: `Changed under All: ${hiddenChanges.join(", ")}`,
						}
					: one.value === "animate"
						? { ...one, disabled: !!animateOff, disabledReason: animateOff }
						: one,
			)}
			onChange={onChange}
		/>
	);

	return (
		<BottomBar
			className={styles.foot}
			start={
				value === "simple" || disabledReason || isSearched ? (
					<span className={styles.footLabel}>
						{disabledReason || isSearched || moreCount === undefined
							? "Settings"
							: `${moreCount} more settings under All`}
					</span>
				) : (
					<span className={styles.footAction}>
						<FoldAllButton />
					</span>
				)
			}
			end={
				disabledReason ? (
					<Tooltip label={disabledReason}>
						<span className={styles.refused}>{strip}</span>
					</Tooltip>
				) : (
					<Tooltip
						label={`${hasSimple ? "Simple shows the settings most patterns need, " : ""}All shows every one, and Animate every one with what moves it: speeds, the loop's length and keyframes.`}
					>
						<span data-tour="shown">{strip}</span>
					</Tooltip>
				)
			}
		/>
	);
};
