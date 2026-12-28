import type { ComponentProps, ReactNode } from "react";

import { Section, useFieldFilter } from "#/ui/kit";

import styles from "./PatternSettings.module.css";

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

interface IGroupProps {
	title: string;
	/** Under All: a section that folds, remembered in this browser. Under Simple: its fields alone. */
	isFolding: boolean;
	/** Where its fold is remembered, when not by its title alone; `patterns.<id>`. */
	foldId?: string;
	/** Open until it's first folded. */
	isOpenAtFirst?: boolean;
	/** The switch of what the whole group is about, in its header (the kit `Section`'s). */
	toggle?: ComponentProps<typeof Section>["toggle"];
	/** What's inside, said after the title while it's folded. */
	summary?: ReactNode;
	/** Other words the search finds it by, whole (the kit `Section`'s). */
	keywords?: string;
	children: ReactNode;
}

/** The colors in use, side by side: what a folded Colors shows. */
export const ColorStrip = ({ colors }: { colors: string[] }) => (
	<span className={styles.colorStrip}>
		{colors.map((color, index) => (
			// biome-ignore lint/suspicious/noArrayIndexKey: a color is known by its place alone.
			<span key={index} style={{ background: color }} />
		))}
	</span>
);

/** A group of the settings: a section that folds under All, just its fields under Simple. */
export const Group = ({
	title,
	isFolding,
	foldId = title.toLowerCase(),
	isOpenAtFirst = false,
	toggle,
	summary,
	keywords,
	children,
}: IGroupProps) =>
	isFolding ? (
		<div className={styles.section}>
			<Section
				title={title}
				id={`patterns.${foldId}`}
				defaultOpen={isOpenAtFirst}
				toggle={toggle}
				summary={summary}
				keywords={keywords}
			>
				{children}
			</Section>
		</div>
	) : (
		<>{children}</>
	);

/** The name of a run of sections: what the ones under it are about. */
export const Chapter = ({ children }: { children: string }) => (
	<p className={styles.chapter}>{children}</p>
);
