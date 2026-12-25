import { Link } from "@tanstack/react-router";

import { APP_NAME } from "#/lib/app";

import { Tooltip } from "./kit";

import styles from "./Brand.module.css";

/** The app's mark: three points joined by lines, one of them a dot. */
const Mark = () => (
	<svg className={styles.mark} viewBox="0 0 20 20" aria-hidden="true">
		<path d="M3.5 15.5 L9 4.5 L16.5 12 Z" />

		<circle cx="3.5" cy="15.5" r="2" />

		<circle cx="9" cy="4.5" r="2" />

		<circle cx="16.5" cy="12" r="2" />
	</svg>
);

export interface IBrandProps {
	/**
	 * Keeps the name beside the mark in a narrow window, where it's otherwise the mark alone:
	 * `unlessTiny` says that on the smallest phones there's no room for it.
	 */
	keepsName?: boolean | "unlessTiny";
	/** Makes it the way to the editor, where the page is another than the editor's. */
	linksToEditor?: boolean;
}

/** The mark and the app's name, at the left of every page's top bar, the same on each. */
export const Brand = ({ keepsName = false, linksToEditor = false }: IBrandProps) => {
	const inside = (
		<>
			<Mark />

			<span className={styles.name}>{APP_NAME}</span>
		</>
	);
	if (!linksToEditor) {
		return (
			<div className={styles.brand} data-keeps-name={keepsName || undefined}>
				{inside}
			</div>
		);
	}
	return (
		<Tooltip label="Go to the editor" side="bottom">
			<Link to="/" className={styles.brand} data-keeps-name={keepsName || undefined}>
				{inside}
			</Link>
		</Tooltip>
	);
};
