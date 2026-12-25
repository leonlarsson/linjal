import type { ReactNode } from "react";

import { Button, IconButton } from "./Button";
import { Menu, MenuItem, MenuPopup, MenuSeparator, MenuTrigger } from "./Menu";

import styles from "./ZoomControls.module.css";

interface IZoomControlsProps {
	/** How close the view is: 1 is actual size. */
	zoom: number;
	/** The zooms the menu offers, as 1 for actual size. */
	levels: readonly number[];
	onZoomTo: (zoom: number) => void;
	onZoomIn: () => void;
	onZoomOut: () => void;
	onFit: () => void;
	/** Already fitted: Fit is greyed. Left out, it's always offered. */
	isFitted?: boolean;
	/** What fitting fits, in the menu: "Fit picture", "Fit artboard". */
	fitLabel: string;
	/** What else there is to how it's looked at, at the end of the menu: what shows over it. */
	more?: ReactNode;
}

/**
 * The row of zoom controls under a picture: Fit, Zoom out, the zoom as a menu of levels (with
 * Fit and Actual size), and Zoom in. The keys that go with them are the page's to register.
 */
export const ZoomControls = ({
	zoom,
	levels,
	onZoomTo,
	onZoomIn,
	onZoomOut,
	onFit,
	isFitted = false,
	fitLabel,
	more,
}: IZoomControlsProps) => (
	<span className={styles.zoom}>
		<Button variant="ghost" disabled={isFitted} onClick={onFit}>
			Fit
		</Button>

		<IconButton icon="minus" label="Zoom out" onClick={onZoomOut} />

		<Menu>
			<MenuTrigger label={`Zoom, ${Math.round(zoom * 100)}%`}>
				<span className={styles.percent}>{Math.round(zoom * 100)}%</span>
			</MenuTrigger>

			<MenuPopup side="top" align="end">
				{levels.map((level) => (
					<MenuItem key={level} label={`${level * 100}%`} onClick={() => onZoomTo(level)} />
				))}

				<MenuSeparator />

				<MenuItem label={fitLabel} icon="fit" onClick={onFit} />

				<MenuItem label="Actual size" onClick={() => onZoomTo(1)} />

				{more && <MenuSeparator />}

				{more}
			</MenuPopup>
		</Menu>

		<IconButton icon="plus" label="Zoom in" onClick={onZoomIn} />
	</span>
);
