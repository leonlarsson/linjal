import type { ComponentProps, ReactNode } from "react";

import { Button, IconButton, Section, useFieldFilter } from "./kit";

import styles from "./PatternGroup.module.css";

interface IGroupProps extends Omit<ComponentProps<typeof Section>, "id" | "defaultOpen" | "icon"> {
	/** Where its fold is remembered, when not by its title alone; `patterns.<id>`. */
	foldId?: string;
	/** Open until it's first folded. */
	isOpenAtFirst?: boolean;
}

/**
 * A group of a pattern's settings: the kit's section across the whole column, its fold remembered.
 * What throws or resets the group alone, and shows more of it, is in its header, at the right.
 */
export const Group = ({
	title,
	foldId = title.toLowerCase(),
	isOpenAtFirst = true,
	...section
}: IGroupProps) => (
	<div className={styles.group}>
		<Section title={title} id={`patterns.${foldId}`} defaultOpen={isOpenAtFirst} {...section} />
	</div>
);

interface ISearchableProps {
	/** What a search finds it by: its name and the names of what's in it. */
	words: string;
	children: ReactNode;
}

/** A block of the settings that isn't a field (the kinds, the presets), which a search finds by `words`. */
export const Searchable = ({ words, children }: ISearchableProps) => (
	<div className={styles.searchable} {...useFieldFilter(words)}>
		{children}
	</div>
);

interface IShowAllProps {
	/** What there's more of: "tilings", "color sets". */
	of: string;
	count: number;
	isAll: boolean;
	onChange: (isAll: boolean) => void;
}

/** In a group's header, for pictures it shows two rows of: all of them, and back. */
export const ShowAll = ({ of, count, isAll, onChange }: IShowAllProps) => (
	<Button
		size="sm"
		variant="ghost"
		aria-expanded={isAll}
		aria-label={isAll ? `Fewer ${of}` : `All ${count} ${of}`}
		onClick={() => onChange(!isAll)}
	>
		{isAll ? "Fewer" : `All ${count}`}
	</Button>
);

interface IDieProps {
	/** What it throws, and what stays: "Randomize the pattern, in the same colors". */
	label: string;
	/** Why it can't throw it now: it's held. */
	whyOff?: string | null;
	onThrow: () => void;
}

/** In a group's header, a die: it throws what's in that group, and nothing else. */
export const Die = ({ label, whyOff, onThrow }: IDieProps) => (
	<IconButton
		icon="dice"
		size="sm"
		label={label}
		about={whyOff ?? undefined}
		disabled={!!whyOff}
		onClick={onThrow}
	/>
);
