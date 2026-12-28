import { type IBlockRecipe } from "#/doc/pixels/block/recipe";

const CURTAIN = [
	[-42, 4],
	[-37, 8],
	[-31, 9],
	[-25, 6],
	[-19, 1],
	[-13, 0],
	[-6, 4],
	[1, 10],
	[8, 13],
	[15, 11],
	[21, 6],
	[28, 3],
	[35, 5],
	[42, 11],
] as const;

const curtain = (from: number, to: number, ray: number) => [
	...CURTAIN.map(([right, up]) => [right, up + from] as const),
	...[...CURTAIN]
		.reverse()
		.flatMap(([right, up], i) => [
			[right, up + to - (i % 3) * ray] as const,
			[right - 3, up + to - ray * 2.4] as const,
		]),
];

export const NORTHERN_LIGHTS: IBlockRecipe = {
	id: "northern-lights",
	name: "Northern lights",
	tags: "sky night aurora polar green",
	floats: true,
	parts: [
		{
			part: "shape",
			of: "cloth",
			shade: 2.6,
			glows: true,
			texture: { layout: { kind: "plain" }, grain: [1, 13, 2] },
			points: curtain(8, 33, 4),
		},
		{
			part: "shape",
			of: "water",
			shade: 3.6,
			glows: true,
			texture: { layout: { kind: "plain" }, grain: [1, 13, 2] },
			points: curtain(5, 25, 3),
		},
		{
			part: "shape",
			of: "leaf",
			shade: 4.6,
			glows: true,
			texture: { layout: { kind: "plain" }, grain: [1, 13, 2] },
			points: curtain(1, 17, 3),
		},
		{ part: "shape", of: "leaf", shade: 6.4, glows: true, points: curtain(0, 6, 1) },
	],
};
