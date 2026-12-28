import { useHotkeys } from "@tanstack/react-hotkeys";
import { useHydrated } from "@tanstack/react-router";
import { useLayoutEffect, useState } from "react";

import { patternKindOf } from "#/doc/patterns/kinds/kinds";
import type { IColorSet } from "#/doc/patterns/kinds/kindTypes";
import { unlessTyping } from "#/editor/asking/typing";
import { pressed } from "#/editor/patterns/handpicked";
import { patternInHand } from "#/editor/patterns/patternInHand";
import type { IPatternPicture } from "#/editor/patterns/patternLink";
import {
	colorsShownIn,
	homeColorSets,
	keyApartFromColors,
	ownColorsOf,
	withColorSet,
} from "#/editor/patterns/patternsHome";
import { pageHistory, startHistory } from "#/editor/patterns/pictureHistory";
import type { TSheet } from "#/editor/patterns/prints";

import { generatorLinkTo } from "../patterns/generatorLink";
import { usePatternKept } from "../patterns/usePatternKept";
import { usePictureHistory } from "../patterns/usePictureHistory";

import { stretchOf } from "./stretched";

const throwOf = ({ settings: { kind, seed, variant } }: IPatternPicture) =>
	[kind, seed, variant].join();

/**
 * The pattern the start page has on its wall, and what can be done to it there: the visitor's own
 * where they have one in hand, and otherwise the one offered, theirs from the first press. The
 * server sends the offered one; whether there's another is known in the browser.
 */
export const useInHand = (offered: IPatternPicture, sheet: TSheet) => {
	const isInBrowser = useHydrated();
	const [inHand, setInHand] = useState(() => (isInBrowser ? patternInHand(offered) : null));
	const [isKnown, setKnown] = useState(isInBrowser);
	const [isKept, setKept] = useState(inHand !== null);
	const { picture, setPicture, undoneTo, undo, redo, past, future, goOnFrom } = usePictureHistory(
		inHand?.history ?? startHistory(offered),
		isKept ? pageHistory : undefined,
	);
	useLayoutEffect(() => {
		if (isKnown) {
			return;
		}

		const found = patternInHand(offered);

		if (found) {
			goOnFrom(found.history);
			setInHand(found);
			setKept(true);
		}

		setKnown(true);
	}, []);
	// Only the browser may know which one is offered (`usePrint.ts`): then it's that from there on.
	const [startedOn, setStartedOn] = useState(offered);

	if (startedOn !== offered) {
		setStartedOn(offered);

		if (!isKept) {
			goOnFrom(startHistory(offered));
		}
	}

	usePatternKept({ past, picture, future, linked: inHand?.linked ?? null, isKept });

	const shownColors = colorsShownIn(picture);
	const isOffered = keyApartFromColors(picture) === keyApartFromColors(offered);
	const isAsOffered = isOffered && shownColors.join() === offered.settings.colors.join();

	const pattern = isKnown ? keyApartFromColors(picture) : "";
	const [own, setOwn] = useState(() => ({ pattern, colors: ownColorsOf(picture, past) }));
	const { colors } = own.pattern === pattern ? own : { colors: ownColorsOf(picture, past) };

	if (own.pattern !== pattern) {
		setOwn({ pattern, colors });
	}

	const sets = homeColorSets(picture.settings, colors);

	const change = (next: IPatternPicture) => {
		setKept(true);
		setPicture(next);
	};
	const undoKey = unlessTyping(undo);
	const redoKey = unlessTyping(redo);
	useHotkeys([
		{ hotkey: "Mod+Z", ...undoKey, options: { ...undoKey.options, meta: { name: "Undo" } } },
		{ hotkey: "Mod+Shift+Z", ...redoKey, options: { ...redoKey.options, meta: { name: "Redo" } } },
		{ hotkey: "Mod+Y", ...redoKey, options: { ...redoKey.options, meta: { name: "Redo" } } },
	]);

	return {
		picture,
		offered,
		change,
		pick: (set: IColorSet) => change(withColorSet(picture, set)),
		/** One that's been stretched narrow takes the prints that are composed for that. */
		randomize: () =>
			change(
				pressed(picture, stretchOf(picture) && picture.width < picture.height ? "upright" : sheet),
			),
		sets,
		shownColors,
		isKnown,
		/** Nothing has been pressed: it's the offered one, with its ready-made picture. */
		isAsOffered: isAsOffered || !isKnown,
		/** They had a pattern when they came. */
		isReturning: inHand !== null,
		/** It's still that one, whatever was changed of it here: a hand passing over it leaves it as it is. */
		isFromBefore: inHand !== null && throwOf(inHand.history.picture) === throwOf(picture),
		/** It's the visitor's own: there from before, or made so here. */
		isKept,
		name: picture.grid.enabled ? "Grid" : patternKindOf(picture.settings.kind).name,
		link: isKept
			? {
					to: "/patterns/generator" as const,
					state: { isNewHere: inHand === null },
					activeOptions: { exact: true },
				}
			: generatorLinkTo(offered),
		canUndo: !!undoneTo,
		undo,
	};
};

export type TInHand = ReturnType<typeof useInHand>;
