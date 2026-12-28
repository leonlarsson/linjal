import { formatForDisplay } from "@tanstack/react-hotkeys";
import { useRef, useState } from "react";

import { openPatternPage } from "#/editor/keeping/patternsPlace";
import { useEditor } from "#/editor/store/store";

import { Button, IconButton, InlineText, Tooltip } from "../kit";

import { AppMenuBar } from "./AppMenuBar";
import { PageMenu } from "./PageMenu";
import { SaveStatus } from "./SaveStatus";
import { SupportLink } from "./SupportLink";
import { TopBar } from "./TopBar";
import { UndoButtons } from "./UndoButtons";
import { useFoldsToFit } from "./useFoldsToFit";
import { useNarrowLayout } from "./useMediaQuery";

import styles from "./AppShell.module.css";

export const EditorBar = () => {
	const name = useEditor((s) => s.doc.name);
	const commit = useEditor((s) => s.commit);
	const [isRenaming, setRenaming] = useState(false);
	const canUndo = useEditor((s) => s.past.length > 0);
	const canRedo = useEditor((s) => s.future.length > 0);
	const undo = useEditor((s) => s.undo);
	const redo = useEditor((s) => s.redo);
	const setDialog = useEditor((s) => s.setDialog);
	const isNarrow = useNarrowLayout();
	const bar = useRef<HTMLElement>(null);
	const folds = useFoldsToFit(bar, 2);
	const isTight = isNarrow || folds >= 2;

	return (
		<TopBar
			ref={bar}
			linksHome
			lead={
				<>
					{!isTight && (
						<PageMenu at="document" onGoToPatterns={(to) => void openPatternPage({ to })} />
					)}

					<div className={styles.menus}>
						<AppMenuBar isFolded={isNarrow || folds >= 1} />
					</div>
				</>
			}
			middle={
				<h1 className={styles.docName}>
					{isRenaming ? (
						<span className={styles.docNameBox}>
							<InlineText
								label="Document name"
								value={name}
								startsFocused
								onChange={(next) =>
									commit(
										(doc) => {
											doc.name = next.trim() || doc.name;
										},
										{ coalesce: "document-name" },
									)
								}
								onDone={() => setRenaming(false)}
							/>
						</span>
					) : (
						<Tooltip label="Rename document">
							<button
								type="button"
								className={styles.docNameButton}
								onClick={() => setRenaming(true)}
							>
								{name}
							</button>
						</Tooltip>
					)}
				</h1>
			}
			trail={
				<>
					<SaveStatus />

					<SupportLink isCompact={isTight} />

					<span className={styles.rule} />

					<IconButton
						icon="search"
						label="Search commands"
						shortcut={formatForDisplay("Mod+K")}
						onClick={() => setDialog("commands")}
					/>

					<UndoButtons canUndo={canUndo} canRedo={canRedo} onUndo={undo} onRedo={redo} />

					<span className={styles.rule} />

					{isTight ? (
						<IconButton icon="download" label="Export" onClick={() => setDialog("export")} />
					) : (
						<Button variant="secondary" icon="download" onClick={() => setDialog("export")}>
							Export
						</Button>
					)}
				</>
			}
		/>
	);
};
