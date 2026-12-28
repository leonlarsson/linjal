import { useState } from "react";

import { useEditor } from "#/editor/store/store";
import { APP_NAME } from "#/lib/app";

import { Dialog, TabPanel, Tabs } from "../kit";

import { AnimateChapter } from "./chapters/AnimateChapter";
import { DrawChapter } from "./chapters/DrawChapter";
import { ExportChapter } from "./chapters/ExportChapter";
import { IconChapter } from "./chapters/IconChapter";
import { ImportChapter } from "./chapters/ImportChapter";
import { LookChapter } from "./chapters/LookChapter";
import { StartChapter } from "./chapters/StartChapter";

import styles from "./GuideDialog.module.css";

type TChapter = "start" | "draw" | "look" | "animate" | "import" | "export" | "icon";

const CHAPTERS: { value: TChapter; label: string }[] = [
	{ value: "start", label: "Start here" },
	{ value: "draw", label: "Draw" },
	{ value: "look", label: "Fill and style" },
	{ value: "animate", label: "Animate" },
	{ value: "import", label: "Import" },
	{ value: "export", label: "Export" },
	{ value: "icon", label: "Make an icon" },
];

/** Help → Guide: how the editor is used, a chapter at a time. */
export const GuideDialog = () => {
	const isOpen = useEditor((s) => s.dialog === "guide");
	const setDialog = useEditor((s) => s.setDialog);
	const [chapter, setChapter] = useState<TChapter>("start");

	return (
		<Dialog
			open={isOpen}
			onOpenChange={(open) => setDialog(open ? "guide" : null)}
			title={`${APP_NAME} guide`}
			wide
		>
			<Tabs value={chapter} onChange={setChapter} tabs={CHAPTERS}>
				<div className={styles.chapter}>
					<TabPanel value="start">
						<StartChapter />
					</TabPanel>

					<TabPanel value="draw">
						<DrawChapter />
					</TabPanel>

					<TabPanel value="look">
						<LookChapter />
					</TabPanel>

					<TabPanel value="animate">
						<AnimateChapter />
					</TabPanel>

					<TabPanel value="import">
						<ImportChapter />
					</TabPanel>

					<TabPanel value="export">
						<ExportChapter />
					</TabPanel>

					<TabPanel value="icon">
						<IconChapter />
					</TabPanel>
				</div>
			</Tabs>
		</Dialog>
	);
};
