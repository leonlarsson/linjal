import { type IBlockRecipe, SIDE, type TSetting } from "../../block";
import type { IMade, Model } from "../../solid/model";
import type { T3 } from "../../solid/vector";

import {
	FIELDSTONE,
	type IOpening,
	LIT,
	letIn,
	letItSnow,
	madeOf,
	openingIn,
	panes,
	SLATES,
	SNOW,
} from "./kit";

const ROOFING: TSetting = {
	id: "roofing",
	name: "Roofing",
	kind: "choice",
	starts: "slates",
	choices: [
		{ id: "slates", name: "Slates", sets: { roof: "stone" } },
		{ id: "tiles", name: "Tiles", sets: { roof: "brick" } },
		{ id: "shakes", name: "Wooden shakes", sets: { roof: "wood" } },
		{ id: "straw", name: "Straw", sets: { roof: "sand" } },
	],
};

const STRAW: IMade["texture"] = {
	id: "",
	name: "",
	of: "sand",
	layout: { kind: "rows", heights: [7, 9], widths: [90] },
	vary: 0.4,
	joint: 1.3,
	grain: [1.2, 6, 1.5],
	relief: 0.3,
};

const roofOf = (roof: unknown, roofing: unknown): IMade => ({
	...madeOf(roof, roofing === "straw" ? 4 : 4.2),
	texture: roofing === "straw" ? STRAW : roofing === "tiles" ? "roof-tiles" : SLATES,
});

/** A chimney of stones with a pot on it, and smoke when someone's in. */
const chimney = (m: Model, at: T3, tall: number, stone: IMade, isLit: boolean) =>
	m.within(at, 0, () => {
		m.box({ size: [9, 9, tall], ...stone });
		m.box({ at: [0, 0, tall], size: [11.5, 11.5, 2.4], ...stone, texture: undefined, shade: 5 });
		m.post({ at: [0, 0, tall + 2.4], radius: 2.2, top: 1.8, height: 4, of: "brick", shade: 3.6 });
		if (isLit) {
			for (let i = 0; i < 4; i++) {
				m.ball({
					at: [i * 1.2 + m.between(-0.8, 0.8), -i * 1.6, tall + 9 + i * 4.4],
					size: 1.4 + i * 0.55,
					of: "metal",
					shade: 4.4 - i * 0.5,
					isBare: true,
				});
			}
		}
	});

/** Beams on a wall that faces x: posts, rails and a brace in each outer bay. */
const timbers = (
	m: Model,
	out: number,
	width: number,
	from: number,
	to: number,
	beam: IMade,
	hasRail = true,
) => {
	const tall = to - from;
	for (const up of hasRail ? [from, from + tall * 0.55, to - 1.6] : [from, to - 1.6]) {
		m.box({ at: [out, 0, up], size: [1.4, width, 2], ...beam });
	}
	const bays = Math.max(Math.round(width / 13), 2);
	for (let i = 0; i <= bays; i++) {
		m.box({ at: [out, -width / 2 + (width * i) / bays, from], size: [1.5, 2, tall], ...beam });
	}
	for (const side of [1, -1]) {
		m.beam({
			from: [out, (side * width) / 2, from + tall * 0.55],
			to: [out, side * (width / 2 - width / bays), from + 1],
			thick: 1.7,
			...beam,
		});
	}
};

