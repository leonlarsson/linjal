import type { IBlockRecipe } from "#/doc/pixels/block/recipe";
import type { TMaterial } from "#/doc/pixels/paint/ramps";
import { cross3, unit3 } from "#/lib/vector3";

import type { IMade, Model } from "../../solid/model";
import { add, type T3 } from "../../solid/vector";

import { letItSnow, madeOf, ROCK, SNOW } from "./kit";

/** A limb that bends and forks into thinner ones, until they're twigs. */
const limb = (
	m: Model,
	from: T3,
	way: T3,
	length: number,
	thick: number,
	bark: IMade,
	twigs: T3[],
) => {
	let at = from;
	let heading = way;
	const pieces = thick > 2 ? 3 : 2;

	for (let i = 0; i < pieces; i++) {
		heading = unit3(
			add(heading, [m.between(-0.3, 0.3), m.between(-0.3, 0.3), m.between(-0.05, 0.22)]),
		);
		const to = add(at, heading, length / pieces);
		const thin = (t: number) => Math.max(thick * (1 - t * 0.34), 0.75);
		m.beam({
			from: at,
			to,
			thick: thin(i / pieces),
			thin: thin((i + 1) / pieces),
			sides: thick > 3 ? 7 : 4,
			...bark,
		});
		at = to;

		if (thick < 0.9) {
			continue;
		}

		if (i === pieces - 1 || thick < 4) {
			const side = unit3(
				cross3(heading, unit3([m.random() - 0.5, m.random() - 0.5, m.random() - 0.5])),
			);
			limb(
				m,
				at,
				unit3(add(heading, side, m.between(0.6, 1.1))),
				length * m.between(0.62, 0.8),
				thick * 0.58,
				bark,
				twigs,
			);
		}
	}

	if (thick < 1.5) {
		twigs.push(at);
	}

	if (thick >= 0.9) {
		const side = unit3(
			cross3(heading, unit3([m.random() - 0.5, m.random() - 0.5, m.random() - 0.5])),
		);

		for (const by of [1, -1]) {
			limb(
				m,
				at,
				unit3(add(heading, side, by * m.between(0.45, 0.9))),
				length * m.between(0.66, 0.82),
				thick * 0.62,
				bark,
				twigs,
			);
		}
	}
};

export const OLD_TREE: IBlockRecipe = {
	id: "old-tree",
	name: "Old tree",
	tags: "oak bare dead winter branches leaves autumn isometric",
	about: "An old broad tree with a thick trunk on spreading roots, bare or in leaf.",
	settings: [
		{
			id: "height",
			name: "Height",
			kind: "number",
			starts: [62, 78],
			least: 40,
			most: 110,
			step: 1,
		},
		{ id: "bark", name: "Bark", kind: "color", starts: "wood-1" },
		{ id: "hasLeaves", name: "Leaves", kind: "switch", starts: true },
		{ id: "leaves", name: "Color of leaves", kind: "color", starts: "leaf" },
		SNOW,
	],
	versions: [
		{
			id: "bare",
			name: "Bare",
			tags: "winter dead",
			about: "An old broad tree without a leaf, every twig to be seen.",
			sets: { hasLeaves: false },
		},
	],
	parts: [],
	solid: (m, values) => {
		const tall = Number(values.height);
		const bark: IMade = { ...madeOf(values.bark, 3.8), texture: "bark" };
		letItSnow(m, values, 0.75);
		const twigs: T3[] = [];
		const trunk = tall * 0.12;
		m.post({ radius: trunk * 0.62, top: trunk * 0.46, height: tall * 0.26, sides: 9, ...bark });

		for (let i = 0; i < 6; i++) {
			const angle = (i / 6) * Math.PI * 2 + m.between(-0.3, 0.3);
			const out = trunk * m.between(1.2, 1.7);
			m.beam({
				from: [0, 0, trunk * 0.7],
				to: [Math.cos(angle) * out, Math.sin(angle) * out, 0],
				thick: trunk * 0.5,
				thin: 1,
				sides: 5,
				...bark,
			});
		}

		for (let i = 0; i < 4; i++) {
			const angle = (i / 4) * Math.PI * 2 + m.between(-0.4, 0.4);
			const way = unit3([Math.cos(angle), Math.sin(angle), m.between(0.7, 1.5)]);
			limb(m, [0, 0, tall * m.between(0.2, 0.26)], way, tall * 0.27, trunk * 0.5, bark, twigs);
		}

		if (values.hasLeaves) {
			const leaf = madeOf(values.leaves, 4);

			for (const at of twigs) {
				for (let i = 0; i < 7; i++) {
					m.ball({
						at: add(at, [m.between(-5, 5), m.between(-5, 5), m.between(-3, 4)]),
						size: [m.between(1.2, 2.4), m.between(1.2, 2.4), m.between(0.8, 1.5)],
						of: leaf.of,
						shade: leaf.shade + m.between(-0.9, 0.9),
					});
				}
			}
		}
	},
};

