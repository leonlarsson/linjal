import { useRef, useState } from "react";

import { Icon, IconButton, InlineText, SearchField, type TIconName, Tooltip } from "../kit";

import styles from "./Inspector.module.css";

/** Whose settings a tab of the panel holds: all of the drawing's, what's drawn next's, or the thing selected's. */
export type TScope = "whole" | "brush" | "selection";

/** What a group of tabs is about, as the panel's header names it. */
export interface IOwner {
	/** What it is ("Group"), for whoever can't see its icon. */
	kind: string;
	name: string;
	icon: TIconName;
	/** The group it's in, when it's everything in one that was stepped into. */
	inside?: string;
	/** Renames it; without it the name is only said. */
	onRename?: (name: string) => void;
	/** What the rename box starts with, when that isn't the name as shown ("3 selected"). */
	renameFrom?: string;
}

interface IPanelHeaderProps {
	owner: IOwner;
	/** The open tab. */
	tab: string;
	query: string;
	onQuery: (query: string) => void;
}

/** The panel's first row: whose settings these are and which of them ("Village › Light"), and the search over all. */
export const PanelHeader = ({ owner, tab, query, onQuery }: IPanelHeaderProps) => {
	const [isRenaming, setRenaming] = useState(false);
	const [isSearching, setSearching] = useState(false);
	const box = useRef<HTMLInputElement>(null);

	if (isSearching || query !== "") {
		return (
			// Left empty, the search gives the row back to the name.
			<header
				className={styles.header}
				data-searching=""
				onBlur={() => {
					if (query === "") {
						setSearching(false);
					}
				}}
			>
				<SearchField
					label="Search settings"
					placeholder="Search settings"
					value={query}
					inputRef={box}
					onChange={onQuery}
				/>
			</header>
		);
	}

	return (
		<header className={styles.header}>
			<Tooltip label={owner.kind}>
				<span className={styles.ownerIcon} role="img" aria-label={owner.kind}>
					<Icon name={owner.icon} size={14} />
				</span>
			</Tooltip>

			{isRenaming && owner.onRename ? (
				<InlineText
					label="Name"
					value={owner.renameFrom ?? owner.name}
					startsFocused
					onChange={owner.onRename}
					onDone={() => setRenaming(false)}
				/>
			) : owner.onRename ? (
				<Tooltip label="Rename">
					<button type="button" className={styles.name} onClick={() => setRenaming(true)}>
						{owner.name}
					</button>
				</Tooltip>
			) : (
				<span className={styles.title}>{owner.name}</span>
			)}

			{!isRenaming && owner.inside && <span className={styles.inside}>In {owner.inside}</span>}

			{!isRenaming && (
				<span className={styles.crumb}>
					<Icon name="chevronRight" size={12} />

					{tab}
				</span>
			)}

			<span className={styles.headerEnd}>
				<IconButton
					size="sm"
					icon="search"
					label="Search settings"
					isBare
					onClick={() => {
						setSearching(true);
						// The box is drawn in place of the name; it takes the keyboard once it's there.
						setTimeout(() => box.current?.focus(), 0);
					}}
				/>
			</span>
		</header>
	);
};
