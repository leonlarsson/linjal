import type { ReactNode } from "react";

import { ResizeHandle, Unseen } from "#/ui/kit";

import { SIDE_WIDTHS } from "./sideWidth";

import styles from "../PatternPage.module.css";

interface ISettingsColumnProps {
	width: number;
	onResize: (width: number) => void;
	children: ReactNode;
}

/** The column of settings beside the picture, dragged wider or narrower at its edge. */
export const SettingsColumn = ({ width, onResize, children }: ISettingsColumnProps) => (
	<aside className={styles.side}>
		<ResizeHandle
			label="Resize settings"
			edge="right"
			value={width}
			min={SIDE_WIDTHS.min}
			max={SIDE_WIDTHS.max}
			onChange={onResize}
			onReset={() => onResize(SIDE_WIDTHS.start)}
		/>

		<Unseen as="h2">Settings</Unseen>

		<div className={styles.settings}>{children}</div>
	</aside>
);
