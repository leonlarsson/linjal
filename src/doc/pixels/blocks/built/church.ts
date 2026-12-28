import type { IBlockRecipe } from "#/doc/pixels/recipe";

import type { TValues } from "../../settings";
import type { IMade, Model, TFacing } from "../../solid/model";
import type { T3 } from "../../solid/vector";

import {
	COURSES,
	crossOn,
	type IOpening,
	LIT,
	letIn,
	letItSnow,
	madeOf,
	openingIn,
	pinnacle,
	SLATES,
	SMALL_SLATES,
	SNOW,
	slats,
	stained,
} from "./kit";

const ALL: readonly TFacing[] = ["x", "y", "-x", "-y"];

/** What the parts of one church are made of. */
interface IDress {
	wall: IMade;
	trim: IMade;
	roof: IMade;
	spire: IMade;
	gold: IMade;
	glass: IMade;
	door: IMade;
	isLit: boolean;
}

const dressOf = ({ stone, roof, spire, metal, lit }: TValues): IDress => ({
	wall: { ...madeOf(stone, 3.8), texture: COURSES },
	trim: madeOf(stone, 5.2),
	roof: { ...madeOf(roof, 4.6), texture: SLATES },
	spire: { ...madeOf(spire, 3.4), texture: SMALL_SLATES },
	gold: { ...madeOf(metal, 4), isBare: true },
	glass: { of: "light", shade: 4, look: stained(lit === true) },
	door: { of: "brick", shade: 3, look: (u) => ({ shade: Math.floor(u) % 3 === 0 ? 1.4 : 3 }) },
	isLit: lit === true,
});

/** A long house along x with buttresses, windows between them and a steep roof. */
const nave = (
	m: Model,
	{ wall, trim, roof, gold, glass, isLit }: IDress,
	{
		length,
		width,
		height,
		ridge,
		bays,
	}: Record<"length" | "width" | "height" | "ridge" | "bays", number>,
) => {
	const step = length / bays;
	const windows = Array.from(
		{ length: bays },
		(_, i): IOpening => ({
			at: [width / 2, -length / 2 + step * (i + 0.5), 12],
			size: [8, height * 0.56],
		}),
	);
	const sides: readonly TFacing[] = ["y", "-y"];
	m.box({
		size: [length, width, height],
		...wall,
		cuts: m.hole(() => m.facing(sides, () => windows.map((one) => openingIn(m, one)))),
	});
	m.box({ size: [length + 4, width + 4, 5], ...trim, shade: (trim.shade ?? 4) - 1 });
	m.facing(sides, () => {
		for (const one of windows) {
			letIn(m, one, { filled: glass, trim, bar: true });

			if (isLit) {
				m.lamp([width / 2 + 5, one.at[1], 10], 24);
			}
		}

		for (let i = 0; i <= bays; i++) {
			const along = -length / 2 + step * i;
			m.box({ at: [width / 2 + 3, along, 0], size: [7, 5, height * 0.7], ...wall });
			m.box({
				at: [width / 2 + 2.4, along, height * 0.7],
				size: [7, 5.6, 5],
				top: [0.4, 1],
				...trim,
			});
			pinnacle(m, [width / 2 + 1, along, height * 0.7 + 3], 4.4, 18, trim, gold);
		}

		m.box({ at: [width / 2 + 1, 0, height - 2], size: [3, length + 2, 2.4], ...trim });
	});
	m.roof({ at: [0, 0, height], size: [length + 2, width + 7, ridge], ...roof });
	m.box({ at: [0, 0, height + ridge], size: [length, 2.6, 2.8], ...trim });

	for (let x = -length / 2 + 4; x < length / 2; x += 6) {
		m.ball({ at: [x, 0, height + ridge + 4], size: 1.1, ...trim });
	}

	m.facing(["x", "-x"], () => {
		// The gable, its round window and the coping up its sides.
		const end = length / 2;
		const eye = (from: number, to: number, thick: number, made: IMade) =>
			m.beam({
				from: [from, 0, height + ridge * 0.3],
				to: [to, 0, height + ridge * 0.3],
				thick,
				sides: 12,
				...made,
			});
		m.slab({
			at: [end - 1, 0, height],
			points: [
				[-width / 2, 0],
				[width / 2, 0],
				[0, ridge - 1],
			],
			thick: 3,
			...wall,
			cuts: m.hole(() => eye(end - 9, end + 9, 13, wall)),
		});
		eye(end - 2.4, end - 1.6, 13, glass);
		m.beam({
			from: [end, 0, height + ridge * 0.3],
			to: [end + 1.4, 0, height + ridge * 0.3],
			thick: 16.5,
			sides: 12,
			...trim,
			cuts: m.hole(() => eye(end - 9, end + 9, 13, trim)),
		});

		for (const side of [1, -1]) {
			m.beam({
				from: [end + 1.4, side * (width / 2 + 4), height - 1],
				to: [end + 1.4, 0, height + ridge + 2],
				thick: 3.4,
				...trim,
			});
		}

		crossOn(m, [end + 1.4, 0, height + ridge + 1], 13, gold);
	});
};

