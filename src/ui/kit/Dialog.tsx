import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { type ReactNode, useRef } from "react";

import { Button } from "./Button";
import { releaseFocusAfterClosing } from "./focus";
import { useDialogDrag } from "./useDialogDrag";

import styles from "./Dialog.module.css";

interface IDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	title: string;
	/** A line under the title. */
	description?: ReactNode;
	/** The dialog's content; it scrolls when it's taller than the window allows. */
	children: ReactNode;
	/** What the button that closes it says: "Done", or "Cancel" beside a main action. */
	closeLabel?: string;
	/**
	 * A main action next to the close button, e.g. Export. It closes the dialog, unless
	 * `keepOpen` (an action whose result shows in the dialog).
	 */
	confirm?: { label: string; onConfirm: () => void; disabled?: boolean; keepOpen?: boolean };
	/** Room for two columns, e.g. settings on the left and a preview on the right. */
	wide?: boolean;
	/**
	 * For a dialog whose settings are previewed on the artwork: nothing dims behind it, and it
	 * opens at the side of the window instead of over the middle.
	 */
	showsArtwork?: boolean;
	/**
	 * Beside the artwork, a column of many settings, as wide as the patterns page's starts: the
	 * pattern dialog, whose fields and pictures are cramped at the narrower width.
	 */
	isColumn?: boolean;
}

/**
 * A modal panel for content that needs more room than a menu: a title bar, a scrolling body
 * and a close button, optionally with a main action beside it. For a yes/no question use
 * `ConfirmDialog`. Escape and a press outside close it; its title bar moves it.
 */
export const Dialog = ({
	open,
	onOpenChange,
	title,
	description,
	children,
	closeLabel,
	confirm,
	wide,
	showsArtwork,
	isColumn,
}: IDialogProps) => {
	const dragHandle = useDialogDrag();
	// Focus starts on the panel itself: no control is ringed before the keyboard is used.
	const popup = useRef<HTMLDivElement>(null);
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
				<BaseDialog.Backdrop className={styles.backdrop} data-clear={showsArtwork || undefined} />

				<BaseDialog.Popup
					ref={popup}
					className={styles.popup}
					data-wide={wide || undefined}
					data-column={(showsArtwork && isColumn) || undefined}
					data-aside={showsArtwork || undefined}
					initialFocus={popup}
					finalFocus={(closeType) => closeType === "keyboard"}
				>
					<BaseDialog.Title className={styles.title} {...dragHandle}>
						{title}
					</BaseDialog.Title>

					{description && (
						<BaseDialog.Description className={styles.description}>
							{description}
						</BaseDialog.Description>
					)}

					<div className={styles.body}>{children}</div>

					<div className={styles.actions}>
						<Button onClick={() => onOpenChange(false)}>
							{closeLabel ?? (confirm ? "Cancel" : "Done")}
						</Button>

						{confirm && (
							<Button
								variant="primary"
								disabled={confirm.disabled}
								onClick={() => {
									confirm.onConfirm();
									if (!confirm.keepOpen) {
										onOpenChange(false);
									}
								}}
							>
								{confirm.label}
							</Button>
						)}
					</div>
				</BaseDialog.Popup>
			</BaseDialog.Portal>
		</BaseDialog.Root>
	);
};
