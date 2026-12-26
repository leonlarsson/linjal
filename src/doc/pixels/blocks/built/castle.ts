import type { IBlockRecipe } from "../../block";
import { archOf, type IMade, type Model } from "../../solid/model";
import type { T3 } from "../../solid/vector";

import { COURSES, FIELDSTONE, LIT, letItSnow, madeOf, ROCK, SMALL_SLATES, SNOW } from "./kit";
import { fir } from "./nature";

/**
 * A castle, as a king might have dreamed it: seen from the ground, so x runs to the right and
 * its front faces "-y". What's built facing the front is said as how far out, along and up.
 */

interface IDress {
	wall: IMade;
	trim: IMade;
	roof: IMade;
	gate: IMade;
	gold: IMade;
	/** The foundations. */
	base: IMade;
	/** Glass, and now and then a window with someone in. */
	glass: () => IMade;
}

/** One window, or two under one arch, a little proud of its wall. */
const windowAt = (
	m: Model,
	{ trim, glass }: IDress,
	[out, along, up]: T3,
	[wide, tall]: readonly [number, number] = [3, 6],
	isDouble = false,
) => {
	const all = isDouble ? wide * 2 + 1 : wide;
	m.slab({
		at: [out, along, up - 0.8],
		points: archOf(all + 2, tall + 2, false),
		thick: 0.8,
		...trim,
	});
	const made = glass();
	for (const side of isDouble ? [-1, 1] : [0]) {
		m.slab({
			at: [out + 0.6, along + (side * (wide + 1)) / 2, up],
			points: archOf(wide, tall, false),
			thick: 0.6,
			...made,
		});
	}
	m.box({ at: [out + 0.6, along, up - 1.4], size: [1.8, all + 2, 1.2], ...trim });
};

const finial = (m: Model, { gold }: IDress, at: T3, tall: number) => {
	m.beam({ from: at, to: [at[0], at[1], at[2] + tall], thick: 1.1, ...gold });
	m.ball({ at: [at[0], at[1], at[2] + tall * 0.35], size: 1.3, ...gold });
};

interface ITower {
	radius: number;
	height: number;
	/** How tall its pointed roof is. */
	cone: number;
	/** How far its gallery stands out; 0 for none. */
	gallery?: number;
	/** At what heights there are windows. */
	windows?: readonly number[];
	made?: IMade;
}

/** A round tower with a gallery on corbels and a pointed roof. */
const tower = (
	m: Model,
	dress: IDress,
	at: T3,
	{ radius, height, cone, gallery = 0, windows = [], made = dress.wall }: ITower,
) =>
	m.within(at, 0, () => {
		const { trim, roof } = dress;
		m.post({ radius, height, ...made });
		m.post({ radius: radius + 0.9, height: 1.6, at: [0, 0, height * 0.52], ...trim });
		for (const up of windows) {
			for (const angle of [238, 292, 340]) {
				m.within([0, 0, 0], angle, () =>
					windowAt(m, dress, [radius * 0.985, 0, up], [Math.min(radius * 0.32, 3), 5.4]),
				);
			}
		}
		const out = radius + gallery;
		if (gallery > 0) {
			// Small arches carry it, dark between them.
			m.post({
				at: [0, 0, height - 9],
				radius: radius + 0.2,
				top: out,
				height: 5,
				...trim,
				shade: 3.2,
			});
			m.post({ at: [0, 0, height - 4], radius: out, height: 4, ...made });
			const teeth = Math.max(Math.round(out * 1.15), 8);
			for (let i = 0; i < teeth; i++) {
				m.within([0, 0, 0], (i / teeth) * 360, () => {
					m.box({ at: [out - 0.8, 0, height], size: [1.8, 2.5, 3], ...trim });
					m.box({ at: [out - 0.4, 0, height - 8], size: [2, 1.3, 4], ...trim });
				});
			}
		} else {
			m.post({ at: [0, 0, height - 2], radius: radius + 1, height: 2.4, ...trim });
		}
		const eaves = gallery > 0 ? radius * 0.86 : radius + 1.8;
		if (gallery > 0) {
			m.post({ at: [0, 0, height], radius: radius * 0.74, height: 7, ...made });
		}
		const foot = height + (gallery > 0 ? 7 : 0.4);
		m.post({ at: [0, 0, foot], radius: eaves, top: eaves * 0.72, height: cone * 0.18, ...roof });
		m.post({
			at: [0, 0, foot + cone * 0.18],
			radius: eaves * 0.72,
			top: 0.35,
			height: cone * 0.82,
			...roof,
		});
		finial(m, dress, [0, 0, foot + cone - 1], 8);
	});

