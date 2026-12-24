import { Link } from "@tanstack/react-router";
import type { MouseEvent } from "react";

import styles from "./PageSwitch.module.css";

interface IPageSwitchProps {
	/** The page this is, shown pressed in and not a link; null on one that's neither. */
	current: "editor" | "patterns" | null;
	/**
	 * What going to the patterns page takes, for the editor, which keeps what's open first. It's
	 * handed in, so a page without the editor doesn't load it for this switch.
	 */
	onGoToPatterns?: () => void;
	/** Leaves it out of a narrow window, for a bar that has no room for it there. */
	hidesWhenNarrow?: boolean;
}

/** A plain left click, which the page handles itself; with a key held or another button, the browser's. */
const isPlainClick = (event: MouseEvent) =>
	event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

/**
 * The editor and the patterns page as two halves of one switch, after the app's name in each top
 * bar. The other page is a real link (a new tab, back and forward work); leaving the editor keeps
 * what's open first (`openPatternPage()`), and lands on the pattern last shown.
 */
export const PageSwitch = ({
	current,
	onGoToPatterns,
	hidesWhenNarrow = false,
}: IPageSwitchProps) => (
	<nav
		className={styles.switch}
		aria-label="Pages"
		data-hides-narrow={hidesWhenNarrow || undefined}
	>
		{current === "editor" ? (
			<span className={styles.page} aria-current="page">
				Editor
			</span>
		) : (
			<Link to="/" className={styles.page}>
				Editor
			</Link>
		)}

		{current === "patterns" ? (
			<span className={styles.page} aria-current="page">
				Patterns
			</span>
		) : !onGoToPatterns ? (
			<Link to="/patterns" activeOptions={{ exact: true }} className={styles.page}>
				Patterns
			</Link>
		) : (
			<a
				href="/patterns"
				className={styles.page}
				onClick={(event) => {
					if (isPlainClick(event)) {
						event.preventDefault();
						onGoToPatterns();
					}
				}}
			>
				Patterns
			</a>
		)}
	</nav>
);
