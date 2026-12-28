import { colorOfLab } from "#/lib/color";

import { drawCanoe } from "./patternPixelCanoe";
import { paintFir, paintTallPine } from "./patternPixelConifers";
import {
	paintBranch,
	paintBroadleaf,
	paintSpruce,
	paintTrunk,
	paintUndergrowth,
	paintYoungSpruce,
} from "./patternPixelForest";
import { mountainMap } from "./patternPixelMountains";
import { type TLandPaint, TONES, tonesOf } from "./patternPixelPaints";
import type { TBrush } from "./patternPixelScene";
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
import { paintBoulder, paintPebble, paintTuft } from "./patternPixelStones";
import { landStyleOf, type TLandStyle, type TPixelThing } from "./patternPixelThings";
import type { TPattern } from "./schema";

/** Small pictures of what's in a Pixel land, by the same recipes, for the list of its things. */

export const ICON_WIDTH = 28;
export const ICON_HEIGHT = 16;

const TREE_OF: Record<TLandStyle, TPixelThing["look"]> = {
	lake: "pine",
	islands: "palm",
	desert: "cactus",
	forest: "pine",
	city: "leafy",
	alpine: "fir",
	shore: "spruce",
};

const MOUNTAIN_INKS: TInk[] = ["base", "base", "lit", "dark", "snow", "snowDim"];

