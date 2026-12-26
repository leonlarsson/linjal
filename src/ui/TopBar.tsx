import type { ReactNode, Ref } from "react";

import { Brand, type IBrandProps } from "./Brand";

import styles from "./TopBar.module.css";

/**
 * How the bar fits a narrow window (900px and under):
 * - `inline`: everything in one row, the middle giving way first (the editor).
 * - `ends`: as `inline`, and on a phone (600px and under) the lead at the left and the trail
 *   at the right, with no middle (a link preview, whose name moves under the bar); without a
 *   middle at all (the start page) they're at either end in any window.
 * - `stacked`: the trail on a row of its own under the lead (the patterns page's actions), but
 *   on one row still in a window too low for two (a phone held sideways).
 */
export type TTopBarNarrow = "inline" | "ends" | "stacked";

interface ITopBarProps {
	ref?: Ref<HTMLElement>;
	/** Keeps the app's name beside the mark in a narrow window. */
	keepsName?: IBrandProps["keepsName"];
	/** Makes the mark and name the way to the editor, on a page other than the editor's. */
	linksHome?: boolean;
	/** After the mark and name: the pages menu, the menus. */
	lead?: ReactNode;
	/** Between the two ends, in the middle of the window while there's room: a document's name. */
	middle?: ReactNode;
	/** At the right: the page's actions. */
	trail?: ReactNode;
	narrow?: TTopBarNarrow;
	/**
	 * Taller, with larger buttons and more room round them: on every page about patterns, where the
	 * bar holds a few things and the picture is what counts.
	 */
	isRoomy?: boolean;
	/** Only for where the page puts the bar (its grid column and order), never how it looks. */
	className?: string;
}

/**
 * The bar across the top of every page: the mark and the app's name, then what the page puts
 * after it, in the middle and at the right. Every page uses this one, so the bar is the same
 * height, and the mark in the same place, on each: its first row is `--app-row-height` tall.
 */
export const TopBar = ({
	ref,
	keepsName = false,
	linksHome = false,
	lead,
	middle,
	trail,
	narrow = "inline",
	isRoomy = false,
	className,
}: ITopBarProps) => (
	<header
		ref={ref}
		className={className ? `${styles.bar} ${className}` : styles.bar}
		data-part=""
		data-narrow={narrow}
		data-roomy={isRoomy || undefined}
		data-has-middle={middle ? true : undefined}
	>
		<div className={styles.lead}>
			<Brand keepsName={keepsName} linksHome={linksHome} />

			{lead}
		</div>

		{middle || <span className={styles.room} />}

		<div className={styles.trail}>{trail}</div>
	</header>
);