export const TIMBER_HOUSE: IBlockRecipe = {
	id: "timber-house",
	name: "Timber house",
	tags: "cottage half-timbered farmhouse village medieval tudor isometric",
	about:
		"A village house seen from above on its corner, stone below and plaster between dark beams above, with a steep roof and a smoking chimney.",
	settings: [
		SIDE,
		{
			id: "length",
			name: "Length",
			kind: "number",
			starts: [52, 68],
			least: 36,
			most: 110,
			step: 2,
		},
		{ id: "storeys", name: "Storeys", kind: "number", starts: 1, least: 1, most: 3, step: 1 },
		{ id: "walls", name: "Walls", kind: "color", starts: "sand" },
		{ id: "stone", name: "Stone", kind: "color", starts: "stone" },
		{ id: "beams", name: "Beams", kind: "color", starts: "wood-2" },
		ROOFING,
		{ id: "roof", name: "Roof", kind: "color", starts: "stone" },
		{ id: "hasDormer", name: "Dormer", kind: "switch", starts: 0.6 },
		{ id: "hasChimney", name: "Chimney", kind: "switch", starts: true },
		LIT,
		SNOW,
	],
	versions: [
		{
			id: "inn",
			name: "Inn",
			tags: "tavern pub",
			about: "A long inn of two storeys with a sign over its door.",
			sets: { length: 84, storeys: 2, hasDormer: true },
		},
	],
	parts: [],
	solid: (m, values) => {
		const { walls, stone, beams, roof, roofing, lit, hasDormer, hasChimney } = values;
		const isLit = lit === true;
		const length = Number(values.length);
		const storeys = Number(values.storeys);
		const width = 40;
		const foot = 18;
		const high = foot + storeys * 17;
		const ridge = 34;
		const plaster: IMade = madeOf(walls, 3.4);
		const rock: IMade = { ...madeOf(stone, 4), texture: FIELDSTONE };
		const beam: IMade = { ...madeOf(beams, 4), isBare: true };
		const glass: IMade = { of: "light", shade: 4, look: panes(isLit) };
		const door: IMade = {
			of: "wood",
			shade: 3.4,
			look: (u) => ({ shade: Math.floor(u) % 3 === 0 ? 1.6 : 3.4 }),
		};
		letItSnow(m, values);
		// Upstairs stands out over the stones a little.
		const long = Math.max(Math.round(length / 22), 2);
		const upstairs = Array.from(
			{ length: storeys * long },
			(_, i): IOpening => ({
				at: [
					width / 2 + 1,
					-length / 2 + (length / long) * ((i % long) + 0.5),
					foot + 5 + Math.floor(i / long) * 17,
				],
				size: [8, 9],
				isPointed: false,
			}),
		);
		const below: IOpening = { at: [width / 2, length * 0.26, 6], size: [8, 9], isPointed: false };
		m.box({
			size: [length, width, foot],
			...rock,
			cuts: m.hole(() => m.facing(["y", "-y"], () => openingIn(m, below))),
		});
		m.box({
			at: [0, 0, foot],
			size: [length + 2, width + 2, high - foot],
			...plaster,
			cuts: m.hole(() => m.facing(["y", "-y"], () => upstairs.map((one) => openingIn(m, one)))),
		});
		m.facing(["y", "-y"], () => {
			for (let i = 0; i < storeys; i++) {
				timbers(m, width / 2 + 1.4, length + 2, foot + i * 17, foot + (i + 1) * 17, beam, false);
			}
			for (const one of [...upstairs, below]) {
				letIn(m, one, {
					filled: glass,
					trim: { ...beam, shade: (beam.shade ?? 4) + 1 },
					deep: 0.4,
				});
			}
			if (isLit) {
				m.lamp([width / 2 + 5, below.at[1], 10], 26);
			}
		});
		m.facing(["x", "-x"], () => {
			const end = length / 2 + 1;
			for (let i = 0; i < storeys; i++) {
				timbers(m, end + 0.4, width + 2, foot + i * 17, foot + (i + 1) * 17, beam);
			}
			const loft: IOpening = { at: [end, 0, high + 6], size: [7, 10], isPointed: false };
			m.slab({
				at: [end - 1.5, 0, high],
				points: [
					[-width / 2 - 1, 0],
					[width / 2 + 1, 0],
					[0, ridge],
				],
				thick: 3,
				...plaster,
				cuts: m.hole(() => openingIn(m, loft)),
			});
			letIn(m, loft, { filled: glass, trim: beam, deep: 0.4 });
			for (const side of [1, -1]) {
				m.box({ at: [end + 0.5, side * 8, high], size: [1.5, 2, ridge * 0.55], ...beam });
				m.beam({
					from: [end + 3.4, side * (width / 2 + 5), high - 3],
					to: [end + 3.4, 0, high + ridge + 1.6],
					thick: 2.6,
					...beam,
				});
			}
		});
		// The door is in the gable that faces the front.
		const way: IOpening = { at: [length / 2, 0, 0], size: [10, 16], isPointed: false };
		m.slab({
			at: [length / 2 + 0.4, 0, 0],
			points: [
				[-5, 0],
				[5, 0],
				[5, 15],
				[-5, 15],
			],
			thick: 1,
			...door,
		});
		letIn(m, { ...way, at: [length / 2 + 0.6, 0, 0] }, { filled: door, trim: beam, sill: false });
		m.box({ at: [length / 2 + 3, 0, 0], size: [6, 14, 1.6], ...rock, texture: undefined });
		if (isLit) {
			m.box({
				at: [length / 2 + 2.6, 9, 11],
				size: [2.2, 2.2, 3.4],
				of: "light",
				shade: 6.4,
				glows: true,
			});
			m.lamp([length / 2 + 6, 8, 11], 34);
		}
		m.roof({
			at: [0, 0, high - 1.5],
			size: [length + 10, width + 13, ridge + 4],
			thick: 3,
			...roofOf(roof, roofing),
		});
		m.box({ at: [0, 0, high + ridge + 4.6], size: [length + 10, 3, 2], ...madeOf(roof, 5) });
		if (hasDormer) {
			m.within([length * 0.1, 0, high + 11], 90, () => {
				const out = width / 2 - 2;
				const eye: IOpening = { at: [out, 0, 2], size: [8, 9], isPointed: false };
				m.box({
					at: [out - 9, 0, 0],
					size: [18, 14, 13],
					...plaster,
					cuts: m.hole(() => openingIn(m, eye)),
				});
				letIn(m, eye, { filled: glass, trim: beam, deep: 0.4 });
				m.roof({ at: [out - 10, 0, 12], size: [25, 20, 11], ...roofOf(roof, roofing) });
				m.slab({
					at: [out - 1, 0, 12],
					points: [
						[-7, 0],
						[7, 0],
						[0, 10],
					],
					thick: 2,
					...plaster,
				});
			});
		}
		if (hasChimney) {
			chimney(m, [-length * 0.28, -6, 0], high + ridge + 16, rock, isLit);
		}
		if (length > 80) {
			// A board on an arm over the way.
			m.beam({ from: [length / 2, -12, 24], to: [length / 2 + 14, -12, 24], thick: 1.6, ...beam });
			m.box({
				at: [length / 2 + 9, -12, 14],
				size: [8, 1.4, 8],
				...madeOf(walls, 4),
				isBare: true,
			});
		}
	},
};

