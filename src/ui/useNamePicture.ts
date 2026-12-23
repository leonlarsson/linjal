import { useEffect, useMemo, useState } from "react";

import { type INamePicture, pictureNow, pictureOf } from "#/editor/names/make";
import type { INameAsked } from "#/editor/names/plan";
import { notify } from "#/editor/toasts";

/**
 * A word's picture as it's asked for: at once where the letters are here already, else once
 * they've been fetched, the one before staying until then.
 */
export const useNamePicture = (asked: INameAsked): INamePicture | null => {
	const now = useMemo(() => pictureNow(asked), [asked]);
	const [fetched, setFetched] = useState<INamePicture | null>(now);
	useEffect(() => {
		if (now) {
			setFetched(now);
			return;
		}
		let isCurrent = true;
		pictureOf(asked)
			.then((picture) => isCurrent && setFetched(picture))
			.catch(
				() =>
					isCurrent &&
					notify("Couldn't get the letters", "Check your connection and type again.", "error"),
			);
		return () => {
			isCurrent = false;
		};
	}, [asked, now]);
	return now ?? fetched;
};
