import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import type { ReactNode, RefObject } from "react";

import { releaseFocusAfterClosing, useOpener } from "./focus";
import { useCountsAsOpen } from "./openDialogs";

import styles from "./ScreenDialog.module.css";

interface IScreenDialogProps {
	open: boolean;
	onClose: () => void;
	/** Its accessible name: nothing on it says it. */
	label: string;
	/**
	 * What's in it that has the keyboard as it opens.
	 * Keys are listened for there: the dialog itself keeps the arrow keys from the page.
	 */
	content: RefObject<HTMLElement | null>;
	children: ReactNode;
}

/**
 * A dialog that is all of the window, for a picture and the little there is to press on it.
 * Escape closes it, and the page under it stays as it was.
 */
export const ScreenDialog = ({ open, onClose, label, content, children }: IScreenDialogProps) => {
	const finalFocus = useOpener(open);
	useCountsAsOpen(open);

	return (
		<BaseDialog.Root
			open={open}
			onOpenChange={(next) => !next && onClose()}
			onOpenChangeComplete={(next) => !next && releaseFocusAfterClosing()}
		>
			<BaseDialog.Portal>
				<BaseDialog.Popup
					className={styles.screen}
					aria-label={label}
					initialFocus={content}
					finalFocus={finalFocus}
				>
					{children}
				</BaseDialog.Popup>
			</BaseDialog.Portal>
		</BaseDialog.Root>
	);
};