/** A spire of eight sides with buds up its edges and bands round it. */
const spireOn = (m: Model, at: T3, radius: number, tall: number, { spire, trim, gold }: IDress) =>
	m.within(at, 0, () => {
		m.post({ radius, top: 0.6, height: tall, sides: 8, ...spire });

		for (let i = 0; i < 8; i++) {
			const angle = ((i + 0.5) / 8) * Math.PI * 2;
			const out = radius / Math.cos(Math.PI / 8);
			const upTo = (t: number, by = 1): T3 => [
				Math.cos(angle) * out * (1 - t) * by,
				Math.sin(angle) * out * (1 - t) * by,
				tall * t,
			];
			m.beam({ from: upTo(0), to: upTo(1), thick: 1.8, ...trim });

			for (let t = 0.1; t < 0.95; t += 6.5 / tall) {
				m.ball({ at: upTo(t, 1.08), size: 1.6 - t * 0.7, ...trim });
			}
		}

		for (const t of [0.3, 0.55, 0.78]) {
			m.post({
				at: [0, 0, tall * t],
				radius: radius * (1 - t) + 1.1,
				height: 1.5,
				sides: 8,
				...gold,
			});
		}

		m.ball({ at: [0, 0, tall], size: 2, ...gold });
		crossOn(m, [0, 0, tall], 14, gold);
	});

const tower = (m: Model, at: T3, width: number, height: number, tall: number, dress: IDress) =>
	m.within(at, 0, () => {
		const { wall, trim, glass, gold, isLit } = dress;
		const low: IOpening = { at: [width / 2, 0, 14], size: [9, Math.min(34, height * 0.4)] };
		const belfry = [-1, 1].map(
			(side): IOpening => ({
				at: [width / 2, side * width * 0.2, height * 0.66],
				size: [width * 0.21, height * 0.26],
			}),
		);
		const isTall = height > 60;
		m.box({
			size: [width, width, height],
			...wall,
			cuts: m.hole(() =>
				m.facing(ALL, () => {
					for (const one of isTall ? [low, ...belfry] : belfry) {
						openingIn(m, one);
					}
				}),
			),
		});
		m.facing(ALL, () => {
			if (isTall) {
				letIn(m, low, { filled: glass, trim, bar: true });
				m.box({ at: [width / 2 + 0.6, 0, height * 0.56], size: [2.4, width + 3, 2.4], ...trim });
			}

			for (const one of belfry) {
				letIn(m, one, { filled: { ...trim, look: slats }, trim, sill: false });
			}

			m.box({ at: [width / 2 + 1, 0, height - 2], size: [3.4, width + 5, 3], ...trim });

			for (let along = -width / 2 + 1; along < width / 2; along += 5) {
				m.box({ at: [width / 2 + 1.6, along, height + 1], size: [1.6, 2.6, 4], ...trim });
			}

			// A gable at the spire's foot, with a light in it.
			const dormer: IOpening = {
				at: [width / 2 - 0.4, 0, height + 3],
				size: [width * 0.18, width * 0.42],
			};
			m.slab({
				at: [width / 2 - 1.4, 0, height + 1],
				points: [
					[-width * 0.2, 0],
					[width * 0.2, 0],
					[width * 0.2, width * 0.24],
					[0, width * 0.7],
					[-width * 0.2, width * 0.24],
				],
				thick: 2,
				...trim,
				cuts: m.hole(() => openingIn(m, dormer)),
			});
			m.slab({
				at: [width / 2 - 2.2, 0, height + 3],
				points: [
					[-3, 0],
					[3, 0],
					[3, width * 0.24],
					[0, width * 0.42],
					[-3, width * 0.24],
				],
				thick: 0.8,
				...glass,
			});
		});

		for (const x of [1, -1]) {
			for (const y of [1, -1]) {
				const corner: T3 = [(x * width) / 2, (y * width) / 2, 0];
				m.box({ at: corner, size: [7, 7, height * 0.82], ...wall });
				m.box({
					at: [corner[0], corner[1], height * 0.82],
					size: [7.4, 7.4, 4],
					top: 0.6,
					...trim,
				});
				pinnacle(m, [corner[0], corner[1], height - 5], 6, 30, trim, gold);
			}
		}

		spireOn(m, [0, 0, height], width * 0.42, tall, dress);

		if (isLit && isTall) {
			m.lamp([width / 2 + 5, 0, 12], 26);
			m.within([0, 0, 0], 90, () => m.lamp([width / 2 + 5, 0, 12], 26));
		}
	});

