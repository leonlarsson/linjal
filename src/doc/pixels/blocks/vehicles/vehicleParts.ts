import { type TPart } from "#/doc/pixels/block/recipe";
import { type TMaterial } from "#/doc/pixels/paint/ramps";

/** A wheel seen from the side, its foot on the ground, in a dark arch if it sits under a body. */
export const wheel = (right: number, size: number, hub: TMaterial = "metal", arch = 2): TPart[] => [
	{ part: "ball", of: "metal", shade: 0, at: [right, size / 2], size: [size + arch, size + arch] },
	{ part: "ball", of: "metal", shade: 1.8, at: [right, size / 2], size: [size, size] },
	{ part: "ball", of: hub, shade: 5, at: [right, size / 2], size: [size / 2, size / 2] },
];

export const windows = (
	right: number,
	up: number,
	size: readonly [number, number],
	times: number,
	by: number,
): TPart[] => [
	{
		part: "box",
		of: "sky",
		shade: 5,
		at: [right, up],
		size,
		isFlat: true,
		repeat: { times, by: [by, 0] },
	},
	{
		part: "box",
		of: "sky",
		shade: 7,
		at: [right + 1, up + size[1] - 3],
		size: [Math.max(1, size[0] - 3), 2],
		isFlat: true,
		repeat: { times, by: [by, 0] },
	},
];

export const car = (paint: string): TPart[] => [
	{
		part: "shape",
		of: paint,
		shade: 4,
		points: [
			[-21, 3],
			[-22, 9],
			[-19, 11],
			[-13, 12],
			[-8, 18],
			[5, 18],
			[12, 12],
			[19, 11],
			[22, 8],
			[22, 3],
		],
	},
	{ part: "box", of: paint, shade: 2.8, at: [0, 3], size: [42, 3], isFlat: true },
	{ part: "box", of: paint, shade: 5.4, at: [0, 10], size: [38, 1], isFlat: true },
	{
		part: "shape",
		of: "sky",
		shade: 5,
		points: [
			[-11, 12],
			[-7, 17],
			[-2, 17],
			[-2, 12],
		],
	},
	{
		part: "shape",
		of: "sky",
		shade: 5,
		points: [
			[0, 12],
			[0, 17],
			[4, 17],
			[10, 12],
		],
	},
	{
		part: "bar",
		of: "sky",
		shade: 7,
		from: [-6, 13],
		to: [-3, 16],
		repeat: { times: 2, by: [8, 0] },
	},
	{
		part: "box",
		of: "metal",
		shade: 5,
		at: [-4, 8],
		size: [2, 1],
		repeat: { times: 2, by: [10, 0] },
	},
	{ part: "box", of: "light", shade: 7, glows: true, at: [20.5, 7], size: [3, 2] },
	{ part: "box", of: "bloom", shade: 3, glows: true, at: [-21, 7], size: [2, 3] },
	{ part: "box", of: "metal", shade: 4, at: [0, 2], size: [45, 2] },
	...wheel(-13, 9),
	...wheel(13, 9),
];
