import type { z } from "zod";

import {
	type BotanicalBerriesSchema,
	type BotanicalFlowerSchema,
	type BotanicalLeafSchema,
	type BotanicalTendrilsSchema,
} from "#/doc/patterns/botanical/botanicalSchema";

/**
 * Botanical's plants by name, as plain data: the schema itself starts from two of them, so nothing
 * here may read it as it loads.
 */

export const PLANT_NAMES = [
	"laurel",
	"willow",
	"olive",
	"oak",
	"acanthus",
	"fern",
	"ivy",
	"peony",
	"daisy",
	"poppy",
	"rose",
	"clematis",
	"tulip",
	"parsley",
	"lavender",
] as const;

export type TPlantName = (typeof PLANT_NAMES)[number];

/** A plant as it may be written: what it leaves out is as the schema has it. */
export interface IPlantIn {
	leafOrder?: "alternate" | "opposite" | "whorled";
	leafSpacing?: number;
	leafAngle?: number;
	arch?: number;
	stemThickness?: number;
	leaves: z.input<typeof BotanicalLeafSchema>[];
	flowers?: z.input<typeof BotanicalFlowerSchema>[];
	berries?: z.input<typeof BotanicalBerriesSchema>[];
	tendrils?: z.input<typeof BotanicalTendrilsSchema>[];
}

