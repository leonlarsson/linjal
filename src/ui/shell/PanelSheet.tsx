import { useEffect, useState } from "react";

import { useEditor } from "#/editor/store/store";

import { Inspector } from "../inspector/Inspector";
import { Button } from "../kit";
import { LayersPanel } from "../layers/LayersPanel";
import { Timeline } from "../timeline/Timeline";

import styles from "./AppShell.module.css";

const SHEET_TABS = [
	{ value: "layers", label: "Layers" },
	{ value: "inspector", label: "Inspector" },
	{ value: "timeline", label: "Timeline" },
] as const;

type TSheet = (typeof SHEET_TABS)[number]["value"];

export const PanelSheet = () => {
	const [open, setOpen] = useState<TSheet | null>(null);
	const inspectorQuery = useEditor((s) => s.inspectorQuery);
	useEffect(() => {
		if (inspectorQuery !== "") {
			setOpen("inspector");
		}
	}, [inspectorQuery]);

	return (
		<div className={styles.sheet} data-open={open ?? undefined}>
			<div className={styles.sheetTabs} role="toolbar" aria-label="Panels" data-part="">
				{SHEET_TABS.map((tab) => (
					<Button
						key={tab.value}
						variant={open === tab.value ? "secondary" : "ghost"}
						aria-pressed={open === tab.value}
						onClick={() => setOpen(open === tab.value ? null : tab.value)}
					>
						{tab.label}
					</Button>
				))}
			</div>

			{open && (
				<aside className={styles.sheetBody} aria-label="Open panel">
					{open === "layers" && <LayersPanel />}

					{open === "inspector" && <Inspector />}

					{open === "timeline" && <Timeline />}
				</aside>
			)}
		</div>
	);
};
