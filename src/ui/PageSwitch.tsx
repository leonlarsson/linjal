import { Link } from "@tanstack/react-router";
import type { MouseEvent } from "react";

import { openPatternPage, patternPageAddress } from "#/editor/persistence";

import styles from "./PageSwitch.module.css";

interface IPageSwitchProps {
	/** The page this is, shown pressed in and not a link. */
	current: "editor" | "patterns";
	/** Leaves it out of a narrow window, for a bar that has no room for it there. */
	hidesWhenNarrow?: boolean;
}

/** A plain left click, which the page handles itself; with a key held or another button, the browser's. */
const isPlainClick = (event: MouseEvent) =>
	event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

/**
 * The editor and the patterns page as two halves of one switch, after the app's name in each top
 * bar. The other page is a real link (a new tab, back and forward work); leaving the editor goes
 * through `openPatternPage()`, which keeps what's open first, and lands on the pattern last shown.
 */
export const PageSwitch = ({ current, hidesWhenNarrow = false }: IPageSwitchProps) => (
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
		) : (
			<a
				href={patternPageAddress()}
				className={styles.page}
				onClick={(event) => {
					if (isPlainClick(event)) {
						event.preventDefault();
						void openPatternPage();
					}
				}}
			>
				Patterns
			</a>
		)}
	</nav>
);