interface IWing {
	size: T3;
	ridge: number;
	/** At what heights its windows are, and how many across. */
	rows: readonly number[];
	count: number;
	isDouble?: boolean;
	/** Dormers along its roof. */
	dormers?: number;
	made?: IMade;
}

/** A long house whose ridge runs along the front, with a stepped gable at its end. */
const wing = (
	m: Model,
	dress: IDress,
	at: T3,
	{ size: [long, deep, tall], ridge, rows, count, isDouble, dormers = 0, made = dress.wall }: IWing,
) =>
	m.within(at, 0, () => {
		const { trim, roof } = dress;
		m.box({ size: [long, deep, tall], ...made });
		m.roof({ at: [0, 0, tall], size: [long + 1, deep + 5, ridge], thick: 1.6, ...roof });
		m.facing(["-y"], () => {
			const out = deep / 2;
			for (const up of rows) {
				m.box({ at: [out + 0.3, 0, up - 5], size: [1.2, long, 1], ...trim, shade: 4.6 });
				for (let i = 0; i < count; i++) {
					windowAt(
						m,
						dress,
						[out, -long / 2 + (long / count) * (i + 0.5), up],
						[2.6, 6.4],
						isDouble,
					);
				}
			}
			// A cornice on small brackets under the eaves.
			m.box({ at: [out + 0.8, 0, tall - 2.4], size: [2.4, long, 2.2], ...trim });
			for (let along = -long / 2 + 1.5; along < long / 2; along += 3.4) {
				m.box({ at: [out + 0.6, along, tall - 4.6], size: [1.6, 1.4, 2.2], ...trim, shade: 4.2 });
			}
			for (let i = 0; i < dormers; i++) {
				const along = -long / 2 + (long / dormers) * (i + 0.5);
				m.within([out - 3.5, along, tall + 3.4], 0, () => {
					m.box({ size: [7, 6, 6.4], ...made });
					windowAt(m, dress, [3.6, 0, 1.4], [2.4, 4]);
					m.box({ at: [-0.4, 0, 6.4], size: [9, 7.6, 6.5], top: [0.7, 0], ...roof });
				});
			}
		});
		m.facing(["x"], () => {
			const end = long / 2;
			const steps = Math.max(Math.round(ridge / 5), 3);
			for (let i = 0; i < steps; i++) {
				const wide = (deep + 5) * (1 - i / steps);
				const step = (ridge + 4) / steps;
				m.box({ at: [end, 0, tall + step * i], size: [2.6, wide, step], ...made });
				m.box({ at: [end, 0, tall + step * (i + 1) - 0.8], size: [3.4, wide + 0.8, 1.3], ...trim });
			}
			for (const up of rows) {
				const across = Math.max(Math.round(deep / 12), 2);
				for (let i = 0; i < across; i++) {
					windowAt(
						m,
						dress,
						[end, -deep / 2 + (deep / across) * (i + 0.5), up],
						[2.6, 6.4],
						isDouble,
					);
				}
			}
			windowAt(m, dress, [end + 1.3, 0, tall + ridge * 0.22], [2.6, 7], true);
		});
	});

