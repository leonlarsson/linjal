import { Tabs as BaseTabs } from "@base-ui/react/tabs";
import { Fragment, type ReactNode, useEffect, useRef, useState } from "react";

import { Icon, type TIconName } from "./Icon";
import { Tooltip } from "./Tooltip";

import styles from "./RailTabs.module.css";

export interface IRailTab {
	value: string;
	label: string;
	icon: TIconName;
	about?: string;
	/** Greyed out and can't be opened, for this reason. */
	disabledReason?: string;
	mark?: string;
}

interface IRailTabsProps {
	label: string;
	value: string;
	onChange: (value: string) => void;
	groups: { id: string; name: string; tabs: IRailTab[] }[];
	isAcross?: boolean;
	/** No tab is shown as the open one: what's beside the strip is from all of them (a search). */
	showsNoneOpen?: boolean;
	children: ReactNode;
}

/** The least room a tab takes down the side, and a line between groups, with the gaps round them, in px. */
const TAB_ROOM = 25;
const DIVIDER_ROOM = 11;

/**
 * Tabs as a strip of icons down a panel's side, in groups: one group for each thing the panel
 * holds settings of. In a panel too low for all of them the strip lies along its top instead, so
 * no tab is ever out of sight. The arrow keys move along them, Enter or Space opens the one with focus.
 */
export const RailTabs = ({
	label,
	value,
	onChange,
	groups,
	isAcross = false,
	showsNoneOpen = false,
	children,
}: IRailTabsProps) => {
	const root = useRef<HTMLDivElement>(null);
	const [isLow, setLow] = useState(false);
	const shown = groups.filter(({ tabs }) => tabs.length > 0);
	const needed =
		shown.reduce((sum, { tabs }) => sum + tabs.length * TAB_ROOM, 0) +
		(shown.length - 1) * DIVIDER_ROOM +
		8;
	useEffect(() => {
		const element = root.current;

		if (!element) {
			return;
		}

		const fit = () => setLow(element.clientHeight < needed);
		fit();
		const observer = new ResizeObserver(fit);
		observer.observe(element);

		return () => observer.disconnect();
	}, [needed]);
	const orientation = isAcross || isLow ? "horizontal" : "vertical";

	return (
		<BaseTabs.Root
			ref={root}
			className={styles.root}
			data-roomy={isAcross || undefined}
			orientation={orientation}
			value={value}
			onValueChange={(next) => onChange(next as string)}
		>
			<BaseTabs.List
				className={styles.rail}
				aria-label={label}
				data-none-open={showsNoneOpen || undefined}
			>
				{shown.map(({ id, name, tabs }, at) => (
					<Fragment key={id}>
						{at > 0 && <span className={styles.divider} aria-hidden="true" />}

						{tabs.map((tab) => (
							<Tooltip
								key={tab.value}
								label={`${name} › ${tab.label}`}
								about={
									tab.disabledReason ??
									([tab.about, tab.mark].filter(Boolean).join(" · ") || undefined)
								}
								side={orientation === "vertical" ? "left" : "top"}
							>
								<BaseTabs.Tab
									value={tab.value}
									className={styles.tab}
									aria-label={`${name}: ${tab.label}`}
									disabled={tab.disabledReason !== undefined}
								>
									<Icon name={tab.icon} size={16} />

									{tab.mark && <span className={styles.mark} role="img" aria-label={tab.mark} />}
								</BaseTabs.Tab>
							</Tooltip>
						))}
					</Fragment>
				))}
			</BaseTabs.List>

			<div className={styles.content}>{children}</div>
		</BaseTabs.Root>
	);
};
