import { mountainMap } from "./patternPixelMountains";
import { LAND, OWN_LAND_FROM, rampsOf, SKY } from "./patternPixelScreen";
import {
	drawBare,
	drawBird,
	drawCabin,
	drawCactus,
	drawFlat,
	drawLeafy,
	drawLighthouse,
	drawPalm,
	drawPine,
	drawPuffy,
	drawRowing,
	drawSail,
	type TInk,
	type TPut,
} from "./patternPixelSprites";
import type { TLandStyle, TPixelThing } from "./patternPixelThings";

/** Small pictures of what's in a Pixel land, by the same recipes, for the list of its things. */

export const ICON_WIDTH = 28;
export const ICON_HEIGHT = 16;

const TREE_OF: Record<TLandStyle, TPixelThing["look"]> = {
	lake: "pine",
	islands: "palm",
	desert: "cactus",
	forest: "pine",
	city: "leafy",
};

const MOUNTAIN_INKS: TInk[] = ["base", "base", "lit", "dark", "snow", "snowDim"];

/** The pixels of a thing's picture, as a path for each color it has, and the sky behind it. */
export const iconOfThing = (
	{ sort, look, isFlipped }: Pick<TPixelThing, "sort" | "look" | "isFlipped">,
	style: TLandStyle,
	colors: string[],
): { sky: string; paths: { color: string; path: string }[] } => {
	const { ramps } = rampsOf(colors);
	const hasOwnLand = colors.length >= OWN_LAND_FROM;
	const at = (ramp: number[], share: number) => colors[ramp[Math.round(share * (ramp.length - 1))]];
	const color: Record<TInk, string> = {
		dark: at(ramps[LAND], 0),
		base: at(ramps[LAND], hasOwnLand ? 0.4 : 0),
		lit: at(ramps[LAND], hasOwnLand ? 0.75 : 0.3),
		snow: at(ramps[SKY], 1),
		snowDim: at(ramps[SKY], 0.75),
		lamp: at(ramps[SKY], 1),
		pale: at(ramps[SKY], 1),
		paleDim: at(ramps[SKY], 0.75),
	};
	const pixels = new Map<number, TInk>();
	const put: TPut = (x, y, ink) => {
		const column = ICON_WIDTH / 2 + Math.round(isFlipped ? -x : x);
		const row = ICON_HEIGHT - 2 - Math.round(y);
		if (column >= 0 && row >= 0 && column < ICON_WIDTH && row < ICON_HEIGHT) {
			pixels.set(row * ICON_WIDTH + column, ink);
		}
	};
	const sprite = { tall: 13, seed: 3, light: -1, snow: 0 };
	/** What's in the sky, in the middle of the picture. */
	const inSky: TPut = (x, y, ink) => put(x, y + 6, ink);
	if (sort === "sun" || sort === "moon") {
		const isCrescent = look === "crescent" || (look === "auto" && sort === "moon");
		for (let y = -5; y <= 5; y++) {
			for (let x = -5; x <= 5; x++) {
				const isCut = isCrescent && Math.hypot(x + 3, y - 1) < 5;
				const isBar = look === "striped" && y < 0 && y % 2 !== 0;
				if (Math.hypot(x, y) < 5.4 && !isCut && !isBar) {
					inSky(x, y, "pale");
				}
			}
		}
	} else if (sort === "cloud") {
		const ink: Partial<Record<TInk, TInk>> = { lit: "pale", base: "paleDim", dark: "paleDim" };
		const draw = look === "flat" ? drawFlat : drawPuffy;
		draw((x, y, own) => put(x, y + 3, ink[own] ?? own), { wide: 20, seed: 5, light: -1 });
	} else if (sort === "birds") {
		[
			[0, 3, 0],
			[-8, 0, 2],
			[8, -1, 0],
		].forEach(([x, y, beat]) => {
			drawBird((dx, dy, ink) => inSky(x + dx, y + dy, ink), { wide: 6, beat });
		});
	} else if (sort === "peak" || look === "rocky" || look === "round") {
		const kind = look === "round" || look === "mesa" ? look : "rocky";
		const { from, wide, first, rows, map } = mountainMap(
			{
				x: 0,
				peak: -12,
				foot: 0,
				left: 12,
				right: 12,
				seed: 6,
				look: kind,
				roughness: 0.3,
				snow: 0.4,
			},
			-1,
		);
		for (let i = 0; i < wide * rows; i++) {
			if (map[i] > 0) {
				put(from + (i % wide), -(first + Math.floor(i / wide)), MOUNTAIN_INKS[map[i]]);
			}
		}
	} else if (sort === "island") {
		for (let x = -10; x <= 10; x++) {
			put(x, 0, "paleDim");
			for (let y = 1; y <= 2 - Math.floor(Math.abs(x) / 6); y++) {
				put(x, y, "base");
			}
		}
		drawPalm((x, y, ink) => put(x, y + 2, ink), { ...sprite, tall: 11 });
	} else if (sort === "tree") {
		const draw = {
			pine: drawPine,
			leafy: drawLeafy,
			palm: drawPalm,
			cactus: drawCactus,
			bare: drawBare,
		}[(look === "auto" ? TREE_OF[style] : look) as "pine"];
		draw(put, sprite);
	} else if (sort === "house") {
		(look === "lighthouse" ? drawLighthouse : drawCabin)(put, { ...sprite, tall: 11 });
	} else {
		(look === "rowing" ? drawRowing : drawSail)(
			put,
			look === "rowing" ? { ...sprite, tall: 8 } : sprite,
		);
	}
	const paths = new Map<string, string>();
	for (const [place, ink] of pixels) {
		const step = `M${place % ICON_WIDTH} ${Math.floor(place / ICON_WIDTH)}h1v1h-1z`;
		paths.set(color[ink], `${paths.get(color[ink]) ?? ""}${step}`);
	}
	return {
		sky: at(ramps[SKY], 0.5),
		paths: [...paths].map(([own, path]) => ({ color: own, path })),
	};
};
