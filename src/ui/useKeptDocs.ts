import { useEffect, useState } from "react";

import { hasKeptDocs, type IKeptDoc, keptDocs, keptDocsNow } from "#/editor/persistence";

/**
 * The documents kept in this browser, read whenever they show: the list is whatever it holds now.
 * It begins with what's known at once, so nothing has to wait for it.
 */
export const useKeptDocs = (isShown = true) => {
	/** Null until it's known. */
	const [kept, setKept] = useState<IKeptDoc[] | null>(() => {
		const known = keptDocsNow();
		return known.length > 0 ? known : null;
	});
	/** Whether there are any, known before the list is the first time; null for the moment that takes. */
	const [hasAny, setHasAny] = useState<boolean | null>(kept && true);
	const read = async () => {
		const all = await keptDocs();
		setKept(all);
		setHasAny(all.length > 0);
	};
	useEffect(() => {
		if (isShown) {
			void hasKeptDocs().then((has) => setHasAny((known) => known ?? has));
			void read();
		}
	}, [isShown]);
	return { kept, hasAny, read };
};