/** The pixels of a thing's picture, as a path for each color it has, and the sky behind it. */
export const iconOfThing = (
	{ sort, look, isFlipped, color: own, rockColor, treeColor, groundColor, moss }: TPixelThing,
	{ variant, colors, pixelLand }: Pick<TPattern, "variant" | "colors" | "pixelLand">,
): { sky: string; paths: { color: string; path: string }[] } => {
	const style = landStyleOf(variant);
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
	/** The four things a land is made of, in their own colors or the land's, dark to light. */
	const toned = (paint: string | null) => {
		if (paint) {
			const tones = tonesOf(paint).map(colorOfLab);

			return (tone: number) => tones[Math.round(Math.min(Math.max(tone, 0), TONES - 1))];
		}

		return (tone: number) => at(ramps[LAND], Math.min(Math.max(tone / (TONES - 1), 0), 1));
	};
	const paints: Partial<Record<TLandPaint, (tone: number) => string>> = {
		rock: toned(rockColor ?? pixelLand.rockColor),
		tree: toned(treeColor ?? pixelLand.treeColor),
		ground: toned(groundColor ?? pixelLand.groundColor),
	};
	const pixels = new Map<number, string>();
	const brush: TBrush = (x, y, paint, tone) => {
		const [column, row] = [Math.round(x), Math.round(y)];

		if (column >= 0 && row >= 0 && column < ICON_WIDTH && row < ICON_HEIGHT) {
			pixels.set(row * ICON_WIDTH + column, paints[paint]?.(tone) ?? color.base);
		}
	};
	const put: TPut = (x, y, ink) => {
		const column = ICON_WIDTH / 2 + Math.round(isFlipped ? -x : x);
		const row = ICON_HEIGHT - 2 - Math.round(y);

		if (column >= 0 && row >= 0 && column < ICON_WIDTH && row < ICON_HEIGHT) {
			pixels.set(row * ICON_WIDTH + column, color[ink]);
		}
	};
	const autoTree = look === "auto" ? TREE_OF[style] : look;
	const middle = ICON_WIDTH / 2;
	const scenic = { x: middle, y: ICON_HEIGHT - 2, seed: 3, light: -1 };
	const sprite = { tall: 13, seed: 3, light: -1, snow: 0 };
	/** What's in the sky, in the middle of the picture. */
	const inSky: TPut = (x, y, ink) => put(x, y + 6, ink);
	const side = isFlipped ? -1 : 1;
	const near = { x: middle, y: ICON_HEIGHT - 2, seed: 3, light: -1 };
	const bark = (x: number, y: number, tone: number) => brush(x, y, "ground", tone);
	const wood = { bark, moss, side, isRooted: false };

	if (sort === "trunk") {
		paintTrunk(brush, { ...near, y: ICON_HEIGHT, tall: 7 }, wood);
	} else if (sort === "branch") {
		paintBranch(brush, { ...near, x: middle - side * 9, y: 8, tall: 20 }, wood);
	} else if (sort === "undergrowth") {
		const flowers = [{ amount: 1, bloom: () => {} }];
		const wide = { columns: ICON_WIDTH, rows: ICON_HEIGHT, unit: 60 };
		paintUndergrowth(brush, { ...near, ...wide, tall: 8, flowers });
	} else if (look === "spruce") {
		paintSpruce(brush, { ...near, tall: 15 }, false);
	} else if (look === "young") {
		paintYoungSpruce(brush, { ...near, tall: 14 }, false);
	} else if (look === "broad") {
		paintBroadleaf(brush, { ...near, tall: 15 }, wood);
	} else if (look === "slope") {
		for (let x = -11; x <= 11; x++) {
			const thick = Math.round(2.6 * (1 - (x / 12) ** 2));
			const middleUp = Math.round(6 - (side * x) / 3);

			for (let up = -thick; up <= thick; up++) {
				put(isFlipped ? -x : x, middleUp + up, up < 0 ? "paleDim" : "pale");
			}
		}
	} else if (sort === "sun" || sort === "moon") {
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
	} else if (sort === "rock") {
		const form = (["round", "rocky"] as const).find((one) => one === look) ?? "sharp";
		paintBoulder(brush, {
			...scenic,
			isGround: () => false,
			tall: 12,
			look: form,
			side: isFlipped ? -1 : 1,
		});
	} else if (sort === "bank") {
		for (let x = 0; x < ICON_WIDTH; x++) {
			for (let y = 9 + Math.round(((x - middle) / 9) ** 2); y < ICON_HEIGHT; y++) {
				brush(x, y, "ground", (x * 7 + y * 5) % 11 < 2 ? 2 : 4);
			}
		}

		if (look === "stony") {
			[4, 9, 13, 18, 23].forEach((x, i) => {
				paintPebble(brush, { x, y: 13 - (i % 3) * 2, wide: 3 + (i % 2), seed: i, light: -1 });
			});
		} else {
			paintTuft(brush, { x: 9, y: 11, tall: 6, seed: 3, blades: 5 });
		}
	} else if (sort === "reeds") {
		paintTuft(brush, { x: middle, y: 14, tall: 12, seed: 4, blades: 12 });
	} else if (sort === "hills" || sort === "range") {
		const isWooded = sort === "hills";
		const rises = isWooded
			? [2, 4, 6, 8, 8, 7, 5, 3]
			: look === "massif" || look === "summit"
				? [1, 3, 5, 9, 13, 8, 6, 3]
				: [5, 9, 7, 12, 8, 10, 6, 8];

		for (let x = 0; x < ICON_WIDTH; x++) {
			const at = (x / ICON_WIDTH) * (rises.length - 1);
			const from = rises[Math.floor(at)];
			const high = Math.round(from + (rises[Math.floor(at) + 1] - from) * (at % 1));
			const isRising = rises[Math.floor(at) + 1] > from;

			for (let up = 0; up < high; up++) {
				const tone = isWooded ? ((x + up * 2) % 3 === 0 ? 3 : 1) : isRising ? 3 : 1;
				brush(x, ICON_HEIGHT - 2 - up, isWooded ? "tree" : "rock", tone);
			}
		}
	} else if (look === "headland") {
		for (let i = 0; i < 9; i++) {
			const x = Math.round(isFlipped ? ICON_WIDTH - 2 - i * 3 : 1 + i * 3);
			paintFir(brush, { ...scenic, x, y: 13 - (i % 2), tall: 13 - i * 1.2, seed: i, sun: 0.4 });
		}

		for (let x = 0; x < 26; x++) {
			brush(isFlipped ? ICON_WIDTH - 1 - x : x, 14, "ground", x % 5 === 0 ? 2 : 4);
		}
	} else if (sort === "shore" || look === "wooded") {
		[5, 10, 15, 20].forEach((x, i) => {
			paintFir(brush, { ...scenic, x, y: 13, tall: 11 - (i % 3) * 3, seed: i, sun: 0.6 });
		});

		for (let x = 2; x < ICON_WIDTH - 3; x++) {
			brush(x, 13, "ground", 3);
			brush(x, 14, "rock", x % 4 === 0 ? 5 : 2);
		}
	} else if (sort === "tree" && (look === "tall" || look === "fir" || autoTree === "fir")) {
		(look === "tall" ? paintTallPine : paintFir)(brush, { ...scenic, tall: 14, sun: 0.5 });
	} else if (look === "canoe") {
		const hull = tonesOf(own ?? "#cf3527").map(colorOfLab);
		drawCanoe(
			(dx, up, { ink, tone }) => {
				const [x, y] = [middle + (isFlipped ? -dx : dx), Math.round(12 - up)];

				if (ink === "hull" || ink === "coat") {
					pixels.set(y * ICON_WIDTH + x, hull[tone]);
				} else {
					brush(x, y, "ground", tone);
				}
			},
			{ tall: 5.5, people: 2, stroke: 0, isLively: false, seed: 1, flow: 0 },
		);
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
		}[autoTree as "pine"];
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
		paths.set(ink, `${paths.get(ink) ?? ""}${step}`);
	}

	return {
		sky: at(ramps[SKY], 0.5),
		paths: [...paths].map(([own, path]) => ({ color: own, path })),
	};
};
