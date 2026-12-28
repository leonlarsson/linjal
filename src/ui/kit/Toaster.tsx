import { Toast } from "@base-ui/react/toast";
import { useSyncExternalStore } from "react";

import { announced, watchAnnounced } from "#/editor/asking/announce";
import { toastManager } from "#/editor/asking/toasts";

import { Button } from "./Button";
import { Icon } from "./Icon";
import { Unseen } from "./Unseen";

import styles from "./Toaster.module.css";

const ToastList = () => {
	const { toasts } = Toast.useToastManager();

	return toasts.map((toast) => (
		<Toast.Root key={toast.id} toast={toast} className={styles.toast}>
			<Toast.Content className={styles.content}>
				{/* A problem or a success shows as an icon as well as a colour; plain news needs none. */}
				{(toast.type === "error" || toast.type === "success") && (
					<span className={styles.kind}>
						<Icon name={toast.type === "error" ? "warning" : "check"} size={14} />
					</span>
				)}

				<div className={styles.text}>
					<Toast.Title className={styles.title} />

					<Toast.Description className={styles.description} />

					{toast.actionProps && (
						<Toast.Action
							render={({ children, ...props }) => (
								<Button {...props} size="sm">
									{children}
								</Button>
							)}
						/>
					)}
				</div>

				<Toast.Close className={styles.close} aria-label="Dismiss">
					<Icon name="close" size={12} />
				</Toast.Close>
			</Toast.Content>
		</Toast.Root>
	));
};

/** What's said to a screen reader and shows elsewhere on screen (see `announce` in editor/asking/announce.ts). */
const Announcer = () => {
	const text = useSyncExternalStore(watchAnnounced, announced, () => "");

	return (
		<div role="status">
			<Unseen>{text}</Unseen>
		</div>
	);
};

/**
 * Shows the app's toast queue (see `notify` in editor/asking/toasts.ts) at the bottom centre, above
 * everything else, and says what `announce()` is given. Render it once, anywhere in the app.
 */
export const Toaster = () => {
	return (
		<Toast.Provider toastManager={toastManager}>
			<Announcer />

			<Toast.Portal>
				<Toast.Viewport className={styles.viewport}>
					<ToastList />
				</Toast.Viewport>
			</Toast.Portal>
		</Toast.Provider>
	);
};
