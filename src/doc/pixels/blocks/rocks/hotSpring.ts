import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

export const HOT_SPRING: IBlockRecipe = {
	id: "hot-spring",
	name: "Hot spring",
	tags: "onsen steam bath water pool",
	parts: [
		{
			part: "pixels",
			of: "sky",
			at: [-1, [17, 20]],
			rows: [
				".......6..........",
				"......66......5...",
				"......67.....55...",
				".5....677....56...",
				".55....677...566..",
				"..56....67....566.",
				"..566...677....56.",
				"...56...67.....56.",
				"..566..677....566.",
				"..56...67.....56..",
				".56...66.....56...",
				"......6......5....",
			],
		},
		{
			part: "rock",
			shade: 3,
			at: [-19, 9],
			size: [12, 9],
			repeat: { times: 4, by: [12.4, 0] },
		},
		{
			part: "box",
			of: "water",
			shade: 4.4,
			texture: "water",
			at: [0, 2],
			size: [48, 13],
			round: 6,
			isFlat: true,
		},
		{
			part: "pixels",
			of: "sky",
			at: [0, 7],
			rows: [
				"..777..........7777...",
				"777...77..............",
				".............77..7777.",
				"....7777..............",
			],
		},
		{
			part: "rock",
			shade: 4,
			at: [-22, 0],
			size: [
				[11, 13],
				[6, 9],
			],
			repeat: { times: 2, by: [44, 0] },
		},
		{
			part: "rock",
			shade: 4.4,
			at: [-13, 0],
			size: [
				[10, 12],
				[4, 6],
			],
			repeat: { times: 4, by: [8.7, 0] },
		},
	],
};