/** The gatehouse of red brick, with a way through it between two round towers. */
const gatehouse = (m: Model, dress: IDress, at: T3) =>
	m.within(at, 0, () => {
		const { gate, trim, roof } = dress;
		m.box({ size: [36, 26, 36], ...gate });
		m.roof({ at: [0, 0, 36], size: [37, 30, 15], thick: 1.4, ...roof });
		m.facing(["-y"], () => {
			const out = 13;
			m.box({ at: [out + 0.4, 0, 19], size: [1.4, 36, 1.6], ...trim });
			m.box({ at: [out + 0.6, 0, 34], size: [2, 36, 2.4], ...trim });
			// A stepped gable of pale stone over the way in.
			for (let i = 0; i < 5; i++) {
				m.box({ at: [out - 1, 0, 34 + i * 4.4], size: [3, 23 - i * 5, 4.6], ...dress.wall });
				m.box({ at: [out - 1, 0, 38 + i * 4.4], size: [4, 24 - i * 5, 1.2], ...trim });
			}
			windowAt(m, dress, [out + 0.6, 0, 40], [2.6, 6], true);
			for (const along of [-7.5, 0, 7.5]) {
				windowAt(m, dress, [out, along, 23.5], [2.8, 6.4]);
			}
			m.slab({ at: [out, 0, 0], points: archOf(16, 17.6, false), thick: 1.6, ...trim });
			m.slab({
				at: [out + 0.8, 0, 0],
				points: archOf(11.6, 15, false),
				thick: 1,
				of: "wood",
				shade: 1.4,
			});
			m.slab({
				at: [out + 1.4, 0, 0],
				points: archOf(5.6, 9.6, false),
				thick: 0.6,
				of: "wood",
				shade: 0.4,
			});
		});
		m.facing(["x"], () => {
			for (const along of [-5, 5]) {
				windowAt(m, dress, [18, along, 23.5], [2.8, 6.4]);
			}
		});
		for (const x of [-18, 18]) {
			tower(m, dress, [x, -11, 0], {
				radius: 5.4,
				height: 41,
				cone: 21,
				windows: [12, 26],
				made: gate,
			});
		}
	});

/** How far out the hill is at each height, from its foot to its level top. */
const HILL = [
	[1, -40],
	[0.95, -29],
	[0.88, -15],
	[0.79, -2],
	[0.75, 0],
] as const;
const HILL_SIZE = [386, 178] as const;
const HILL_AT = [-8, 10] as const;

/** Where the hill's front is, so far along and so high. */
const onHill = (x: number, up: number): T3 => {
	const at = Math.max(
		HILL.findIndex(([, height]) => height >= up),
		1,
	);
	const [[wide, low], [narrow, high]] = [HILL[at - 1], HILL[at]];
	const share = wide + ((narrow - wide) * (up - low)) / (high - low);
	const [halfX, halfY] = [(HILL_SIZE[0] / 2) * share, (HILL_SIZE[1] / 2) * share];
	const along = Math.min(Math.abs(x - HILL_AT[0]) / halfX, 1);
	return [x, HILL_AT[1] - halfY * (1 - along ** 4) ** 0.25, up];
};

/** The way up: from the gate over the level ground, then slanting down to the hill's left foot. */
const roadOf = (): T3[] => {
	const edge = onHill(-118, 0);
	const level = Array.from({ length: 24 }, (_, i): T3 => {
		const t = i / 24;
		return [-110 - 8 * t ** 2, -18 + (edge[1] + 18) * t, 0];
	});
	const down = Array.from({ length: 60 }, (_, i) => {
		const t = i / 59;
		return onHill(-118 - 62 * Math.sin((t * Math.PI) / 2), -40 * t ** 1.2);
	});
	return [...level, ...down];
};

