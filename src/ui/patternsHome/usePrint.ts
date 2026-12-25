import { useHydrated } from "@tanstack/react-router";
import { useEffect, useLayoutEffect, useState, useSyncExternalStore } from "react";

import { noteStartedOn } from "#/editor/handpicked";
import { type IPrint, PRINTS, pictureOfPrint } from "#/editor/prints";
import { readPrintOfVisit } from "#/lib/keptLook";

import { pictureReady } from "./pictureReady";
import { PRINT_SIZES, printFilesOf } from "./pictures";
import type { TInHand } from "./useInHand";
import { wordsOn } from "./walls";

/** Where the browser keeps nothing, for as long as the page is open. */
let ofVisit: IPrint | undefined;

const printById = (id: string | undefined) => PRINTS.find((print) => print.id === id);

/**
 * The print someone with no pattern here is shown: any of them at each visit, and that one for as
 * long as the visit lasts, however often the page is loaded again. The server sends one it picks;
 * only the browser knows of another from before, which is in its place before anything is painted
 * (`lib/keptLook.ts`).
 */
export const usePrint = (sent: string): IPrint => {
	const isInBrowser = useHydrated();
	const inBrowser = () => {
		ofVisit ??= printById(readPrintOfVisit()) ?? printById(sent) ?? PRINTS[0];
		noteStartedOn(ofVisit);
		return ofVisit;
	};
	const [print, setPrint] = useState(() =>
		isInBrowser ? inBrowser() : (printById(sent) ?? PRINTS[0]),
	);
	useLayoutEffect(() => setPrint(inBrowser()), []);
	return print;
};

export interface IHung {
	print: IPrint;
	/** Its files, for a `srcset`. */
	files: string;
	/** The words' color on its wall. */
	ink: string;
}

const hung = new Map<string, IHung>();

export const hang = (print: IPrint): IHung => {
	const known = hung.get(print.id);
	if (known) {
		return known;
	}
	const { colors } = pictureOfPrint(print).settings;
	const made = { print, files: printFilesOf(print), ink: wordsOn(print.wall, colors) };
	hung.set(print.id, made);
	return made;
};

const fetching = new Set<string>();
const fetched = new Set<string>();
const heardBy = new Set<() => void>();

const onFetched = (hear: () => void) => {
	heardBy.add(hear);
	return () => {
		heardBy.delete(hear);
	};
};

/** Fetches a print's picture, once, for the size it hangs in. */
export const fetchPrint = ({ files }: IHung) => {
	if (!fetching.has(files)) {
		fetching.add(files);
		void pictureReady({ sizes: PRINT_SIZES, srcset: files }).then(() => {
			fetched.add(files);
			for (const hear of [...heardBy]) {
				hear();
			}
		});
	}
};

/**
 * Whether a print's picture is still on its way: till it's there, what was on the wall stays, and
 * the wall with it. The one the page begins on is in its place already: the one offered, or the
 * visitor's own from before.
 */
export const useIsComing = (hung: IHung | null, { isKnown, isKept, isReturning }: TInHand) => {
	const files = hung?.files ?? "";
	const isFetched = useSyncExternalStore(
		onFetched,
		() => fetched.has(files),
		() => false,
	);
	const [first, setFirst] = useState<string | null>(null);
	if (isKnown && first === null) {
		setFirst(isReturning ? files : "");
	}
	const isComing = isKept && first !== null && files !== "" && files !== first && !isFetched;
	useEffect(() => {
		if (hung && isComing) {
			fetchPrint(hung);
		}
	}, [files, isComing]);
	return isComing;
};
