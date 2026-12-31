import { expect, test } from "vitest";

import { ariaKeysOf } from "./Kbd";

test("a shortcut is told to a screen reader in the names it knows, on a Mac too", () => {
	expect(ariaKeysOf("Ctrl+Shift+Z")).toBe("Control+Shift+Z");
	expect(ariaKeysOf("⌘ Z")).toBe("Meta+Z");
	expect(ariaKeysOf("⇧ ⌘ Z")).toBe("Shift+Meta+Z");
	expect(ariaKeysOf("Ctrl++")).toBe("Control+Plus");
	expect(ariaKeysOf("Space")).toBe("Space");
});
