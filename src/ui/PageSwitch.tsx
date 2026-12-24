import { Link } from "@tanstack/react-router";

import { openPatternPage } from "#/editor/persistence";

import { isPlainClick } from "./plainClick";

import styles from "./PageSwitch.module.css";

interface IPageSwitchProps {
	/** The page this is, shown pressed in and not a link. */
	current: "editor" | "patterns";
	/** Leaves it out of a narrow window, for a bar that has no room for it there. */
	hidesWhenNarrow?: boolean;
}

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
				href="/patterns"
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
