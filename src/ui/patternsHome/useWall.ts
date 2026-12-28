import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import { printFrom } from "#/editor/patterns/handpicked";
import { type IPatternPicture, patternToLink } from "#/editor/patterns/patternLink";
import { readLookOfPattern } from "#/lib/keptLook";

import { MODES } from "./modes";
import { signsPaint } from "./Signs";
import type { TInHand } from "./useInHand";
import type { IHung } from "./usePrint";
import { colorsIn, wallBehind, wordsOn } from "./walls";

/** The page's colors, by the names its styles have for them. */
type TPaint = Record<string, string>;

const paintOf = (wall: string, colors: string[], ink = wordsOn(wall, colors)): TPaint => ({
	"--ground": wall,
	"--ink": ink,
	...(MODES.length > 0 ? signsPaint(colors, wall) : {}),
});

/** For a pattern that takes long to be drawn, on a page that has shown nothing yet: no color it might not be in. */
const UNKNOWN = paintOf("#161617", ["#161617", "#8b8b8f", "#f4f4f5"]);

/** How long a page that knows no colors yet shows nothing, in ms: most patterns are drawn within it. */
const LONGEST_HELD = 400;

/** What tells one pattern's wall from another's: moving the lamp over it doesn't change it. */
const wallKeyOf = ({ grid, settings: { kind, seed, variant, colors } }: IPatternPicture) =>
	grid.enabled ? JSON.stringify(grid) : [kind, seed, variant, ...colors].join();

/** How the pattern someone has had since they came looked the last time it was here. */
export const useLookBefore = ({ isReturning, picture }: TInHand) =>
	useMemo(
		() => (isReturning ? readLookOfPattern(patternToLink(picture)) : null),
		[isReturning, picture],
	);

/**
 * The page's colors for what's in hand: a print's own wall and what goes with it, or those worked
 * out from the picture as it's drawn, with which they come. Until there are any, the last stay; a
 * page that has none yet is held a moment (`isHeld`), so its first are the right ones.
 */
export const useWall = (hand: TInHand, hung: IHung | null, before: TPaint | undefined) => {
	const { picture, isKnown } = hand;
	const key = wallKeyOf(picture);
	const [worked, setWorked] = useState<{ key: string; paint: TPaint } | null>(null);
	const ofPrint = useMemo(
		() => hung && paintOf(hung.print.wall, picture.settings.colors, hung.ink),
		[hung],
	);
	const known = ofPrint ?? (worked?.key === key ? worked.paint : before);
	const last = useRef<TPaint | null>(null);
	useEffect(() => {
		if (known && isKnown) {
			last.current = known;
		}
	}, [known, isKnown]);
	/** Told each picture as it's shown. */
	const onShow = (image: ImageBitmap, shown: IPatternPicture) => {
		const of = wallKeyOf(shown);

		if (worked?.key === of) {
			return;
		}

		if (before && of === key) {
			setWorked({ key: of, paint: before });

			return;
		}

		// A grid is in the colors of all its tiles, which nothing but its picture says.
		const colors = shown.grid.enabled ? colorsIn(image) : shown.settings.colors;
		// A print that's been played with or stretched stays on its own.
		const wall = printFrom(shown)?.wall ?? wallBehind(image, colors);

		if (wall) {
			setWorked({ key: of, paint: paintOf(wall, colors) });
		}
	};
	const [isLate, setLate] = useState(false);
	const paint = known ?? last.current;
	const isHeld = !paint && !isLate;
	useEffect(() => {
		if (isHeld) {
			const wait = window.setTimeout(() => setLate(true), LONGEST_HELD);

			return () => window.clearTimeout(wait);
		}
	}, [isHeld]);
	const shown = paint ?? UNKNOWN;
	const wall = shown["--ground"];
	// Past the page's ends too, where a browser lets it be pulled.
	useLayoutEffect(() => {
		document.body.style.background = isHeld ? "" : wall;

		return () => {
			document.body.style.background = "";
		};
	}, [wall, isHeld]);

	return { paint: shown, isHeld, onShow };
};
