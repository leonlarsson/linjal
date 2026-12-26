import { Toast } from "@base-ui/react/toast";

/**
 * One toast queue for the whole app. Code anywhere, including outside React (file actions,
 * commands, shortcuts), calls `notify`; `<Toaster />` in the UI shows the queue. Use it
 * instead of `window.alert`.
 */
export const toastManager = Toast.createToastManager();

export type TToastType = "info" | "success" | "error";

/** Something to do about what a toast says: a button in it. */
export interface IToastAction {
	label: string;
	onClick: () => void;
}

/** Errors, and toasts with something to do in them, stay up twice as long: there's more to read. */
export const notify = (
	title: string,
	description?: string,
	type: TToastType = "info",
	action?: IToastAction,
	/** What it's about: another about the same takes its place. Unless said, one that says the same. */
	about: string = title,
) => {
	const id = toastManager.add({
		id: about,
		title,
		description,
		type,
		timeout: type === "error" || action ? 8000 : 4000,
		...(action && {
			actionProps: {
				children: action.label,
				onClick: () => {
					toastManager.close(id);
					action.onClick();
				},
			},
		}),
	});
};

/** What a stroke came to, when it isn't what was meant: only the last one's stays up, however many are made. */
export const notifyOfStroke = (title: string, description?: string) =>
	notify(title, description, "info", undefined, "stroke");

/** A stroke came to something: what the one before didn't is no news any more. */
export const forgetStrokeNote = () => toastManager.close("stroke");

/** A link was opened that holds nothing that can be read; what's in hand stays. */
export const notifyUnreadableLink = (what: "pattern" | "print" | "picture") =>
	notify(
		`There's no ${what} in that link`,
		"Part of it may be missing. Ask for it again, or copy all of it.",
		"error",
	);
