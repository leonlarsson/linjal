import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { useHotkeys } from "@tanstack/react-hotkeys";
import { Fragment, useRef, useState } from "react";

import { releaseFocusAfterClosing } from "./focus";
import { Icon, type TIconName } from "./Icon";
import { Kbd } from "./Kbd";
import { useCountsAsOpen } from "./openDialogs";

import styles from "./CommandPalette.module.css";

export interface IPaletteItem {
	id: string;
	label: string;
	/** What kind of thing it is, shown small beside it: "View", "Layer". */
	group?: string;
	icon?: TIconName;
	/** The key that does the same, already written for people: "Ctrl+E". */
	shortcut?: string;
}

interface ICommandPaletteProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	/** What's typed. The caller filters `items` by it. */
	query: string;
	onQueryChange: (query: string) => void;
	/** What to offer for the query, best first. */
	items: IPaletteItem[];
	onPick: (item: IPaletteItem) => void;
	placeholder: string;
	/** Said when nothing matches. */
	emptyText: string;
	/**
	 * Items come a group at a time: each group gets a heading, instead of every row naming
	 * its group. For a list that's browsed; a searched one mixes groups.
	 */
	showsGroups?: boolean;
}

/**
 * A box to type into over a list of what it finds, to run with Enter: the quick way to
 * anything that has a name. Arrows move through the list; Escape closes it.
 */
export const CommandPalette = ({
	open,
	onOpenChange,
	query,
	onQueryChange,
	items,
	onPick,
	placeholder,
	emptyText,
	showsGroups = false,
}: ICommandPaletteProps) => {
	const input = useRef<HTMLInputElement>(null);
	useCountsAsOpen(open);
	// Which item Enter runs, kept with the query it was moved to under: a new query starts at the top.
	const [active, setActive] = useState({ query, index: 0 });
	const index = active.query === query ? Math.min(active.index, items.length - 1) : 0;
	const move = (by: number) => {
		if (items.length > 0) {
			setActive({ query, index: (index + by + items.length) % items.length });
		}
	};
	useHotkeys(
		[
			{ hotkey: "ArrowDown", callback: () => move(1) },
			{ hotkey: "ArrowUp", callback: () => move(-1) },
			{
				hotkey: "Enter",
				callback: () => {
					const item = items[index];

					if (item) {
						onPick(item);
					}
				},
			},
		],
		{ target: input, ignoreInputs: false },
	);

	return (
		<BaseDialog.Root
			open={open}
			onOpenChange={(next) => onOpenChange(next)}
			onOpenChangeComplete={(next) => {
				if (!next) {
					releaseFocusAfterClosing();
				}
			}}
		>
			<BaseDialog.Portal>
				<BaseDialog.Backdrop className={styles.backdrop} />

				<BaseDialog.Popup className={styles.popup} initialFocus={input} aria-label={placeholder}>
					<div className={styles.box}>
						<span className={styles.boxIcon}>
							<Icon name="search" size={16} />
						</span>

						<input
							ref={input}
							className={styles.input}
							type="text"
							role="combobox"
							aria-expanded="true"
							aria-controls="command-palette-list"
							aria-activedescendant={items[index] ? `command-${items[index].id}` : undefined}
							aria-label={placeholder}
							placeholder={placeholder}
							value={query}
							spellCheck={false}
							autoComplete="off"
							onChange={(event) => onQueryChange(event.target.value)}
						/>

						<Kbd>Esc</Kbd>
					</div>

					<div className={styles.list} id="command-palette-list" role="listbox">
						{items.length === 0 && <p className={styles.empty}>{emptyText}</p>}

						{items.map((item, at) => (
							<Fragment key={item.id}>
								{showsGroups && item.group && item.group !== items[at - 1]?.group && (
									<div className={styles.groupLabel} role="presentation">
										{item.group}
									</div>
								)}

								<div
									id={`command-${item.id}`}
									ref={
										at === index ? (row) => row?.scrollIntoView({ block: "nearest" }) : undefined
									}
									className={styles.item}
									role="option"
									tabIndex={-1}
									aria-selected={at === index}
									data-active={at === index || undefined}
									onPointerMove={() => {
										if (at !== index) {
											setActive({ query, index: at });
										}
									}}
									onClick={() => onPick(item)}
								>
									<span className={styles.itemIcon}>
										{item.icon && <Icon name={item.icon} size={14} />}
									</span>

									<span className={styles.itemLabel}>{item.label}</span>

									{item.group && !showsGroups && (
										<span className={styles.itemGroup}>{item.group}</span>
									)}

									{item.shortcut && <Kbd>{item.shortcut}</Kbd>}
								</div>
							</Fragment>
						))}
					</div>
				</BaseDialog.Popup>
			</BaseDialog.Portal>
		</BaseDialog.Root>
	);
};
