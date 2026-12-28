import { hashAt } from "../field";
import { SHADES } from "../ramps";
import { textureOf } from "../textureList";
import { texelAt } from "../textures";

import {
	amount,
	type IAmountSetting,
	type ISwitchSetting,
	isOn,
	share,
	timesOf,
} from "./ownSettings";
import { inDisc, NEIGHBORS } from "./places";
import { type ISight, isTop } from "./sight";
import type { IPixelTool } from "./tool";

export const CLUMPS = [
	["##.", "###", ".##"],
	[".##", "###", "##."],
	[".#.", "###", "##."],
	["##", "##"],
	[".##.", "####", ".##."],
];

const LEAF_DENSITY = share("density", "Density", "How many clumps of leaves a stroke lays.");
const LEAF_CONTRAST = share("contrast", "Contrast", "How dark the leaves in the shade are.", {
	least: 0,
	most: 2,
});
const GRASS_HEIGHT = share("height", "Height", "How tall the blades are.");
const GRASS_DENSITY = share("density", "Density", "How close the blades stand.");
const GRASS_BEND = share("bend", "Bend", "How much the blades lean. At 0 they stand straight.", {
	least: 0,
});
const FLOWER_HEIGHT = share("height", "Height", "How tall the stalks are.");
const FLOWER_DENSITY = share("density", "Density", "How close the flowers stand.");
const FUR_LENGTH = share("length", "Length", "How long the hairs are.");
const FUR_DENSITY = share("density", "Density", "How close the hairs lie.");
const PUFF_SIZE = share(
	"puffSize",
	"Puff size",
	"How large each round heap is, within the brush.",
	{
		most: 2,
	},
);
const PUFF_DENSITY = share("density", "Density", "How many heaps a stroke makes.");
const WATER_LIGHT: IAmountSetting = {
	id: "lighterBy",
	kind: "amount",
	name: "Lighter by",
	about: "How many shades lighter the water is; below 0, darker.",
	starts: 0,
	least: -4,
	most: 4,
};
const SNOW_DEPTH = share("depth", "Depth", "How deep the snow lies.");
const SNOW_COVER = share("cover", "Cover", "How much of a top it lies on.", {
	least: 0.05,
	most: 1,
});
const IVY_LENGTH = share("length", "Length", "How far down it hangs.");
const IVY_DENSITY = share("density", "Density", "How close the vines hang.", { most: 1.7 });
const HANGS_FROM_EDGES: ISwitchSetting = {
	id: "fromEdges",
	kind: "switch",
	name: "Only from edges",
	about:
		"Hangs only from the tops of things, like a roof or a rock. Off, it also hangs from your stroke.",
	starts: true,
};

/** How many pixels alike, over and under each other, make an edge between two things and not a speck. */
const EDGE_RUN = 3;

/** Whether something of another color begins here under what's over it: a wall under its roof, a sill under a window. */
const isLedge = (c: ISight, x: number, y: number) => {
	const colorAt = (u: number, v: number) => Math.floor(c.at(u, v) / SHADES);
	const [under, over] = [colorAt(x, y), colorAt(x, y - 1)];

	if (under === over || under < 0 || over < 0) {
		return false;
	}

	for (let k = 1; k < EDGE_RUN; k++) {
		if (colorAt(x, y + k) !== under || colorAt(x, y - 1 - k) !== over) {
			return false;
		}
	}

	return [-1, 1].some(
		(side) => colorAt(x + side, y) === under && colorAt(x + side, y - 1) === over,
	);
};

/** Where ivy hangs from: a top, or a ledge. */
const isIvyEdge = (sight: ISight, x: number, y: number) =>
	isTop(sight, x, y) || (sight.isThing(x, y) && isLedge(sight, x, y));

