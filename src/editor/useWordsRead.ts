import { useEffect, useRef, useState } from "react";

import type { TPatternWord } from "#/doc/schema";

import { notify } from "./toasts";
import { areWordsReady, readWords } from "./wordLetters";

/**
 * Whether the words on these patterns can be drawn: false while their font is read, which this
 * starts. One that can't be had is said once, and the patterns are then drawn without the words.
 */
export const useWordsRead = (patterns: { words?: TPatternWord[] }[]): boolean => {
	const [, setReads] = useState(0);
	const hasFailed = useRef(false);
	const isReady = areWordsReady(patterns);
	const latest = useRef(patterns);
	latest.current = patterns;
	const wanted = isReady
		? ""
		: JSON.stringify(patterns.map(({ words = [] }) => words.map((one) => [one.fontId, one.text])));
	useEffect(() => {
		if (wanted === "") {
			return;
		}
		let isCurrent = true;
		readWords(latest.current)
			.then(() => {
				hasFailed.current = false;
			})
			.catch(() => {
				if (isCurrent && !hasFailed.current) {
					hasFailed.current = true;
					notify("Couldn't get the letters", "Check your connection and type again.", "error");
				}
			})
			.finally(() => isCurrent && setReads((count) => count + 1));
		return () => {
			isCurrent = false;
		};
	}, [wanted]);
	return isReady || hasFailed.current;
};
