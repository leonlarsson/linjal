import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import { patternToLink } from "#/editor/patternLink";
import type { TPatternSettings } from "#/editor/patterns";
import { readLookOfPattern } from "#/lib/keptLook";

import type { TInHand } from "./useInHand";
import type { IHung } from "./usePrint";
import { likelyWall, wallBehind, wordsOn } from "./walls";

/** What tells one pattern's wall from another's: moving the lamp over it doesn't change it. */
const wallKeyOf = ({ kind, seed, variant, colors }: TPatternSettings) =>
	[kind, seed, variant, ...colors].join();

/** How the pattern someone had when they came looked the last time it was here, while it's still that. */
export const useLookBefore = ({ isReturning, picture }: TInHand) => {
	const found = useMemo(() => {
		const look = isReturning ? readLookOfPattern(patternToLink(picture)) : null;
		return look && { look, of: picture };
	}, [isReturning]);
	return found?.of === picture ? found.look : null;
};

/**
 * The wall behind what's in hand and the words' color on it: a print's own, or one worked out from
 * the picture as it's drawn, with which it comes. Until there is one, the last stays.
 */
export const useWall = (hand: TInHand, hung: IHung | null, wallBefore: string | undefined) => {
	const { settings } = hand.picture;
	const key = wallKeyOf(settings);
	const [worked, setWorked] = useState<{ key: string; wall: string } | null>(null);
	const wall = hung?.print.wall ?? (worked?.key === key ? worked.wall : wallBefore);
	const last = useRef<{ wall: string; colors: string[] } | null>(null);
	useEffect(() => {
		if (wall && hand.isKnown) {
			last.current = { wall, colors: settings.colors };
		}
	}, [wall, hand.isKnown]);
	/** Told each picture as it's shown. */
	const onShow = (image: ImageBitmap, shown: TPatternSettings) => {
		const of = wallKeyOf(shown);
		const found = worked?.key === of ? null : wallBehind(image, shown.colors);
		if (found) {
			setWorked({ key: of, wall: found });
		}
	};
	// The page's colors are those of the print that's seen, so all of it changes at one time.
	const { colors, ...on } = (!wall && last.current) || {
		wall: wall ?? likelyWall(settings.colors),
		colors: settings.colors,
	};
	const ink = useMemo(() => hung?.ink ?? wordsOn(on.wall, colors), [hung, on.wall, colors]);
	// Past the page's ends too, where a browser lets it be pulled.
	useLayoutEffect(() => {
		document.body.style.background = on.wall;
		return () => {
			document.body.style.background = "";
		};
	}, [on.wall]);
	return { wall: on.wall, ink, colors, onShow };
};