/** A fir so tall: rings of drooping branches round a thin trunk, each with its needles. */
export const fir = (
	m: Model,
	at: T3,
	tall: number,
	{ of, shade }: { of: TMaterial; shade: number },
) =>
	m.within(at, 0, () => {
		m.post({ radius: 2.6, top: 0.5, height: tall * 0.96, sides: 6, of: "wood", shade: 2.6 });
		const rings = Math.round(tall / 4.6);

		for (let ring = 0; ring < rings; ring++) {
			const t = ring / rings;
			const up = tall * (0.12 + t * 0.86);
			const out = tall * 0.25 * (1 - t) ** 0.85 + 1.4;
			const count = Math.max(Math.round(out * 0.95), 4);

			for (let i = 0; i < count; i++) {
				const angle = (i / count) * Math.PI * 2 + ring * 1.1 + m.between(-0.15, 0.15);
				const reach = out * m.between(0.8, 1.1);
				const droop = reach * m.between(0.38, 0.52);
				const steps = Math.max(Math.round(reach / 2.3), 2);

				for (let k = 1; k <= steps; k++) {
					const s = k / steps;
					const wide = 1.1 + (1 - s) * 1.3;
					m.ball({
						at: [
							Math.cos(angle) * reach * s + m.between(-0.5, 0.5),
							Math.sin(angle) * reach * s + m.between(-0.5, 0.5),
							up - droop * s ** 1.4,
						],
						size: [wide, wide, 0.95],
						of,
						shade: shade + m.between(-0.8, 0.6) + s * 0.6,
					});
				}
			}
		}

		m.box({ at: [0, 0, tall * 0.93], size: [2, 2, tall * 0.09], top: 0, of, shade: shade + 0.6 });
	});

export const TALL_FIR: IBlockRecipe = {
	id: "tall-fir",
	name: "Tall fir",
	tags: "spruce pine conifer evergreen christmas forest winter isometric",
	about: "A slender fir whose branches droop in rings, each with its needles.",
	settings: [
		{
			id: "height",
			name: "Height",
			kind: "number",
			starts: [64, 92],
			least: 30,
			most: 140,
			step: 1,
		},
		{ id: "needles", name: "Needles", kind: "color", starts: "pine" },
		SNOW,
	],
	parts: [],
	solid: (m, values) => {
		letItSnow(m, values, 0.72);
		fir(m, [0, 0, 0], Number(values.height), madeOf(values.needles, 3.8));
	},
};

export const OUTCROP: IBlockRecipe = {
	id: "outcrop",
	name: "Outcrop",
	tags: "rock boulder cliff stone crag mountain isometric",
	about: "A few large broken rocks leaning on each other, with loose stones round their foot.",
	settings: [
		{ id: "size", name: "Size", kind: "number", starts: [44, 58], least: 20, most: 100, step: 1 },
		{ id: "rocks", name: "Rocks", kind: "number", starts: [3, 5], least: 1, most: 8, step: 1 },
		{ id: "stone", name: "Stone", kind: "color", starts: "stone" },
		{ id: "moss", name: "Moss", kind: "switch", starts: true },
		SNOW,
	],
	parts: [],
	solid: (m, values) => {
		const size = Number(values.size);
		const rocks = Math.round(Number(values.rocks));
		const made = madeOf(values.stone, 4.4);
		letItSnow(m, values);

		if (values.moss && !values.snow) {
			m.snow = { much: 0.62, of: "leaf", shade: 3.6 };
		}

		const layered: IMade = {
			...made,
			texture: ROCK,
		};

		for (let i = 0; i < rocks; i++) {
			const part = i === 0 ? 1 : m.between(0.4, 0.72);
			const angle = i * 2.4 + m.between(-0.3, 0.3);
			const out = i === 0 ? 0 : size * m.between(0.4, 0.52);
			m.boulder({
				at: [Math.cos(angle) * out, Math.sin(angle) * out, 0],
				size: [
					size * part * m.between(0.72, 0.95),
					size * part * m.between(0.72, 0.95),
					size * part * m.between(0.8, 1.15),
				],
				faces: 13,
				...layered,
			});
		}

		for (let i = 0; i < rocks * 7; i++) {
			const angle = m.random() * Math.PI * 2;
			const out = size * m.between(0.62, 0.95);
			const one = m.between(1.6, 4.4);
			m.boulder({
				at: [Math.cos(angle) * out, Math.sin(angle) * out, 0],
				size: [one * 1.4, one * 1.2, one],
				faces: 9,
				of: made.of,
				shade: made.shade + m.between(-0.6, 0.8),
			});
		}
	},
};
