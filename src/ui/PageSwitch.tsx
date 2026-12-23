import { Link } from "@tanstack/react-router";
import type { MouseEvent } from "react";

import { openNamePage, openPatternPage } from "#/editor/persistence";

import styles from "./PageSwitch.module.css";

type TPage = "editor" | "patterns" | "names";

interface IPageSwitchProps {
	/** The page this is, shown pressed in and not a link. */
	current: TPage;
	/** Leaves it out of a narrow window, for a bar that has no room for it there. */
	hidesWhenNarrow?: boolean;
}

const PAGES = [
	{ id: "editor", name: "Editor", address: "/", leaveFor: null },
	{ id: "patterns", name: "Patterns", address: "/patterns", leaveFor: openPatternPage },
	{ id: "names", name: "Names", address: "/name", leaveFor: openNamePage },
] as const;

/** A plain left click, which the page handles itself; with a key held or another button, the browser's. */
const isPlainClick = (event: MouseEvent) =>
	event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

/**
 * The app's pages as the parts of one switch, after the app's name in each top bar. The others are
 * real links (a new tab, back and forward work); leaving the editor goes through
 * `openPatternPage()` and its like, which keep what's open first.
 */
export const PageSwitch = ({ current, hidesWhenNarrow = false }: IPageSwitchProps) => (
	<nav
		className={styles.switch}
		aria-label="Pages"
		data-hides-narrow={hidesWhenNarrow || undefined}
	>
		{PAGES.map(({ id, name, address, leaveFor }) =>
			id === current ? (
				<span key={id} className={styles.page} aria-current="page">
					{name}
				</span>
			) : (
				<Link
					key={id}
					to={address}
					className={styles.page}
					onClick={(event) => {
						if (current === "editor" && leaveFor && isPlainClick(event)) {
							event.preventDefault();
							void leaveFor();
						}
					}}
				>
					{name}
				</Link>
			),
		)}
	</nav>
);
