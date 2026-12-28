import { useMemo, useSyncExternalStore } from "react";

import { PATTERN_HOLDS, seedMatters, type THeld, type TPatternHold } from "#/doc/patterns/holds";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { heldNow, hold, onHeldChange } from "#/editor/patterns/patternChoices";
import { Button, Icon, Tooltip } from "#/ui/kit";

import styles from "./PatternHolds.module.css";

/** What throws leave alone, the same wherever it's asked for. */
export const useHeld = () => useSyncExternalStore(onHeldChange, heldNow, heldNow);

const HOLDS: Record<TPatternHold, { name: string; about: string }> = {
	kind: { name: "Kind", about: "Its kind, its style and the shape of its marks stay" },
	colors: { name: "Colors", about: "Its colors and how they're laid stay" },
	layout: { name: "Layout", about: "Its size, how many, how even, its lines and its frame stay" },
};

/** "colors and layout": what's held, said in a sentence, or null when nothing is. */
export const heldWords = (held: THeld) => {
	const words = PATTERN_HOLDS.filter((one) => held[one]).map((one) =>
		HOLDS[one].name.toLowerCase(),
	);

	return words.length === 0
		? null
		: words.length === 1
			? words[0]
			: `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
};

/** Why nothing is held for a grid. */
const NOT_FOR_GRIDS =
	"Holds are for one pattern: a grid's are all thrown. Click one to change it alone.";

interface IHoldButtonsProps {
	/** The pattern the holds are of; none for a grid, which has none. */
	settings?: TPatternSettings;
}

/** Under the throws, what they leave alone: a lock each for the kind, the colors and the layout. */
export const HoldButtons = ({ settings }: IHoldButtonsProps) => {
	const held = useHeld();
	const isAll = PATTERN_HOLDS.every((one) => held[one]);

	return (
		<>
			<fieldset className={styles.holds} aria-label="Hold through throws">
				<span className={styles.label}>Hold</span>

				{PATTERN_HOLDS.map((one) => {
					const { name, about } = HOLDS[one];
					const isHeld = !!settings && held[one];
					const button = (
						<Button
							key={one}
							size="sm"
							variant="ghost"
							block
							aria-label={`Hold ${name.toLowerCase()}`}
							icon={isHeld ? "lock" : "unlock"}
							isActive={isHeld}
							disabled={!settings}
							disabledReason={NOT_FOR_GRIDS}
							onClick={() => hold(one, !held[one])}
						>
							{name}
						</Button>
					);

					return settings ? (
						<Tooltip
							key={one}
							label={isHeld ? `${name}: held` : `Hold the ${name.toLowerCase()}`}
							about={`${about} through every throw.`}
						>
							{button}
						</Tooltip>
					) : (
						button
					);
				})}
			</fieldset>

			{settings && isAll && <AllHeld settings={settings} />}
		</>
	);
};

/** With everything held, what a throw still changes, if anything. */
const AllHeld = ({ settings }: { settings: TPatternSettings }) => {
	const isArranged = useMemo(() => seedMatters(settings), [settings]);

	return (
		<p className={styles.all} role="status">
			{isArranged
				? "All held: a throw only arranges it anew."
				: "All held, and this pattern is arranged the same every time: a throw changes nothing."}
		</p>
	);
};

/** Beside what's held, that it is: a lock, a word, and the way out. Nothing while it isn't. */
export const HeldNote = ({ of }: { of: TPatternHold }) => {
	const held = useHeld();

	if (!held[of]) {
		return null;
	}

	const { name } = HOLDS[of];

	return (
		<div className={styles.note}>
			<Icon name="lock" size={12} />

			<span className={styles.noteText}>{`${name} held`}</span>

			<Button
				size="sm"
				variant="ghost"
				aria-label={`Release ${name.toLowerCase()}`}
				onClick={() => hold(of, false)}
			>
				Release
			</Button>
		</div>
	);
};
