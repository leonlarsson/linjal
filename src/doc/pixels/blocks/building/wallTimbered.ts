import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const WALL_TIMBERED: IBlockRecipe = {
	id: "wall-timbered",
	name: "Timbered wall",
	tags: "piece tudor half-timbered plaster beams medieval",
	parts: [
		{
			part: "box",
			of: "sand",
			shade: 5.6,
			texture: { layout: { kind: "plain" }, grain: [6, 2, 0.5] },
			size: [24, 24],
			isFlat: true,
		},
		{
			part: "bar",
			of: "wood",
			shade: 2.6,
			from: [-10, 3],
			to: [0, 21],
			thick: 2,
			isMirrored: true,
		},
		{ part: "box", of: "wood", shade: 2.8, size: [24, 3], repeat: { times: 2, by: [0, 21] } },
		{ part: "box", of: "wood", shade: 2.8, at: [-10.5, 0], size: [3, 24], isMirrored: true },
	],
};
