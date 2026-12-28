import { useEffect, useRef, useState } from "react";

import { announce } from "#/editor/asking/announce";

/** How long a button shows that it did what it does. */
export const DONE_MS = 2000;

/**
 * For a button whose click leaves nothing else to see (copying, saving a file): `markDone()`
 * once it worked, and for a moment `isDone()` is true, which the kit's `Button` and `IconButton`
 * show as a tick (`isDone`). Several buttons share one with a key each: `markDone("png")`,
 * `isDone("png")`. A toast can still say more; the button says it happened where the eye is, and
 * `says` tells a screen reader, which sees no tick, unless a toast does (that's read out).
 */
export const useDone = () => {
	const [doneKey, setDoneKey] = useState<string | null>(null);
	const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
	useEffect(() => () => clearTimeout(timer.current), []);
	const markDone = (key = "", says?: string) => {
		setDoneKey(key);

		if (says) {
			announce(says);
		}

		clearTimeout(timer.current);
		timer.current = setTimeout(() => setDoneKey(null), DONE_MS);
	};

	return { isDone: (key = "") => doneKey === key, markDone };
};