/** Plants to start from, by a name anyone knows: each is only settings, all of them free to change. */
export const PLANTS: Record<TPlantName, IPlantIn> = {
	laurel: {
		leaves: [{ id: "l1", width: 0.42, belly: 0.42, tip: 0.6, arch: 0.35, fold: 0.45 }],
		berries: [{ id: "b1", share: 0.5, berryCount: 5 }],
		leafSpacing: 0.36,
	},
	willow: {
		leaves: [
			{ id: "l1", width: 0.17, belly: 0.36, tip: 0.9, arch: 0.55, fold: 0.2, sizeScale: 1.05 },
		],
		leafSpacing: 0.2,
		leafAngle: 40,
		arch: 0.8,
	},
	olive: {
		leaves: [
			{ id: "l1", width: 0.24, belly: 0.5, tip: 0.5, arch: 0.15, fold: 0.15, sizeScale: 0.72 },
		],
		leafOrder: "opposite",
		leafSpacing: 0.42,
		leafAngle: 44,
		berries: [{ id: "b1", share: 0.6, form: "berry", berryCount: 2, sizeScale: 0.7 }],
	},
	oak: {
		leaves: [
			{
				id: "l1",
				form: "lobed",
				width: 0.62,
				belly: 0.58,
				tip: 0.2,
				partCount: 4,
				cutDepth: 0.45,
				sharpness: 0,
				arch: 0.3,
			},
		],
		berries: [{ id: "b1", share: 0.6, berryCount: 2 }],
		leafSpacing: 0.4,
	},
	acanthus: {
		leaves: [
			{
				id: "l1",
				form: "lobed",
				width: 0.6,
				belly: 0.42,
				tip: 0.5,
				partCount: 6,
				cutDepth: 0.55,
				sharpness: 0.7,
				arch: 0.8,
				sizeScale: 1.25,
			},
		],
		leafSpacing: 0.36,
		arch: 0.9,
	},
	fern: {
		leaves: [
			{
				id: "l1",
				form: "frond",
				width: 0.52,
				belly: 0.3,
				tip: 0.6,
				partCount: 11,
				cutDepth: 0.2,
				sharpness: 0.5,
				arch: 0.5,
				sizeScale: 1.5,
			},
		],
		leafSpacing: 0.36,
		leafAngle: 46,
	},
	ivy: {
		leaves: [
			{
				id: "l1",
				form: "palm",
				width: 0.8,
				partCount: 5,
				cutDepth: 0.4,
				sharpness: 0.6,
				sizeScale: 0.85,
				arch: 0,
			},
		],
		tendrils: [{ id: "t1", share: 0.35 }],
		leafSpacing: 0.55,
	},
	peony: {
		leaves: [
			{
				id: "l1",
				form: "lobed",
				width: 0.62,
				belly: 0.5,
				tip: 0.6,
				partCount: 3,
				cutDepth: 0.6,
				sharpness: 0.8,
				arch: 0.3,
			},
		],
		flowers: [
			{
				id: "f1",
				share: 0.9,
				sizeScale: 1.6,
				cup: 0.36,
				tilt: 0.6,
				petals: [
					{ id: "p1", form: "notched", petalCount: 8, width: 1.35, colorNumber: 4 },
					{ id: "p2", form: "frilled", petalCount: 7, width: 1.25, reach: 0.82, colorNumber: 4 },
					{ id: "p3", form: "frilled", petalCount: 6, width: 1.2, reach: 0.64, colorNumber: 4 },
					{ id: "p4", form: "round", petalCount: 5, width: 0.98, reach: 0.42, colorNumber: 5 },
				],
				heartSize: 0.13,
				heartColorNumber: 6,
				stamenCount: 14,
			},
		],
		tendrils: [{ id: "t1", share: 0.2 }],
		leafSpacing: 0.45,
	},
	daisy: {
		leaves: [{ id: "l1", width: 0.3, belly: 0.6, tip: 0.4, teeth: 0.5, sizeScale: 0.7 }],
		flowers: [
			{
				id: "f1",
				share: 0.9,
				sizeScale: 0.95,
				cup: 0.1,
				petals: [{ id: "p1", form: "narrow", petalCount: 17, colorNumber: 6, footReach: 0.35 }],
				heartSize: 0.27,
				heartColorNumber: 5,
				stamenCount: 0,
			},
		],
	},
	poppy: {
		leaves: [
			{
				id: "l1",
				form: "lobed",
				width: 0.5,
				belly: 0.45,
				tip: 0.6,
				partCount: 5,
				cutDepth: 0.75,
				sharpness: 0.9,
				sizeScale: 0.95,
			},
		],
		flowers: [
			{
				id: "f1",
				share: 0.85,
				sizeScale: 1.2,
				cup: 0.45,
				tilt: 0.65,
				petals: [
					{
						id: "p1",
						form: "frilled",
						petalCount: 5,
						width: 1.4,
						colorNumber: 5,
						footReach: 0.45,
					},
				],
				heartSize: 0.17,
				heartColorNumber: 6,
				stamenCount: 26,
			},
		],
		berries: [
			{ id: "b1", share: 0.6, form: "seed", berryCount: 1, sizeScale: 0.9, colorNumber: 3 },
		],
	},
	rose: {
		leaves: [
			{
				id: "l1",
				form: "frond",
				width: 0.62,
				belly: 0.5,
				partCount: 3,
				sharpness: 0.45,
				cutDepth: 0.1,
				sizeScale: 1.05,
			},
		],
		flowers: [
			{
				id: "f1",
				share: 0.8,
				petals: [
					{ id: "p1", form: "notched", petalCount: 5, width: 0.96, colorNumber: 4, footReach: 0.5 },
				],
				heartSize: 0.15,
				heartColorNumber: 6,
				stamenCount: 20,
			},
		],
		berries: [{ id: "b1", share: 0.6, berryCount: 3, sizeScale: 0.8 }],
	},
	clematis: {
		leaves: [{ id: "l1", width: 0.46, belly: 0.32, tip: 0.8, sizeScale: 0.85 }],
		flowers: [
			{
				id: "f1",
				share: 0.8,
				sizeScale: 1.15,
				petals: [{ id: "p1", form: "pointed", petalCount: 7, colorNumber: 4, footReach: 0.75 }],
				heartSize: 0.12,
				heartColorNumber: 6,
				stamenCount: 18,
			},
		],
		tendrils: [{ id: "t1", share: 0.35 }],
	},
	tulip: {
		leaves: [{ id: "l1", width: 0.24, belly: 0.4, tip: 0.8, arch: 0.6, sizeScale: 1.5 }],
		flowers: [
			{
				id: "f1",
				share: 1,
				form: "cup",
				sizeScale: 1.2,
				petals: [
					{ id: "p1", form: "pointed", petalCount: 3, width: 0.74, colorNumber: 5, footReach: 0 },
					{
						...{ id: "p2", form: "pointed", petalCount: 3, width: 0.74, reach: 0.97 },
						...{ colorNumber: 5, footReach: 0 },
					},
				],
				heartSize: 0,
			},
		],
		leafSpacing: 0.6,
		leafAngle: 30,
	},
	parsley: {
		leaves: [
			{
				id: "l1",
				form: "frond",
				width: 0.6,
				belly: 0.3,
				partCount: 7,
				sharpness: 0.7,
				cutDepth: 0.3,
				sizeScale: 1,
			},
		],
		flowers: [
			{
				id: "f1",
				share: 1,
				form: "umbel",
				sizeScale: 1.2,
				petals: [{ id: "p1", colorNumber: 6 }],
				heartColorNumber: 3,
			},
		],
		leafSpacing: 0.7,
	},
	lavender: {
		leaves: [{ id: "l1", width: 0.12, belly: 0.5, tip: 0.5, arch: 0.3, fold: 0, sizeScale: 0.8 }],
		flowers: [
			{ id: "f1", share: 1, form: "spike", sizeScale: 0.9, petals: [{ id: "p1", colorNumber: 4 }] },
		],
		leafOrder: "opposite",
		leafAngle: 32,
		leafSpacing: 0.5,
	},
};

/** What each is called where it's picked. */
export const plantLabelOf = (name: TPlantName) => name.replace(/^./, (c) => c.toUpperCase());

/**
 * One of them as a species. Its leaves are of one color, with some of another among them, so a
 * plant by itself has light and dark in it; every second species has the two the other way round.
 */
export const plantNamed = (name: TPlantName, id: string, place = 0) => {
	const plant = PLANTS[name];
	const [most, some] = place % 2 ? [3, 2] : [2, 3];
	const leaves = plant.leaves.map((leaf) => ({ ...leaf, colorNumber: most }));

	return {
		...plant,
		id,
		plantName: name,
		stemColorNumber: most,
		leaves: [...leaves, { ...leaves[0], id: "l2", share: 0.3, colorNumber: some }],
	};
};
