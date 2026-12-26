import type { ReactNode } from "react";

import { Button, Icon, Menu, MenuPopup, MenuTrigger } from "../kit";
import { SupportLink } from "../SupportLink";
import { type IUndoButtonsProps, UndoButtons } from "../UndoButtons";

import styles from "./SimpleActions.module.css";

interface ISimpleActionsProps {
	/** Undo and Redo, unless they're in the bar under the picture. */
	undo?: IUndoButtonsProps;
	/** Little room, as on a phone: icons for words, the rest in the menu. */
	isCompact: boolean;
	isCopied: boolean;
	onCopyLink: () => void;
	onOpenInEditor: () => void;
	exportMenu: ReactNode;
	/** Everything else the page can do, as a menu's items. */
	more: ReactNode;
}

/** The simple view's end of the top bar: what's done with a pattern one likes, and a menu of the rest. */
export const SimpleActions = ({
	undo,
	isCompact,
	isCopied,
	onCopyLink,
	onOpenInEditor,
	exportMenu,
	more,
}: ISimpleActionsProps) => (
	<div className={styles.actions}>
		{undo && <UndoButtons {...undo} />}

		<span className={styles.toured} data-tour="share">
			<Button
				variant="ghost"
				icon="link"
				isDone={isCopied}
				isCompact={isCompact}
				onClick={onCopyLink}
			>
				Copy link
			</Button>
		</span>

		{!isCompact && (
			<Button variant="ghost" icon="edit" onClick={onOpenInEditor}>
				Open in editor
			</Button>
		)}

		<SupportLink isCompact={isCompact} />

		<span className={styles.toured} data-tour="save">
			{exportMenu}
		</span>

		<Menu>
			<MenuTrigger iconOnly label="More" tooltip="More">
				<Icon name="more" size={18} />
			</MenuTrigger>

			<MenuPopup align="end">{more}</MenuPopup>
		</Menu>
	</div>
);