/** What grows, drifts and lies about: each draws its thing in its own colors along the stroke. */
export const NATURE_TOOLS: readonly IPixelTool[] = [
	{
		id: "leaves",
		sample: { of: "leaf" },
		name: "Leaves",
		group: "nature",
		hint: "Paints clumps of leaves, lit by the sun.",
		tags: "bush foliage tree",
		takes: ["size", "color"],
		settings: [LEAF_DENSITY, LEAF_CONTRAST],
		size: 14,
		gap: 0.12,
		dab: (c, x, y) => {
			const count = timesOf(c, 5 * amount(c, LEAF_DENSITY));
			const contrast = amount(c, LEAF_CONTRAST);

			for (let k = 0; k < count; k++) {
				const a = c.random() * 6.283;
				const r = Math.sqrt(c.random()) * 0.5;
				const u = Math.cos(a) * r;
				const v = Math.sin(a) * r;
				const clump = CLUMPS[Math.floor(c.random() * CLUMPS.length)] ?? [];
				clump.forEach((row, j) => {
					for (let i = 0; i < row.length; i++) {
						if (row[i] === "#") {
							c.put(
								x + u * c.options.size + i - 1,
								y + v * c.options.size + j - 1,
								c.options.of,
								4 - (k > 1 ? 0 : 1.8 * contrast) - (j === 2 ? 0.8 : 0),
								u * 1.7,
								v * 1.7 - 0.1,
							);
						}
					}
				});
			}
		},
	},
	{
		id: "grass",
		sample: { of: "leaf", level: 24 },
		name: "Grass",
		group: "nature",
		hint: "Paints blades of grass that grow up from your stroke.",
		tags: "field lawn blades",
		takes: ["size", "color"],
		settings: [GRASS_HEIGHT, GRASS_DENSITY, GRASS_BEND],
		size: 9,
		gap: 0.12,
		dab: (c, x, y) => {
			const count = timesOf(c, 2 * amount(c, GRASS_DENSITY));

			for (let k = 0; k < count; k++) {
				const u = Math.round((c.random() - 0.5) * c.options.size * 0.7);
				const h = (2 + c.random() * c.options.size * 0.75) * amount(c, GRASS_HEIGHT);
				const bend = (c.random() - 0.5) * 2.6 * amount(c, GRASS_BEND);

				for (let j = 0; j < h; j++) {
					c.put(
						x + u + bend * (j / h) ** 2,
						y - j,
						c.options.of,
						2.6 + (j / h) * 2.6 + c.random() * 0.4,
						0,
						-0.3,
					);
				}
			}
		},
	},
	{
		id: "flowers",
		sample: { of: "bloom", level: 24 },
		name: "Flowers",
		group: "nature",
		hint: "Plants stalks along your stroke, each with a flower.",
		tags: "meadow garden bloom",
		takes: ["size", "color"],
		settings: [FLOWER_HEIGHT, FLOWER_DENSITY],
		size: 14,
		gap: 0.45,
		dab: (c, x, y) => {
			const count = timesOf(c, amount(c, FLOWER_DENSITY));

			for (let k = 0; k < count; k++) {
				const u = (c.random() - 0.5) * c.options.size;
				const h = Math.round((3 + Math.floor(c.random() * 4)) * amount(c, FLOWER_HEIGHT));

				for (let j = 0; j < h; j++) {
					c.put(x + u, y - j, "leaf", 2.8 + Math.min(j, 6) * 0.3);
				}

				for (const [p, q] of NEIGHBORS) {
					c.put(x + u + p, y - h + q, c.options.of, c.options.shade);
				}

				c.put(x + u, y - h, "light", 6);
			}
		},
	},
	{
		id: "fur",
		sample: { of: "wood", size: 10 },
		name: "Fur",
		group: "nature",
		hint: "Paints fur, with hairs that lie the way you stroke.",
		tags: "hair animal coat",
		takes: ["size", "color"],
		settings: [FUR_LENGTH, FUR_DENSITY],
		size: 10,
		gap: 0.08,
		dab: (c, x, y, dx, dy) => {
			const far = Math.hypot(dx, dy) || 1;
			const count = timesOf(c, 2 * amount(c, FUR_DENSITY));

			for (let k = 0; k < count; k++) {
				const u = (c.random() - 0.5) * c.options.size;
				const v = (c.random() - 0.5) * c.options.size;
				const shade = 2.6 + c.random() * 2.6;
				const h = (3 + c.random() * 3) * amount(c, FUR_LENGTH);

				for (let j = 0; j < h; j++) {
					c.put(
						x + u + (dx / far) * j,
						y + v + (dy / far) * j,
						c.options.of,
						shade + Math.min(j, 6) * 0.25,
						0,
						-0.2,
					);
				}
			}
		},
	},
	{
		id: "clouds",
		sample: { size: 12 },
		name: "Clouds",
		group: "nature",
		hint: "Paints clouds, in round heaps with light on top.",
		tags: "smoke fluffy puff",
		takes: ["size"],
		settings: [PUFF_SIZE, PUFF_DENSITY],
		size: 14,
		gap: 0.3,
		dab: (c, x, y) => {
			const count = timesOf(c, amount(c, PUFF_DENSITY));

			for (let k = 0; k < count; k++) {
				const r = c.options.size * (0.3 + c.random() * 0.25) * amount(c, PUFF_SIZE);
				const u = (c.random() - 0.5) * c.options.size * 0.5;
				const v = (c.random() - 0.5) * c.options.size * 0.4;
				inDisc(r * 2, (p, q) =>
					c.put(x + u + p, y + v + q, "sky", 5.9, (p / r) * 0.7, (q / r) * 0.8),
				);
			}
		},
	},
	{
		id: "ripples",
		name: "Ripples",
		group: "nature",
		hint: "Paints water, in streaks that join up.",
		tags: "water sea river waves",
		takes: ["size"],
		settings: [WATER_LIGHT],
		size: 16,
		dab: (c, x, y) =>
			inDisc(c.options.size, (u, v) => {
				const texture = textureOf("water");

				if (texture) {
					const texel = texelAt(texture, x + u + 512, y + v + 512);
					c.put(x + u, y + v, texel.of, 4 + texel.shade + amount(c, WATER_LIGHT));
				}
			}),
	},
	{
		id: "snow",
		sample: { on: "ball", level: 7 },
		name: "Snow",
		group: "nature",
		sees: "thing",
		hint: "Lays snow on the tops of whatever you stroke over.",
		tags: "winter frost cap",
		takes: ["size"],
		settings: [SNOW_DEPTH, SNOW_COVER],
		worksAt: isTop,
		foundNothing: [
			"No top there for snow",
			"Stroke along the top of something, like a roof or a tree.",
		],
		size: 14,
		dab: (c, x, y) => {
			const [depth, cover] = [amount(c, SNOW_DEPTH), amount(c, SNOW_COVER)];
			inDisc(c.options.size, (u, v) => {
				const X = x + u;
				const Y = y + v;

				if (isTop(c, X, Y) && hashAt(X >> 2, 11, 7) <= cover) {
					const deep = Math.max(
						1,
						Math.round((1 + Math.floor(hashAt(X >> 1, 5, 7) * 2.4)) * depth),
					);

					for (let k = -1; k < deep; k++) {
						c.put(X, Y + k, "sky", 6.6 - Math.min(Math.max(0, k), 3) * 0.7, 0, -0.3);
					}
				}
			});
		},
	},
	{
		id: "ivy",
		sample: { of: "leaf", on: "wall", wallTop: 7, level: 7 },
		name: "Ivy",
		group: "nature",
		sees: "thing",
		hint: "Hangs ivy from edges: stroke along the top of a roof, a rock or a wall.",
		tags: "vine moss creeper hang",
		takes: ["size", "color"],
		settings: [IVY_LENGTH, IVY_DENSITY, HANGS_FROM_EDGES],
		worksAt: isIvyEdge,
		foundNothing: [
			"No edge there for ivy to hang from",
			"Stroke along the top of something, like a roof or a rock. To hang it anywhere, turn off Only from edges in the bar.",
		],
		size: 12,
		dab: (c, x, y) => {
			const [length, density] = [amount(c, IVY_LENGTH), amount(c, IVY_DENSITY)];
			const isOnlyFromEdges = isOn(c, HANGS_FROM_EDGES);
			let hasTops = false;
			inDisc(c.options.size, (u, v) => {
				hasTops ||= isIvyEdge(c, x + u, y + v);
			});
			inDisc(c.options.size, (u, v) => {
				const X = x + u;
				const Y = y + v;
				// Across a wall, away from any edge, it hangs from the stroke.
				const isEdge = hasTops || isOnlyFromEdges ? isIvyEdge(c, X, Y) : v === 0;

				if (isEdge && hashAt(X, 2, 8) > 1 - 0.58 * density && c.isFirst(X, Y)) {
					const long = 2 + hashAt(X, 3, 8) ** 2 * c.options.size * 1.5 * length;

					for (let k = 0; k < long; k++) {
						c.put(
							X + Math.round(Math.sin(k * 0.7 + X)),
							Y + k,
							c.options.of,
							4.4 - (k / long) * 1.6 + hashAt(X, k, 9),
						);

						if (k % 3 === 1) {
							c.put(X + 1 + Math.round(Math.sin(k * 0.7 + X)), Y + k, c.options.of, 5);
						}
					}
				}
			});
		},
	},
];
