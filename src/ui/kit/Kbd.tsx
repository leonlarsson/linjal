import type { ReactNode } from "react";

import styles from "./Kbd.module.css";

/** Keys that are written as a symbol by the hotkey library, in words: a lone symbol is hard to read. */
const WORDS: Record<string, string> = {
	"⌦": "Del",
	"⌫": "Backspace",
	"↵": "Enter",
	"␣": "Space",
	"⇥": "Tab",
};

/** "Ctrl+Shift+G" as its keys; a lone "+" is a key itself. */
const keysOf = (combination: string) =>
	combination
		.split(/(?<=.)\+(?=.)/)
		.map((key) => key.trim())
		.filter(Boolean)
		.map((key) => WORDS[key] ?? key);

/** A combination as it's written everywhere: "Ctrl+Shift+G", its symbols in words. */
export const keysText = (combination: string) => keysOf(combination).join("+") || combination;

/** Keys whose names in `aria-keyshortcuts` aren't what's written here. */
const ARIA_KEYS: Record<string, string> = {
	Ctrl: "Control",
	Cmd: "Meta",
	Del: "Delete",
	Esc: "Escape",
	"+": "Plus",
};

/** A combination as `aria-keyshortcuts` takes it: "Control+Shift+G". */
export const ariaKeysOf = (combination: string) =>
	keysOf(combination)
		.map((key) => ARIA_KEYS[key] ?? key)
		.join("+");

/**
 * A keyboard key or a combination, e.g. <Kbd>Enter</Kbd> or <Kbd>Ctrl+K</Kbd>: plain text, a
 * little stronger than the words around it, written the same in menus, tooltips and the guide.
 */
export const Kbd = ({ children }: { children: ReactNode }) => {
	return (
		<kbd className={styles.kbd}>{typeof children === "string" ? keysText(children) : children}</kbd>
	);
};
