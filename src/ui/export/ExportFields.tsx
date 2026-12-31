import type { ReactNode, Ref } from "react";

import styles from "./ExportDialog.module.css";

interface IExportFieldsProps {
	/** How much of the file is made, 0 to 1; null while none is. */
	progress: number | null;
	/** What the settings come to, as items of a list. */
	facts: ReactNode;
	settings?: Ref<HTMLDivElement>;
	children: ReactNode;
}

/** What a file is made with, held as it is while it's made, over how far along that is. */
export const ExportFields = ({ progress, facts, settings, children }: IExportFieldsProps) => {
	const isBusy = progress !== null;

	return (
		<div className={styles.fields}>
			<div ref={settings} className={styles.settings} inert={isBusy}>
				{children}
			</div>

			<div
				className={styles.progress}
				role="progressbar"
				aria-label="Export progress"
				aria-valuemin={0}
				aria-valuemax={100}
				aria-valuenow={Math.round((progress ?? 0) * 100)}
				data-busy={isBusy || undefined}
			>
				<div className={styles.progressBar} style={{ width: `${(progress ?? 0) * 100}%` }} />
			</div>

			<ul className={styles.facts}>{facts}</ul>
		</div>
	);
};
