import { useHydrated } from "@tanstack/react-router";
import type { ReactNode } from "react";

import styles from "./Kbd.module.css";

const WORDS: Record<string, string> = {
	"⌦": "Del",
	"⌫": "Backspace",
	"↵": "Enter",
	"␣": "Space",
	"⇥": "Tab",
};

const keysOf = (combination: string) =>
	combination
		.split(/(?<=.)\+(?=.)/)
		.map((key) => key.trim())
		.filter(Boolean)
		.map((key) => WORDS[key] ?? key);

/** A combination as it's written everywhere: "Ctrl+Shift+G", its symbols in words. */
export const keysText = (combination: string) => keysOf(combination).join("+") || combination;

/** Keys whose names in `aria-keyshortcuts` aren't what's written here, a Mac's signs among them. */
const ARIA_KEYS: Record<string, string> = {
	Ctrl: "Control",
	Cmd: "Meta",
	"⌃": "Control",
	"⌥": "Alt",
	"⇧": "Shift",
	"⌘": "Meta",
	Del: "Delete",
	Esc: "Escape",
	"+": "Plus",
};

/** A combination as `aria-keyshortcuts` takes it: "Control+Shift+G", or "Meta+Z" from a Mac's "⌘ Z". */
export const ariaKeysOf = (combination: string) =>
	combination
		.split(/(?<=\S)\s+(?=\S)/)
		.flatMap(keysOf)
		.map((key) => ARIA_KEYS[key] ?? key)
		.join("+");

/** The same for a button, once the page runs: the server can't know whose keyboard it is. */
export const useAriaKeys = (combination: string | undefined) => {
	const isHydrated = useHydrated();

	return isHydrated && combination ? ariaKeysOf(combination) : undefined;
};

/** A keyboard key or a combination, e.g. <Kbd>Enter</Kbd> or <Kbd>Ctrl+K</Kbd>. */
export const Kbd = ({ children }: { children: ReactNode }) => {
	return (
		<kbd className={styles.kbd}>{typeof children === "string" ? keysText(children) : children}</kbd>
	);
};
