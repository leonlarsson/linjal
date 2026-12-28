import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { type ReactNode, useEffect, useRef, useState } from "react";

import { Button } from "./Button";
import { focusablesIn, releaseFocusAfterClosing, useOpener } from "./focus";
import type { TIconName } from "./Icon";
import { useCountsAsOpen } from "./openDialogs";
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
	confirm?: {
		label: string;
		onConfirm: () => void;
		disabled?: boolean;
		/** Why it's disabled, where the dialog doesn't already say so. */
		disabledReason?: string;
		keepOpen?: boolean;
	};
	/**
	 * Another way to finish, beside the main action, e.g. Copy as PNG beside Export. It leaves
	 * the dialog open.
	 */
	alternative?: {
		label: string;
		icon?: TIconName;
		onClick: () => void;
		/** Greyed, saying why. */
		disabledReason?: string;
		isDone?: boolean;
		isBusy?: boolean;
	};
	/** At the other end of the footer from the buttons: something quiet that isn't an action of the dialog. */
	aside?: ReactNode;
	/**
	 * A picture that fills the dialog's right half to its edges, beside all the rest (above it on
	 * a phone): a splash, for a screen that's there to be looked at.
	 */
	picture?: ReactNode;
	/** Room for two columns, e.g. settings on the left and a preview on the right. */
	wide?: boolean;
	/**
	 * `window`: nearly all of the window, as large whatever is in it, for a gallery to choose from.
	 * Its content fills it and scrolls by itself, so what's over the scroll (filters) stays put.
	 */
	size?: "window";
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
 * What's between a dialog's title and its buttons, which scrolls when there's more than fits. Words
 * alone hold nothing to go to with Tab, so then it's a stop itself and the arrow keys scroll it.
 */
const DialogBody = ({ label, children }: { label: string; children: ReactNode }) => {
	const body = useRef<HTMLDivElement>(null);
	const [isStop, setStop] = useState(false);
	useEffect(() => {
		const element = body.current;

		if (!element) {
			return;
		}

		const look = () =>
			setStop(
				element.scrollHeight > element.clientHeight &&
					[...element.children].every((child) => focusablesIn(child).length === 0),
			);
		const observer = new ResizeObserver(look);

		for (const box of [element, ...element.children]) {
			observer.observe(box);
		}

		return () => observer.disconnect();
	}, []);

	return (
		<div
			ref={body}
			className={styles.body}
			{...(isStop && { tabIndex: 0, role: "region", "aria-label": label })}
		>
			{children}
		</div>
	);
};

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
	alternative,
	aside,
	picture,
	wide,
	size,
	showsArtwork,
	isColumn,
}: IDialogProps) => {
	const dragHandle = useDialogDrag();
	useCountsAsOpen(open, showsArtwork ? "beside" : "over");
	// Focus starts on the panel itself: no control is ringed before the keyboard is used.
	const popup = useRef<HTMLDivElement>(null);
	const finalFocus = useOpener(open);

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
					data-size={size}
					data-pictured={picture !== undefined || undefined}
					data-column={(showsArtwork && isColumn) || undefined}
					data-aside={showsArtwork || undefined}
					initialFocus={popup}
					finalFocus={finalFocus}
				>
					{picture && <div className={styles.picture}>{picture}</div>}

					<BaseDialog.Title className={styles.title} {...dragHandle}>
						{title}
					</BaseDialog.Title>

					{description && (
						<BaseDialog.Description className={styles.description}>
							{description}
						</BaseDialog.Description>
					)}

					<DialogBody label={title}>{children}</DialogBody>

					<div className={styles.actions}>
						{aside && <div className={styles.footerAside}>{aside}</div>}

						<Button onClick={() => onOpenChange(false)}>
							{closeLabel ?? (confirm ? "Cancel" : "Done")}
						</Button>

						{alternative && (
							<Button
								icon={alternative.icon}
								disabled={alternative.disabledReason !== undefined}
								disabledReason={alternative.disabledReason}
								isDone={alternative.isDone}
								isBusy={alternative.isBusy}
								onClick={alternative.onClick}
							>
								{alternative.label}
							</Button>
						)}

						{confirm && (
							<Button
								variant="primary"
								disabled={confirm.disabled}
								disabledReason={confirm.disabledReason}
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