/** What the castle stands on: it all, with room before its gate. */
const groundUnder = (m: Model, ground: string, { base, trim }: IDress) => {
	if (ground === "walls") {
		m.box({ at: [-7, 9, -26], size: [276, 92, 24], top: [0.97, 0.92], ...base });
		m.box({ at: [-7, 9, -2], size: [270, 87, 2], ...trim, shade: 4.8 });
	}
	if (ground !== "hill") {
		return;
	}
	m.mound({
		at: [HILL_AT[0], HILL_AT[1], 0],
		size: HILL_SIZE,
		steps: HILL,
		of: "leaf",
		shade: 4.2,
		texture: "grass",
	});
	const road = roadOf();
	for (const at of road) {
		m.ball({ at, size: [6, 4.4, 1.7], of: "sand", shade: 3.7 + m.between(-0.35, 0.35) });
	}
	const isByRoad = ([x, y, z]: T3, room: number) =>
		road.some((at) => Math.hypot(at[0] - x, (at[1] - y) * 0.7, at[2] - z) < room);

	// Rock breaks through where the slope is steepest, a few pieces to each place.
	for (const x of [-62, 30, 92, 148]) {
		for (let i = 0; i < 4; i++) {
			const at = onHill(x + (i - 1.5) * 9 + m.between(-3, 3), m.between(-34, -22));
			m.boulder({
				at: [at[0], at[1] + 5, at[2] - 5],
				size: [m.between(11, 18), 14, m.between(12, 24)],
				of: "stone",
				shade: 4 + m.between(-0.5, 0.4),
				texture: ROCK,
				faces: 14,
			});
		}
	}
	// Bushes along the walls.
	for (let x = -84; x < 132; x += m.between(7, 14)) {
		const size = m.between(2.6, 5.4);
		for (let i = 0; i < 4; i++) {
			m.ball({
				at: [x + (i - 1.5) * size * 0.6, -32 + m.between(-3, 2), size * m.between(0.2, 0.7) - 0.5],
				size: [size * 0.8, size * 0.7, size * m.between(0.6, 0.9)],
				of: "leaf",
				shade: m.between(2.6, 4.4),
			});
		}
	}
	// Firs, thickest at both ends and low on the slope, so the walls stay clear.
	for (let i = 0; i < 64; i++) {
		const x = m.between(-190, 174);
		const isEnd = Math.abs(x - HILL_AT[0]) > 146;
		const at = isEnd ? onHill(x, -14) : onHill(x, m.between(-38, -12));
		const tall = isEnd ? m.between(30, 44) : m.between(18, 27);
		if (isByRoad(at, 13)) {
			continue;
		}
		m.within([at[0], isEnd ? at[1] + m.between(4, 40) : at[1] + 1, at[2] - 2], 0, () => {
			// Dark within, or one sees through its few branches.
			m.post({
				at: [0, 0, tall * 0.1],
				radius: tall * 0.17,
				top: 0.4,
				height: tall * 0.8,
				sides: 8,
				of: "pine",
				shade: 2.4,
			});
			fir(m, [0, 0, 0], tall, { of: "pine", shade: 3.7 + m.between(-0.3, 0.3) });
		});
	}
};

/** The sides worth looking at: its back is bare wall. */
const VIEWS = [
	{ id: "front", name: "Front right" },
	{ id: "front-middle", name: "Front" },
	{ id: "front-left", name: "Front left" },
	{ id: "above-right", name: "Right, from above" },
	{ id: "above-left", name: "Left, from above" },
] as const;

