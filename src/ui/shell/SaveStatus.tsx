import { formatForDisplay } from "@tanstack/react-hotkeys";

import { saveDocAs, saveDocToFile } from "#/editor/keeping/savingToFile";
import { useEditor } from "#/editor/store/store";

import { Icon, Menu, MenuGroupLabel, MenuItem, MenuPopup, MenuTrigger } from "../kit";

import styles from "./AppShell.module.css";

/** Where the document's latest changes are: in a file, only in this browser, or nowhere. */
export const SaveStatus = () => {
	const isInFile = useEditor((s) => s.doc === s.docOnFile);
	const isKeptInBrowser = useEditor((s) => s.isKeptInBrowser);
	const fileName = useEditor((s) => s.fileName);
	const setDialog = useEditor((s) => s.setDialog);
	const status = !isKeptInBrowser
		? { label: "Not saved", detail: "Browser storage is full or disabled." }
		: isInFile
			? { label: "Saved", detail: fileName ? `Saved to ${fileName}.` : "No unsaved changes." }
			: {
					label: "Autosaved",
					detail: fileName
						? `Saved in this browser as you work. Save writes to ${fileName}.`
						: "Saved in this browser as you work.",
				};

	// A menu, not a button that saves: a download shouldn't come from clicking a status.
	return (
		<span className={styles.saveStatus} data-warns={!isKeptInBrowser || undefined}>
			<Menu>
				<MenuTrigger>
					{!isKeptInBrowser && <Icon name="warning" size={12} />}

					{/* On a phone only a mark, so the document's name keeps its room. */}
					{isKeptInBrowser && (
						<span className={styles.saveMark}>
							<Icon name="check" size={14} />
						</span>
					)}

					<span className={styles.saveLabel}>{status.label}</span>
				</MenuTrigger>

				<MenuPopup align="end">
					<MenuGroupLabel>{status.detail}</MenuGroupLabel>

					<MenuItem
						label="Save"
						shortcut={formatForDisplay("Mod+S")}
						onClick={() => void saveDocToFile()}
					/>

					<MenuItem
						label="Save as…"
						shortcut={formatForDisplay("Mod+Shift+S")}
						onClick={() => void saveDocAs()}
					/>

					<MenuItem label="All documents…" onClick={() => setDialog("new")} />
				</MenuPopup>
			</Menu>
		</span>
	);
};
