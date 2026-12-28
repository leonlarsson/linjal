import { Tabs as BaseTabs } from "@base-ui/react/tabs";
import { type ReactNode, useEffect, useRef, useState } from "react";

import { Icon, type TIconName } from "./Icon";
import { Tooltip } from "./Tooltip";

import styles from "./Tabs.module.css";

/** About how wide a letter of a tab's label is, and the room a tab needs beside its label, in px. */
const CHARACTER_WIDTH = 6.2;
const TAB_ROOM = 16;

interface ITabsProps<TValue extends string> {
	value: TValue;
	onChange: (value: TValue) => void;
	tabs: {
		value: TValue;
		label: string;
		icon?: TIconName;
		/** Greyed out and can't be opened; `hint` says why, in a tooltip. */
		disabled?: boolean;
		hint?: string;
		/** A dot after the label: something in this tab is set. `markLabel` says what, for screen readers. */
		isMarked?: boolean;
		markLabel?: string;
	}[];
	/**
	 * The tabs share the width equally, instead of each being as wide as its label, and never
	 * scroll sideways: where the words don't all fit (many tabs, a narrow panel) each tab shows
	 * its icon instead, with its name in a tooltip. Give every tab an icon.
	 */
	isSpread?: boolean;
	/** No tab is shown as the open one: what's under the strip is from all of them (a search). */
	showsNoneOpen?: boolean;
	/** One TabPanel per tab; or whatever is shown under the strip. */
	children?: ReactNode;
}

/**
 * A row of tabs over their panels; a line marks the open one. The arrow keys move along
 * the tabs, and Enter or Space opens the one that has focus.
 */
export const Tabs = <TValue extends string>({
	value,
	onChange,
	tabs,
	isSpread = false,
	showsNoneOpen = false,
	children,
}: ITabsProps<TValue>) => {
	// Whether the words fit: each tab needs room for the longest of them.
	const list = useRef<HTMLDivElement>(null);
	const [isCompact, setCompact] = useState(false);
	const longest = Math.max(...tabs.map((tab) => tab.label.length));
	const needed = tabs.length * (longest * CHARACTER_WIDTH + TAB_ROOM);
	useEffect(() => {
		const element = list.current;

		if (!isSpread || !element) {
			return;
		}

		const fit = () => setCompact(element.clientWidth < needed);
		fit();
		const observer = new ResizeObserver(fit);
		observer.observe(element);

		return () => observer.disconnect();
	}, [isSpread, needed]);
	const showsIcons = isSpread && isCompact;

	return (
		<BaseTabs.Root
			className={styles.root}
			value={value}
			onValueChange={(next) => onChange(next as TValue)}
		>
			<BaseTabs.List
				ref={list}
				className={styles.list}
				data-spread={isSpread || undefined}
				data-compact={showsIcons || undefined}
				data-none-open={showsNoneOpen || undefined}
			>
				{tabs.map((tab) => {
					const button = (
						<BaseTabs.Tab
							key={tab.value}
							value={tab.value}
							className={styles.tab}
							disabled={tab.disabled}
						>
							<span className={styles.face}>
								{tab.icon && (!isSpread || showsIcons) && <Icon name={tab.icon} size={14} />}

								<span className={styles.tabLabel}>{tab.label}</span>

								{tab.isMarked && (
									<span className={styles.mark} role="img" aria-label={tab.markLabel ?? "Set"} />
								)}
							</span>
						</BaseTabs.Tab>
					);
					// A greyed tab says why; a tab shown as an icon says its name.
					const said = tab.disabled && tab.hint ? tab.hint : showsIcons ? tab.label : null;

					return said ? (
						<Tooltip key={tab.value} label={said}>
							{button}
						</Tooltip>
					) : (
						button
					);
				})}

				<BaseTabs.Indicator className={styles.indicator} />
			</BaseTabs.List>

			{children}
		</BaseTabs.Root>
	);
};

interface ITabPanelProps {
	/** The tab it belongs to. */
	value: string;
	children: ReactNode;
}

export const TabPanel = ({ value, children }: ITabPanelProps) => {
	return (
		<BaseTabs.Panel value={value} className={styles.panel}>
			{children}
		</BaseTabs.Panel>
	);
};
