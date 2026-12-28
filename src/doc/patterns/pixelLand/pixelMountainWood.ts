import { clamp } from "#/lib/math";

import { type TPattern } from "../patternSchema";

import { CLASS_INKS, type IMountain, mountainMap } from "./pixelMountains";
import { fromRightAt, type IScene, inksAt, lightAt, mistOver } from "./pixelScene";
import {
	chanceOf,
	drawBare,
	drawCactus,
	drawLeafy,
	drawPalm,
	drawPine,
	waveOf,
} from "./pixelSprites";
import { type TLandStyle } from "./pixelThings";

export const paintMountain = (scene: IScene, mountain: IMountain, depth: number) => {
	const { screen, columns, rows, options, unit } = scene;
	const { x, peak, foot } = mountain;
	const right = fromRightAt(scene, x + (foot - peak) * 0.1);
	const { from, wide, first, rows: high, map } = mountainMap(mountain, right > 0 ? 1 : -1);
	const over = right > 0 && right < 1 ? mountainMap(mountain, -1).map : null;
	const inks = inksAt(scene, depth, "rock");
	const mist = mistOver(scene, depth, inks);

	for (let row = 0; row < high; row++) {
		const y = first + row;

		if (y < 0 || y >= rows) {
			continue;
		}

		// Mist lies at its foot, thinning upward in a few even steps.
		const t = clamp((y - (foot - unit * 0.2)) / (unit * 0.2), 0, 1);
		const veil = Math.round(t ** 1.5 * options.pixelLand.mist * (1 - depth) * 12) / 8;

		for (let i = Math.max(-from, 0); i < wide && from + i < columns; i++) {
			const own = (over && row >= right * high ? over : map)[row * wide + i];

			if (own === 0) {
				continue;
			}

			screen.set(from + i, y, ...(mist(from + i, y, veil) ?? inks[CLASS_INKS[own]]));
		}
	}
};

export const TREES = {
	pine: drawPine,
	leafy: drawLeafy,
	palm: drawPalm,
	cactus: drawCactus,
	bare: drawBare,
	fir: drawPine,
	tall: drawPine,
};

export type TTree = keyof typeof TREES;

export const LAND_TREES: Record<TLandStyle, TTree> = {
	lake: "pine",
	islands: "palm",
	desert: "cactus",
	forest: "pine",
	city: "leafy",
	alpine: "fir",
	shore: "fir",
};

export const lowSnowOf = ({ snowCover }: TPattern["pixelLand"]) =>
	snowCover > 0.45 ? snowCover : 0;

export interface IWood {
	tall: number;
	/** How much of the ground it covers, from 0 to 1. */
	share: number;
	/** The columns it's kept to. */
	from?: number;
	to?: number;
}

export const paintWood = (
	scene: IScene,
	top: Int16Array,
	depth: number,
	seed: number,
	{ tall, share, from = 0, to = scene.columns }: IWood,
) => {
	const kind = LAND_TREES[scene.style];
	const inks = inksAt(scene, depth, "tree");
	// Far off a tree is a silhouette and no more.
	const isPlain = depth < 0.75 || tall < 9;
	const apart = Math.max(tall * (kind === "pine" ? 0.3 : 0.5), 2);
	const many = Math.ceil((to - from) / apart);
	const snow = lowSnowOf(scene.options.pixelLand);

	for (let i = 0; i <= many; i++) {
		const x = Math.round(from + (i + (chanceOf(seed, i, 1) - 0.5) * 0.8) * apart);
		// A wood has clearings: where it's thin only its thickest parts stand.
		const wood =
			waveOf(seed + 5, x / Math.max(scene.unit * 0.22, 6)) * 0.75 + chanceOf(seed, i, 2) * 0.25;

		if (x < 0 || x >= scene.columns || wood > share * 1.15) {
			continue;
		}

		const own = tall * (0.55 + 0.6 * chanceOf(seed, i, 3)) * (1.1 - 0.35 * wood);
		TREES[kind](
			(dx, dy, ink) =>
				scene.screen.set(
					x + dx,
					top[x] + 1 - dy,
					...inks[isPlain && !ink.startsWith("snow") ? "base" : ink],
				),
			{ tall: own, seed: seed * 31 + i, light: lightAt(scene, x), snow },
		);
	}
};