/** The door in a gable of its own, with steps up to it. */
const porch = (m: Model, { wall, trim, door, gold, isLit }: IDress) => {
	const way: IOpening = { at: [7, 0, 4], size: [14, 30] };
	m.slab({
		points: [
			[-12, 0],
			[12, 0],
			[12, 28],
			[0, 50],
			[-12, 28],
		],
		thick: 14,
		...wall,
		cuts: m.hole(() => openingIn(m, way, 5)),
	});
	m.slab({
		at: [2.4, 0, 0],
		points: [
			[-8, 0],
			[8, 0],
			[8, 30],
			[-8, 30],
		],
		thick: 1,
		...door,
	});
	letIn(m, way, { filled: door, trim, sill: false });

	for (const side of [1, -1]) {
		m.beam({ from: [7.6, side * 14, 26], to: [7.6, 0, 52], thick: 3, ...trim });
		m.box({ at: [9, side * 10.6, 17], size: [2, 2, 4], of: "light", shade: 6, glows: true });
	}

	for (let i = 0; i < 3; i++) {
		m.box({ at: [9 + i * 2, 0, 0], size: [8, 26 + i * 4, 4 - i * 1.3], ...trim });
	}

	crossOn(m, [7.6, 0, 52], 12, gold);

	if (isLit) {
		m.lamp([13, 0, 16], 40);
	}
};

export const CHURCH: IBlockRecipe = {
	id: "great-church",
	name: "Great church",
	tags: "cathedral gothic abbey minster spire tower stained glass medieval isometric",
	about:
		"A stone church seen from above on its corner, with a steep slate roof, colored windows lit from inside, buttresses and tall spires.",
	settings: [
		{ id: "towers", name: "Towers", kind: "number", starts: 2, least: 0, most: 2, step: 1 },
		{ id: "bays", name: "Windows along it", kind: "number", starts: 5, least: 2, most: 7, step: 1 },
		{ id: "hasWing", name: "Side wing", kind: "switch", starts: true },
		{ id: "stone", name: "Stone", kind: "color", starts: "stone" },
		{ id: "roof", name: "Roof", kind: "color", starts: "stone" },
		{ id: "spire", name: "Spires", kind: "color", starts: "cloth" },
		{ id: "metal", name: "Crosses", kind: "color", starts: "light" },
		LIT,
		SNOW,
	],
	versions: [
		{
			id: "chapel",
			name: "Chapel",
			tags: "small village church",
			about: "A small stone chapel with three windows along it and one spire over its door.",
			sets: { towers: 0, bays: 3, hasWing: false },
		},
	],
	parts: [],
	solid: (m, values) => {
		const dress = dressOf(values);
		const bays = Number(values.bays);
		const towers = Number(values.towers);
		const length = bays * 24;
		const front = length / 2;
		letItSnow(m, values);
		nave(m, dress, { length, width: 44, height: 58, ridge: 42, bays });

		if (values.hasWing) {
			const across: T3 = [-length * 0.14, 0, 0];
			m.within(across, 90, () =>
				nave(m, dress, { length: 96, width: 40, height: 58, ridge: 38, bays: 4 }),
			);
			tower(m, [across[0], 0, 72], 18, 30, 62, dress);
		} else if (towers === 0) {
			tower(m, [front - 14, 0, 72], 18, 30, 50, dress);
		}

		const isPair = towers === 2;

		for (const side of isPair ? [1, -1] : towers === 1 ? [0] : []) {
			tower(m, [front + 8, side * 25, 0], 34, 104, 92, dress);
		}

		m.within([front + (towers === 1 ? 28 : isPair ? 26 : 6), 0, 0], 0, () => porch(m, dress));
	},
};