export const SMITHY: IBlockRecipe = {
	id: "smithy",
	name: "Smithy",
	tags: "blacksmith forge workshop anvil shed isometric",
	about:
		"An open workshop of posts under a hipped roof, with a glowing forge, an anvil and a chimney.",
	settings: [
		SIDE,
		{ id: "stone", name: "Stone", kind: "color", starts: "stone" },
		{ id: "beams", name: "Beams", kind: "color", starts: "wood-2" },
		ROOFING,
		{ id: "roof", name: "Roof", kind: "color", starts: "stone" },
		{ ...LIT, name: "Forge burns" },
		SNOW,
	],
	parts: [],
	solid: (m, values) => {
		const { stone, beams, roof, roofing, lit } = values;
		const rock: IMade = { ...madeOf(stone, 4), texture: FIELDSTONE };
		const beam: IMade = { ...madeOf(beams, 4), isBare: true };
		letItSnow(m, values);
		m.box({ size: [48, 48, 1.4], ...madeOf(stone, 3.4), texture: "flagstones" });
		m.box({ at: [-21, 0, 0], size: [5, 44, 26], ...rock });
		m.box({ at: [0, -21, 0], size: [44, 5, 26], ...rock });
		for (const [x, y] of [
			[21, 21],
			[21, -1],
			[21, -21],
			[-1, 21],
			[-21, 21],
		] as const) {
			m.box({ at: [x, y, 0], size: [3.4, 3.4, 27], ...beam });
			m.beam({
				from: [x, y, 19],
				to: [x === 21 ? x : x + 6, y === 21 ? y : y + 6, 26],
				thick: 1.8,
				...beam,
			});
		}
		m.box({ at: [0, 0, 26], size: [54, 54, 2], ...beam });
		m.box({ at: [0, 0, 28], size: [58, 58, 26], top: 0.12, ...roofOf(roof, roofing) });
		m.box({ at: [-8, -12, 0], size: [16, 13, 10], ...rock });
		m.box({
			at: [-8, -12, 10],
			size: [12, 9, 1.6],
			of: lit ? "light" : "stone",
			shade: lit ? 5.4 : 1,
			glows: lit === true,
		});
		m.box({ at: [-8, -14, 22], size: [11, 11, 44], ...rock });
		m.post({ at: [9, 9, 0], radius: 3.4, height: 6, of: "wood", shade: 3 });
		m.box({ at: [9, 9, 6], size: [4, 8, 1.6], of: "metal", shade: 2.4 });
		m.box({ at: [9, 10, 7.6], size: [4, 9, 2], of: "metal", shade: 3.4 });
		if (lit) {
			m.lamp([2, 2, 14], 46);
		}
	},
};
