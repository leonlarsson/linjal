import { formatForDisplay, useHotkeyRegistrations } from "@tanstack/react-hotkeys";

import { useEditor } from "#/editor/store/store";

import { Dialog, Kbd, keysText } from "../kit";

import styles from "./KeysDialog.module.css";

const GROUPS = [
	"Tools",
	"Pixels",
	"Edit",
	"Select",
	"Points",
	"Move",
	"Arrange",
	"Animation",
	"On the canvas",
	"In the layers",
	"In the timeline",
	"View",
	"File",
	"Help",
];

/** What the mouse does with a key held: not hotkeys, so they're listed by hand. */
const WITH_THE_MOUSE: { keys: string; does: string }[] = [
	{ keys: "Space + drag", does: "Pan" },
	{ keys: "Middle-button drag", does: "Pan" },
	{ keys: "Wheel", does: "Zoom" },
	{ keys: "Shift + click", does: "Add to or remove from selection" },
	{ keys: "Shift + drag", does: "Constrain angle or proportions" },
	{ keys: "Alt + drag a shape", does: "Duplicate" },
	{ keys: "Double-click a shape", does: "Edit points" },
	{ keys: "Right-click", does: "Context menu" },
];

/**
 * Help → Keyboard shortcuts: every shortcut that says which group it's in, read from what's
 * registered so the list can't go stale. A control's own keys (the arrows on a slider's handle) say
 * no group: they work on nothing else, and the control itself tells of them.
 */
export const KeysDialog = () => {
	const isOpen = useEditor((s) => s.dialog === "keys");
	const setDialog = useEditor((s) => s.setDialog);
	const registrations = useHotkeyRegistrations();

	const groups = new Map<string, Map<string, string[]>>();

	for (const registration of registrations) {
		const { name, group } = registration.options.meta ?? {};

		if (!name || !group) {
			continue;
		}

		const names = groups.get(group) ?? new Map<string, string[]>();
		const keys = names.get(name) ?? [];
		const shown = formatForDisplay(registration.hotkey);

		if (!keys.includes(shown)) {
			keys.push(shown);
		}

		names.set(name, keys);
		groups.set(group, names);
	}

	const ordered = [...groups.keys()].sort(
		(a, b) => (GROUPS.indexOf(a) + 1 || 99) - (GROUPS.indexOf(b) + 1 || 99),
	);

	return (
		<Dialog
			open={isOpen}
			onOpenChange={(open) => setDialog(open ? "keys" : null)}
			title="Keyboard shortcuts"
			wide
		>
			<div className={styles.columns}>
				{ordered.map((group) => (
					<section key={group} className={styles.group}>
						<h3 className={styles.heading}>{group}</h3>

						{[...(groups.get(group) ?? [])].map(([name, keys]) => (
							<div key={name} className={styles.line}>
								<span className={styles.name}>{name}</span>

								<span className={styles.keys}>
									{keys.map((key, at) => (
										<span
											key={key}
											className={styles.combo}
											data-lone-mark={/^[^A-Za-z0-9]$/.test(keysText(key)) || undefined}
										>
											{at > 0 && <span className={styles.or}>or</span>}

											<Kbd>{key}</Kbd>
										</span>
									))}
								</span>
							</div>
						))}
					</section>
				))}

				<section className={styles.group}>
					<h3 className={styles.heading}>Mouse</h3>

					{WITH_THE_MOUSE.map((entry) => (
						<div key={entry.keys} className={styles.line}>
							<span className={styles.name}>{entry.does}</span>

							<span className={styles.gesture}>{entry.keys}</span>
						</div>
					))}
				</section>
			</div>
		</Dialog>
	);
};
