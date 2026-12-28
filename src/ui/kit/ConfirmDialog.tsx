import { AlertDialog } from "@base-ui/react/alert-dialog";
import { type ReactNode, useEffect, useState } from "react";

import { Button } from "./Button";
import { releaseFocusAfterClosing } from "./focus";
import { useCountsAsOpen } from "./openDialogs";
import { useDialogDrag } from "./useDialogDrag";

import styles from "./Dialog.module.css";

interface IConfirmDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	/** The question, e.g. "Replace this drawing?". */
	title: string;
	/** What saying yes does, in a line or two. */
	description?: ReactNode;
	confirmLabel: string;
	onConfirm: () => void;
	/** The confirm button warns in red: the action deletes or replaces something. */
	danger?: boolean;
	/** What the button that closes it without acting says; "Cancel" by default. */
	cancelLabel?: string;
	/**
	 * The confirm button can't be pressed until this many seconds have gone by, counted down in
	 * its label: for what destroys a lot, so a second click in a row never answers.
	 */
	confirmDelaySeconds?: number;
}

/**
 * A modal yes/no question. Use it instead of `window.confirm`. Cancel and Escape close it
 * without acting (a press outside doesn't, so a stray click never answers); its title bar moves it.
 */
export const ConfirmDialog = ({
	open,
	onOpenChange,
	title,
	description,
	confirmLabel,
	onConfirm,
	danger,
	cancelLabel = "Cancel",
	confirmDelaySeconds = 0,
}: IConfirmDialogProps) => {
	const dragHandle = useDialogDrag();
	useCountsAsOpen(open);
	const [secondsLeft, setSecondsLeft] = useState(confirmDelaySeconds);
	// The count starts over each time a question is asked: the title tells one from the next.
	useEffect(() => {
		setSecondsLeft(open ? confirmDelaySeconds : 0);

		if (!open || confirmDelaySeconds <= 0) {
			return;
		}

		const timer = window.setInterval(() => setSecondsLeft((left) => Math.max(left - 1, 0)), 1000);

		return () => window.clearInterval(timer);
	}, [open, title, confirmDelaySeconds]);
	const isWaiting = open && secondsLeft > 0;

	return (
		<AlertDialog.Root
			open={open}
			onOpenChange={(next) => onOpenChange(next)}
			onOpenChangeComplete={(next) => {
				if (!next) {
					releaseFocusAfterClosing();
				}
			}}
		>
			<AlertDialog.Portal>
				<AlertDialog.Backdrop className={styles.backdrop} />

				<AlertDialog.Popup
					className={styles.popup}
					data-question=""
					finalFocus={(closeType) => closeType === "keyboard"}
				>
					<AlertDialog.Title className={styles.title} {...dragHandle}>
						{title}
					</AlertDialog.Title>

					{description && (
						<AlertDialog.Description className={styles.description}>
							{description}
						</AlertDialog.Description>
					)}

					<div className={styles.actions}>
						<Button onClick={() => onOpenChange(false)}>{cancelLabel}</Button>

						<Button
							variant={danger ? "danger" : "primary"}
							disabled={isWaiting}
							onClick={() => {
								onConfirm();
								onOpenChange(false);
							}}
						>
							{confirmDelaySeconds > 0 ? (
								// The label with its count is always laid out, so the button keeps one width
								// from the first second to the last.
								<span className={styles.counted}>
									<span aria-hidden="true">{`${confirmLabel} (${confirmDelaySeconds})`}</span>

									<span>{isWaiting ? `${confirmLabel} (${secondsLeft})` : confirmLabel}</span>
								</span>
							) : (
								confirmLabel
							)}
						</Button>
					</div>
				</AlertDialog.Popup>
			</AlertDialog.Portal>
		</AlertDialog.Root>
	);
};
