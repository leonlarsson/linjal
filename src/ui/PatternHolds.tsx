import { useMemo, useSyncExternalStore } from "react";

import { PATTERN_HOLDS, seedMatters, type THeld, type TPatternHold } from "#/doc/patternHolds";
import { heldNow, hold, onHeldChange } from "#/editor/patternChoices";
import type { TPatternSettings } from "#/editor/patterns";

import { IconButton } from "./kit";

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

/** In the header of the group it keeps, a lock: throws then leave that alone. */
export const HoldButton = ({ of }: { of: TPatternHold }) => {
	const isHeld = useHeld()[of];
	const { name, about } = HOLDS[of];
	return (
		<IconButton
			icon={isHeld ? "lock" : "unlock"}
			size="sm"
			label={`Hold ${name.toLowerCase()}`}
			about={`${about} through every throw.`}
			isActive={isHeld}
			onClick={() => hold(of, !isHeld)}
		/>
	);
};

interface IAllHeldProps {
	settings: TPatternSettings;
}

/** With everything held, what a throw still changes, if anything; nothing while something isn't. */
export const AllHeld = ({ settings }: IAllHeldProps) => {
	const held = useHeld();
	return PATTERN_HOLDS.every((one) => held[one]) ? <WhatIsLeft settings={settings} /> : null;
};

const WhatIsLeft = ({ settings }: IAllHeldProps) => {
	const isArranged = useMemo(() => seedMatters(settings), [settings]);
	return (
		<p className={styles.all} role="status">
			{isArranged
				? "All held: a throw only arranges it anew."
				: "All held, and this pattern is arranged the same every time: a throw changes nothing."}
		</p>
	);
};