export const FAIRY_CASTLE: IBlockRecipe = {
	id: "fairy-castle",
	name: "Fairy-tale castle",
	tags: "palace king tower turret gothic romantic mountain bavaria fortress",
	about:
		"A pale castle seen from the ground, with a red gatehouse, slender towers and steep blue roofs.",
	settings: [
		{
			id: "view",
			name: "Faces",
			turnsIt: true,
			kind: "choice",
			starts: "front",
			choices: VIEWS,
			hint: "It's turned as a whole, and lit from the same side as before.",
		},
		{ id: "stone", name: "Stone", kind: "color", starts: "sand" },
		{ id: "roof", name: "Roofs", kind: "color", starts: "cloth" },
		{ id: "gate", name: "Gatehouse", kind: "color", starts: "brick" },
		{ id: "metal", name: "Tips", kind: "color", starts: "light" },
		{
			id: "ground",
			name: "Stands on",
			kind: "choice",
			starts: "hill",
			choices: [
				{ id: "hill", name: "A hill" },
				{ id: "walls", name: "Foundations" },
				{ id: "nothing", name: "Nothing" },
			],
			hint: "Nothing, for one that's put on land of your own.",
		},
		LIT,
		SNOW,
	],
	parts: [],
	camera: ({ view }) => VIEWS.find(({ id }) => id === view)?.id ?? "front",
	floats: true,
	solid: (m, values) => {
		const { stone, roof, gate, metal, lit } = values;
		const dress: IDress = {
			wall: { ...madeOf(stone, 5.3), texture: COURSES },
			trim: madeOf(stone, 6.2),
			roof: { ...madeOf(roof, 4), texture: SMALL_SLATES },
			gate: { ...madeOf(gate, 4.2), texture: "brick-tiny" },
			gold: { ...madeOf(metal, 4.6), isBare: true },
			base: { ...madeOf(stone, 4), texture: FIELDSTONE },
			glass: () =>
				lit && m.random() < 0.3
					? { of: "light", shade: 5.2, glows: true }
					: { of: "cloth", shade: 1.7, isBare: true },
		};
		letItSnow(m, values);
		groundUnder(m, String(values.ground), dress);

		// The palace, five floors high, with a turret on each corner of its gable.
		wing(m, dress, [66, 0, 0], {
			size: [92, 42, 78],
			ridge: 36,
			rows: [11, 27, 43, 60],
			count: 8,
			isDouble: true,
			dormers: 4,
		});
		m.box({ at: [66, 0, 0], size: [95, 45, 6], ...dress.trim, shade: 4.4 });
		for (const [x, y] of [
			[112, -21],
			[112, 21],
			[20, -21],
		] as const) {
			tower(m, dress, [x, y, 0], { radius: 5.8, height: 94, cone: 30, windows: [22, 48, 72] });
		}
		// A balcony of two floors before the great hall.
		m.within([66, 0, 0], 0, () =>
			m.facing(["x"], () => {
				m.box({ at: [51, 0, 24], size: [8, 22, 3], ...dress.trim });
				m.box({ at: [51, 0, 42], size: [8, 22, 2.4], ...dress.trim });
				for (const along of [-10, -5, 0, 5, 10]) {
					m.post({ at: [54, along, 27], radius: 0.8, height: 15, sides: 6, ...dress.trim });
				}
				m.box({ at: [51, 0, 44.4], size: [9, 24, 7], top: [0.2, 0.7], ...dress.roof });
			}),
		);

		// The stair tower, highest of all, and the slender one at its side.
		tower(m, dress, [40, 32, 0], {
			radius: 11.5,
			height: 158,
			cone: 58,
			gallery: 3.6,
			windows: [122, 138],
		});
		tower(m, dress, [58, 34, 0], { radius: 5, height: 168, cone: 32, windows: [130, 152] });

		// The knights' house and the square tower with its round top.
		wing(m, dress, [-4, 6, 0], {
			size: [52, 32, 48],
			ridge: 24,
			rows: [12, 28],
			count: 5,
			isDouble: true,
			dormers: 2,
		});
		m.within([-38, 4, 0], 0, () => {
			m.box({ size: [25, 25, 84], ...dress.wall });
			for (const up of [24, 48, 70]) {
				m.box({ at: [0, 0, up], size: [26.6, 26.6, 1.6], ...dress.trim });
			}
			m.facing(["-y", "x"], () => {
				for (const up of [12, 32, 55]) {
					windowAt(m, dress, [12.5, -4.6, up], [2.8, 7]);
					windowAt(m, dress, [12.5, 4.6, up], [2.8, 7]);
				}
				for (let along = -14; along <= 14; along += 4.6) {
					m.box({ at: [13.6, along, 74], size: [4, 1.6, 6], ...dress.trim, shade: 4.6 });
				}
			});
			m.box({ at: [0, 0, 79], size: [31, 31, 6], ...dress.wall });
			m.facing(["x", "y", "-x", "-y"], () => {
				for (let along = -14; along <= 14; along += 5.6) {
					m.box({ at: [14.6, along, 85], size: [1.8, 3, 3.6], ...dress.trim });
				}
			});
			for (const [x, y] of [
				[14, -14],
				[-14, -14],
				[14, 14],
			] as const) {
				tower(m, dress, [x, y, 74], { radius: 3, height: 20, cone: 14 });
			}
			tower(m, dress, [0, 0, 85], { radius: 9, height: 22, cone: 32, gallery: 2, windows: [5] });
		});

		// The ladies' house, lower, and a wall to the gate.
		wing(m, dress, [-70, 4, 0], {
			size: [40, 26, 38],
			ridge: 20,
			rows: [10, 24],
			count: 4,
			isDouble: true,
			dormers: 2,
		});
		m.box({ at: [-60, -16, 0], size: [80, 4, 13], ...dress.wall });
		for (let x = -98; x < -20; x += 5) {
			m.box({ at: [x, -17, 13], size: [3, 2, 3], ...dress.trim });
		}
		gatehouse(m, dress, [-110, -4, 0]);
	},
};
