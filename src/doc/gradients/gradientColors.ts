import { lightnessOf } from "#/lib/color";
import { thousandths } from "#/lib/math";

import { MOST_COLORS, type TGradientColor } from "./gradientSchema";

export interface IGradientPalette {
	id: string;
	name: string;
	/** `deep` begins near black, `pale` never gets dark, `full` is what's between. */
	range: "deep" | "full" | "pale";
	/** From the darkest to the lightest. */
	colors: string[];
	/** Muted, or one hue from dark to light: only a shape that's a picture by itself can carry it. */
	isPlain: boolean;
}

const palette = (
	id: string,
	name: string,
	range: IGradientPalette["range"],
	colors: string,
	isPlain = false,
): IGradientPalette => ({
	id,
	name,
	range,
	colors: colors.split(" ").map((one) => `#${one}`),
	isPlain,
});

export const GRADIENT_PALETTES: IGradientPalette[] = [
	palette("afterglow", "Afterglow", "deep", "05030f 2c0f55 8a1c7c ea4453 ff9c4d ffeabb"),
	palette("nightclub", "Nightclub", "deep", "04020e 1c1466 5b2be0 e83fb8 ff8fa0 ffe6d5"),
	palette("signal", "Signal", "deep", "030309 0c2a8a 2f6bff ff4f6d ffb14f fff2d0"),
	palette("wildfire", "Wildfire", "deep", "060207 3d0a3a b0123f ff5420 ffbe3c fff8d0"),
	palette("riviera", "Riviera", "deep", "01050c 042a4a 0b6f8f 37c6c0 ffc9a3 fff4ea"),
	palette("dragonfly", "Dragonfly", "deep", "02040e 10225f 2f5fd0 8a8ff0 f3a6c8 fff0ea"),
	palette("hothouse", "Hothouse", "deep", "08020a 4a0840 c5106a ff5a4e ffb84a fff4c8"),
	palette("vineyard", "Vineyard", "deep", "04030c 1c1a5e 5a3bd1 b86ef0 ffb0d9 fff3f5"),
	palette("firefly", "Firefly", "deep", "04060a 0d2f3a 118a6b 9be43b f4f36b fdffe8"),
	palette("bazaar", "Bazaar", "deep", "020a0d 05404a 0f8a7e 8fcf8a ffd07a fff3dc"),
	palette("starling", "Starling", "deep", "03030c 14205c 1f6fb8 2fd0b8 c79bff fdf0ff"),
	palette("snapdragon", "Snapdragon", "deep", "07030f 35115c a3259e ff5c93 ffb199 fff0e0"),
	palette("northern", "Northern", "deep", "02060d 0a2947 11676b 29cf8f b9ffbd f6fff2"),
	palette("volcano", "Volcano", "deep", "040203 2e0a19 9b1430 f2512b ffb347 fff2c9"),
	palette("midnight-oil", "Midnight oil", "deep", "03030a 14194d 3f37c9 e0479e ff9e7a fff0dc"),
	palette("peacock", "Peacock", "deep", "02070a 073b4c 0a7f8c 24c6b0 f0d67a fffbe4"),
	palette("electric", "Electric", "deep", "03020c 1b0f7a 4326ff 0fb5ff 7dffe0 f7fffd"),
	palette("ultraviolet", "Ultraviolet", "deep", "04010f 2a0a8f 7b1cff ff3df0 ffb0f2 fff6ff"),
	palette("garnet", "Garnet", "deep", "080103 3d0711 a81522 ea3b30 ffab98 fff3ec", true),
	palette("marigold", "Marigold", "deep", "0a0402 4a1b05 b5530c f39a1f ffd873 fff8e2", true),
	palette("deep-sea", "Deep sea", "deep", "01040d 06224f 0d57ab 2b9be6 9adcf8 f2fcff", true),
	palette("moss", "Moss", "deep", "030704 12301c 2f6b35 7fae4a d5e08d fbfbe6", true),
	palette("violet-hour", "Violet hour", "deep", "05020d 26105a 6a2fc2 b06cf0 e3bdfb fdf5ff", true),
	palette("orchid", "Orchid", "deep", "08020a 3d0a45 9c1d7d ec4a9b ffa3c7 fff0f6", true),
	palette("bronze", "Bronze", "deep", "0a0502 3d2010 8d5427 cf9150 f0cd9c fff8ea", true),
	palette("graphite", "Graphite", "deep", "050608 22262e 5b6472 a3adbb dde3ea ffffff", true),
	palette("cinder", "Cinder", "deep", "070606 2b2422 6e534a c98f73 f2cdb4 fff6ee", true),
	palette("cherry-cola", "Cherry cola", "deep", "0a0203 350b10 7c1d24 c74a3e ed9b7b fdebdc", true),
	palette("champagne", "Champagne", "deep", "0b0907 453a2c 8e7a5c cdb78f efe2c4 fffdf6", true),
	palette("lagoon", "Lagoon", "deep", "010a0c 053a45 087a83 3cc4b8 b4f0d8 fbfff7", true),
	palette("fiesta", "Fiesta", "full", "2a0f6b 6a22d0 e02fa0 ff6a3d ffc52e fff3c0"),
	palette("paradise", "Paradise", "full", "102a6b 2f6fe0 5fc7e8 f7e0a8 ffa178 f2607a"),
	palette("beach-bar", "Beach bar", "full", "0f3b57 2a83a0 7fd0c0 e6edc0 ffd0a8 ff9f95"),
	palette("mango", "Mango", "full", "4a1a3a a83a5a f0705a ffae70 ffdc9e fff8e6"),
	palette("skylark", "Skylark", "full", "1c2a78 4a6ae0 8fb4f8 d9d4f8 ffd0dc fff4ec"),
	palette("spice-market", "Spice market", "full", "3a1248 8f2a7a e0558f ff9a9a ffd0b5 fff3e6"),
	palette("sundown", "Sundown", "full", "2a1240 7d2468 d5476f ff7f5c ffc48a ffe9d2"),
	palette("grapefruit", "Grapefruit", "full", "5c1234 c22f56 fb6b5b ffa877 ffdcab fff5e4"),
	palette("hydrangea", "Hydrangea", "full", "1f1d5c 4b4fc4 7e8df0 b8b6fa e9d3f7 fff3fb"),
	palette("tropics", "Tropics", "full", "0a3d52 0f8a8d 4cc9a4 f9d56e ff9a5c ff5d73"),
	palette("harbor", "Harbor", "full", "13243a 35608a 9cc7dd f7dcb4 f7a97c e0715c"),
	palette("cactus", "Cactus", "full", "1c3b2f 3f7d5a 8fbf83 dfe3a4 f6c9a0 e98a7d", true),
	palette("bubblegum", "Bubblegum", "full", "5a2bd1 a24ff0 f06bd0 ff9ec0 ffd0c2 fff2dc"),
	palette("primaries", "Primaries", "full", "14213d 2456e8 e63946 ff8c42 ffd23f fff7e0"),
	palette("citrus", "Citrus", "full", "1f5c3a 5fa843 c8d93a ffe14d ffb42e ff7a2f", true),
	palette("arcade", "Arcade", "full", "1a1464 3d2ee0 ff2f7e ff8b3d ffe14d f2ffd6"),
	palette("denim", "Denim", "full", "13224b 2b4f9e 5a8de0 9dc3f5 dcebfb ffffff", true),
	palette("terracotta", "Terracotta", "full", "3b1a1e 8a3a33 cc6a4a eaa37a f6d3b0 fdf1e1", true),
	palette("kelp", "Kelp", "full", "10303a 1f5f63 4b9b8a 9fcfa9 e3e8bd fffbe6", true),
	palette("plum-jam", "Plum jam", "full", "2b1030 6b2350 b33c62 e8776f f6b795 fce8cf", true),
	palette("candyfloss", "Candyfloss", "pale", "a8b8ff d0b8ff f8b8e0 ffc8b8 ffe4b8 fffbe8"),
	palette("opaline", "Opaline", "pale", "8fd0e8 b8dcf4 d8d4fb f4d0ec ffdcd4 fff6ea"),
	palette("sweet-pea", "Sweet pea", "pale", "7fd8c8 9fd8f0 c0c8fb e4c4f4 fcd0dc fff2e8"),
	palette("cotton", "Cotton", "pale", "a9c7ff c9c4ff f1c6f0 ffd3d9 ffe9d6 fffaf2"),
	palette("sherbet", "Sherbet", "pale", "ff9aa8 ffb59b ffd49a fff0b0 d9f3c9 b9ecec", true),
	palette("porcelain", "Porcelain", "pale", "7f95c9 a9bdf0 cbd8f7 e3eaf8 f2f4fa ffffff", true),
	palette("oat", "Oat", "pale", "b39b84 cfbaa3 e3d4c1 efe5d7 f7f1e8 fffdf9", true),
	palette("mint-tea", "Mint tea", "pale", "6fb8a5 99d3bd bfe6cf dcf2dd f2f9e6 fffef5", true),
	palette("shell", "Shell", "pale", "d99a9f ecb7b1 f6d0c4 fbe3d6 fdf1e7 fffbf7", true),
	palette("wisteria", "Wisteria", "pale", "8f84d8 b1a3ec cfc1f6 e5d8fa f3ebfb fffcff", true),
	palette("dew", "Dew", "pale", "79b4dc 9fd0ea bfe3ee dcf0ec eff7e8 fffdf0", true),
];

/** Where one of so many is when they're evenly spaced, from 0 to 1. */
export const shareAlong = (which: number, count: number) =>
	thousandths(which / Math.max(count - 1, 1));

/** Colors spread evenly from the first to the last. */
export const spreadOut = (colors: string[]): TGradientColor[] =>
	colors.map((color, i) => ({
		id: `c${i + 1}`,
		color,
		at: shareAlong(i, colors.length),
	}));

/** Colors in no order as a gradient's: from the darkest to the lightest, and at least two. */
export const fromDarkToLight = (colors: string[]): TGradientColor[] => {
	const all = [...new Set(colors)]
		.sort((one, other) => lightnessOf(one) - lightnessOf(other))
		.slice(0, MOST_COLORS);

	return spreadOut(all.length > 1 ? all : ["#0b0b10", ...all]);
};
