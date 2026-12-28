import { Menu as BaseMenu } from "@base-ui/react/menu";
import { Menubar } from "@base-ui/react/menubar";
import { createContext, type ReactNode, use } from "react";

import { releaseFocusAfterClosing } from "./focus";
import { Icon } from "./Icon";
import { MenuPopup, SubMenu } from "./Menu";

import styles from "./MenuBar.module.css";

/** Whether the bar's menus are folded into one: each is then a submenu of it. */
const FoldedContext = createContext(false);

interface IMenuBarProps {
	children: ReactNode;
	/** Where there's no room for a row of menus: one button opens them all, each as a submenu. */
	isFolded?: boolean;
}

/**
 * The app's menu bar (File, Edit, Select…). A click opens a menu; while one is open, moving
 * onto a neighbour switches to it, and the left and right arrow keys do the same.
 */
export const MenuBar = ({ children, isFolded }: IMenuBarProps) => {
	if (isFolded) {
		return (
			<FoldedContext value={true}>
				<BaseMenu.Root
					onOpenChangeComplete={(open) => {
						if (!open) {
							releaseFocusAfterClosing();
						}
					}}
				>
					<BaseMenu.Trigger className={styles.trigger} aria-label="Menu">
						<Icon name="menu" size={16} />
					</BaseMenu.Trigger>

					<MenuPopup sideOffset={3}>{children}</MenuPopup>
				</BaseMenu.Root>
			</FoldedContext>
		);
	}

	return <Menubar className={styles.bar}>{children}</Menubar>;
};

interface IMenuBarMenuProps {
	/** The word in the bar, e.g. "File". */
	label: string;
	/** MenuItem, SubMenu, MenuSeparator and the other menu parts. */
	children: ReactNode;
}

/** One menu of a MenuBar. */
export const MenuBarMenu = ({ label, children }: IMenuBarMenuProps) => {
	const isFolded = use(FoldedContext);

	if (isFolded) {
		return <SubMenu label={label}>{children}</SubMenu>;
	}

	return (
		<BaseMenu.Root
			onOpenChangeComplete={(open) => {
				if (!open) {
					releaseFocusAfterClosing();
				}
			}}
		>
			<BaseMenu.Trigger className={styles.trigger}>{label}</BaseMenu.Trigger>

			<MenuPopup sideOffset={3}>{children}</MenuPopup>
		</BaseMenu.Root>
	);
};
