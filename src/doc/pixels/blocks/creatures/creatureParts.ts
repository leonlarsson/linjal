import { type TPart } from "#/doc/pixels/block/recipe";
import { type TMaterial } from "#/doc/pixels/paint/ramps";

type TKey = Readonly<Record<string, readonly [TMaterial, number, glows?: boolean]>>;

export const K: TKey = { k: ["metal", 0], w: ["stone", 7] };

/** What people wear, a row to a line from the shoulders down: 12 across, so arms hang at the sides. */
const SHIRT = [
	"..44444444..",
	".4444444444.",
	"445444444544",
	"442444444244",
	"442444444244",
	"442444444244",
	"..33333333..",
];

const LEGS = ["..44444444..", "..44422444..", "..444..444..", "..333..333.."];

/** Head and hands are one part, so a face and its hands are the same skin. */
const SKIN = [
	"...555555...",
	"..55555555..",
	"..55k55k55..",
	"..55k55k55..",
	"..55555555..",
	"...444444...",
	"....3333....",
	"............",
	"............",
	"............",
	"............",
	"............",
	"............",
	"44........44",
	"44........44",
];

const HAIR = ["...444444...", "..45555554..", ".4444444444.", ".4434444344.", ".34......43."];

export const LONG = [
	".44......44.",
	".44......44.",
	".44......44.",
	".444....444.",
	".34......43.",
];

export const SHOES = [".444....444.", ".444....444."];

export const shirt = (of: string, shade: number): TPart => ({
	part: "pixels",
	of,
	shade,
	at: [0, 6],
	rows: SHIRT,
});

export const legs = (of: string, shade: number): TPart => ({
	part: "pixels",
	of,
	shade,
	at: [0, 2],
	rows: LEGS,
});

export const shoes: TPart = { part: "pixels", of: "wood", shade: 1.6, rows: SHOES };

export const skin: TPart = {
	part: "pixels",
	of: "skin",
	shade: [2.2, 5],
	at: [0, 5],
	rows: SKIN,
	key: K,
};

export const hair: TPart = {
	part: "pixels",
	of: "$hair",
	shade: [1.2, 3],
	at: [0, 17],
	rows: HAIR,
};

export const HAIRS = "wood|light|metal|brick|wood";

export const CLOTHES = "cloth|brick|leaf|bloom|water|light|sand";

export const bear = (coat: string, light: number): TPart[] => [
	{ part: "tube", of: coat, shade: light - 1.6, at: [-6, 0], size: [6, 9] },
	{ part: "tube", of: coat, shade: light - 1.6, at: [11, 0], size: [6, 9] },
	{ part: "ball", of: coat, shade: light, at: [-3, 13], size: [32, 18] },
	{ part: "ball", of: coat, shade: light, at: [6, 14.5], size: [15, 16] },
	{ part: "tube", of: coat, shade: light - 0.4, at: [-13, 0], size: [8, 11], top: 10 },
	{ part: "tube", of: coat, shade: light - 0.4, at: [5, 0], size: [7, 11], top: 9 },
	{ part: "ball", of: coat, shade: light - 0.6, at: [10, 22.5], size: [5, 5] },
	{ part: "ball", of: coat, shade: light + 0.2, at: [14, 18], size: [14, 12] },
	{ part: "ball", of: coat, shade: light, at: [16, 23.5], size: [5, 5] },
	{ part: "ball", of: coat, shade: light + 1.4, at: [20, 16], size: [9, 7] },
	{
		part: "pixels",
		at: [21, 16],
		rows: ["......44", "4.....44", "........"],
		of: "metal",
		shade: 0,
	},
];
