import { Link } from "@tanstack/react-router";
import { useSyncExternalStore } from "react";

import { editorAddress } from "#/editor/docInHand";
import { lastPatternLink } from "#/editor/patternInHand";

import { Tooltip } from "./kit";
import { isPlainClick } from "./plainClick";

import styles from "./PageSwitch.module.css";

interface IPageSwitchProps {
	/**
	 * The page this is, shown pressed in and not a link; null on one that's neither. An open document
	 * is within the editor and the generator within the patterns, so there the half is pressed in and
	 * still the way to its start page.
	 */
	current: "editor" | "document" | "patterns" | "generator" | null;
	/**
	 * What going to the patterns page takes, for the editor, which keeps what's open first. It's
	 * handed in, so a page without the editor doesn't load it for this switch.
	 */
	onGoToPatterns?: () => void;
	/** Leaves it out of a narrow window, for a bar that has no room for it there. */
	hidesWhenNarrow?: boolean;
}

const nothingToHear = () => () => {};

/** Where Patterns leads: on with the pattern in hand, or to the start page for who has none yet. */
const usePatternsAddress = () =>
	useSyncExternalStore(
		nothingToHear,
		() => (lastPatternLink() ? "/patterns/editor" : "/patterns"),
		() => "/patterns" as const,
	);

/** Where Editor leads: on with the open document, or to the start page for who has none. */
const useEditorsAddress = () =>
	useSyncExternalStore(nothingToHear, editorAddress, () => "/" as const);

/**
 * The editor and the patterns as two halves of one switch, after the app's name in each top bar.
 * The other page is a real link (a new tab, back and forward work); leaving the editor keeps what's
 * open first (`openPatternPage()`), and lands on the pattern last shown.
 */
export const PageSwitch = ({
	current,
	onGoToPatterns,
	hidesWhenNarrow = false,
}: IPageSwitchProps) => {
	const patterns = usePatternsAddress();
	const editor = useEditorsAddress();
	return (
		<nav
			className={styles.switch}
			aria-label="Pages"
			data-hides-narrow={hidesWhenNarrow || undefined}
		>
			{current === "editor" ? (
				<span className={styles.page} aria-current="page">
					Editor
				</span>
			) : current === "document" ? (
				<Tooltip label="Go to the start page" side="bottom">
					<Link to="/" activeOptions={{ exact: true }} className={styles.page} aria-current="true">
						Editor
					</Link>
				</Tooltip>
			) : (
				<Link to={editor} className={styles.page}>
					Editor
				</Link>
			)}

			{current === "patterns" ? (
				<span className={styles.page} aria-current="page">
					Patterns
				</span>
			) : current === "generator" ? (
				<Tooltip label="Go to the patterns' start page" side="bottom">
					<Link
						to="/patterns"
						activeOptions={{ exact: true }}
						className={styles.page}
						aria-current="true"
					>
						Patterns
					</Link>
				</Tooltip>
			) : !onGoToPatterns ? (
				<Link to={patterns} activeOptions={{ exact: true }} className={styles.page}>
					Patterns
				</Link>
			) : (
				<a
					href={patterns}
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
};
