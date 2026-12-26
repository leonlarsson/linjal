import { hashAt } from "../field";
import { textureOf } from "../textureList";
import { texelAt } from "../textures";

import { inDisc, NEIGHBORS } from "./places";
import type { IPixelTool } from "./tool";

const CLUMPS = [
	["##.", "###", ".##"],
	[".##", "###", "##."],
	[".#.", "###", "##."],
	["##", "##"],
	[".##.", "####", ".##."],
];

/** What grows, drifts and lies about: each draws its thing in its own colors along the stroke. */
export const NATURE_TOOLS: readonly IPixelTool[] = [
	{
		id: "leaves",
		sample: { of: "leaf" },
		name: "Leaves",
		group: "nature",
		hint: "Clumps of leaves, lit by the sun.",
		tags: "bush foliage tree",
		takes: ["size", "color"],
		size: 14,
		gap: 0.12,
		dab: (c, x, y) => {
			for (let k = 0; k < 5; k++) {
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
								4 - (k > 1 ? 0 : 1.8) - (j === 2 ? 0.8 : 0),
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
		hint: "Blades that grow up from the stroke.",
		tags: "field lawn blades",
		takes: ["size", "color"],
		size: 9,
		gap: 0.12,
		dab: (c, x, y) => {
			for (let k = 0; k < 2; k++) {
				const u = Math.round((c.random() - 0.5) * c.options.size * 0.7);
				const h = 2 + c.random() * c.options.size * 0.75;
				const bend = (c.random() - 0.5) * 2.6;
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
		hint: "Stalks with a flower on each.",
		tags: "meadow garden bloom",
		takes: ["size", "color"],
		size: 14,
		gap: 0.45,
		dab: (c, x, y) => {
			const u = (c.random() - 0.5) * c.options.size;
			const h = 3 + Math.floor(c.random() * 4);
			for (let j = 0; j < h; j++) {
				c.put(x + u, y - j, "leaf", 2.8 + j * 0.3);
			}
			for (const [p, q] of NEIGHBORS) {
				c.put(x + u + p, y - h + q, c.options.of, c.options.shade);
			}
			c.put(x + u, y - h, "light", 6);
		},
	},
	{
		id: "fur",
		sample: { of: "wood", size: 10 },
		name: "Fur",
		group: "nature",
		hint: "Hairs that lie the way you stroke.",
		tags: "hair animal coat",
		takes: ["size", "color"],
		size: 10,
		gap: 0.08,
		dab: (c, x, y, dx, dy) => {
			const far = Math.hypot(dx, dy) || 1;
			for (let k = 0; k < 2; k++) {
				const u = (c.random() - 0.5) * c.options.size;
				const v = (c.random() - 0.5) * c.options.size;
				const shade = 2.6 + c.random() * 2.6;
				const h = 3 + c.random() * 3;
				for (let j = 0; j < h; j++) {
					c.put(
						x + u + (dx / far) * j,
						y + v + (dy / far) * j,
						c.options.of,
						shade + j * 0.25,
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
		hint: "Round heaps with light on top.",
		tags: "smoke fluffy puff",
		takes: ["size"],
		size: 14,
		gap: 0.3,
		dab: (c, x, y) => {
			const r = c.options.size * (0.3 + c.random() * 0.25);
			const u = (c.random() - 0.5) * c.options.size * 0.5;
			const v = (c.random() - 0.5) * c.options.size * 0.4;
			inDisc(r * 2, (p, q) =>
				c.put(x + u + p, y + v + q, "sky", 5.9, (p / r) * 0.7, (q / r) * 0.8),
			);
		},
	},
	{
		id: "ripples",
		name: "Ripples",
		group: "nature",
		hint: "Water, in streaks that join up.",
		tags: "water sea river waves",
		takes: ["size"],
		size: 16,
		dab: (c, x, y) =>
			inDisc(c.options.size, (u, v) => {
				const texture = textureOf("water");
				if (texture) {
					const texel = texelAt(texture, x + u + 512, y + v + 512);
					c.put(x + u, y + v, texel.of, 4 + texel.shade);
				}
			}),
	},
	{
		id: "snow",
		sample: { on: "ball", level: 7 },
		name: "Snow",
		group: "nature",
		sees: "thing",
		hint: "Stroke over anything: snow settles on its tops.",
		tags: "winter frost cap",
		takes: ["size"],
		size: 14,
		dab: (c, x, y) =>
			inDisc(c.options.size, (u, v) => {
				const X = x + u;
				const Y = y + v;
				if (c.isThing(X, Y) && !c.isThing(X, Y - 1)) {
					const deep = 1 + Math.floor(hashAt(X >> 1, 5, 7) * 2.4);
					for (let k = -1; k < deep; k++) {
						c.put(X, Y + k, "sky", 6.6 - Math.max(0, k) * 0.7, 0, -0.3);
					}
				}
			}),
	},
	{
		id: "ivy",
		sample: { of: "leaf", on: "wall", wallTop: 7, level: 7 },
		name: "Ivy",
		group: "nature",
		sees: "thing",
		hint: "Hangs from the edges you stroke along, or from the stroke itself where there are none.",
		tags: "vine moss creeper hang",
		takes: ["size", "color"],
		size: 12,
		dab: (c, x, y) => {
			const isTop = (X: number, Y: number) => c.isThing(X, Y) && !c.isThing(X, Y - 1);
			let hasTops = false;
			inDisc(c.options.size, (u, v) => {
				hasTops ||= isTop(x + u, y + v);
			});
			inDisc(c.options.size, (u, v) => {
				const X = x + u;
				const Y = y + v;
				// Across a wall, away from any edge, it hangs from the stroke.
				const isEdge = hasTops ? isTop(X, Y) : v === 0;
				if (isEdge && hashAt(X, 2, 8) > 0.42 && c.isFirst(X, Y)) {
					const long = 2 + hashAt(X, 3, 8) ** 2 * c.options.size * 1.5;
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
