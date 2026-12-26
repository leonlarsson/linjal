import { SHADES } from "../ramps";

import { inDisc, inTip, NEIGHBORS } from "./places";
import type { IPixelTool } from "./tool";

const CLUMPS = [
	["##.", "###", ".##"],
	[".##", "###", "##."],
	[".#.", "###", "##."],
	["##", "##"],
	[".##.", "####", ".##."],
];

/** What takes away, moves or tidies what is there. */
export const CHANGE_TOOLS: readonly IPixelTool[] = [
	{
		id: "recolor",
		sample: { of: "bloom", on: "ball" },
		name: "Recolor",
		group: "change",
		sees: "thing",
		hint: "Changes what it's made of. The light and shade stay.",
		tags: "tint replace hue material",
		takes: ["size", "tip", "color"],
		size: 12,
		dab: (c, x, y) =>
			inTip(c, x, y, (u, v) => {
				const value = c.at(u, v);
				if (value >= 0 && c.isThing(u, v)) {
					c.put(u, v, c.options.of, value % SHADES, 0, 0, true);
				}
			}),
	},
	{
		id: "swap",
		sample: { of: "leaf", on: "wall" },
		name: "Swap color",
		group: "change",
		sees: "thing",
		hint: "Press a color: it changes everywhere in the picture.",
		tags: "replace all",
		takes: ["ink"],
		press: (c, x, y) => {
			const value = c.at(x, y);
			for (let v = 0; v < c.height; v++) {
				for (let u = 0; u < c.width; u++) {
					if (c.at(u, v) === value) {
						c.ink(u, v);
					}
				}
			}
		},
	},
	{
		id: "blend",
		sample: { on: "ball" },
		name: "Blend",
		group: "change",
		sees: "thing",
		hint: "Mixes two shades where they meet, in a checker of dots.",
		tags: "dither smooth",
		takes: ["size"],
		size: 10,
		dab: (c, x, y) =>
			inDisc(c.options.size, (u, v) => {
				const X = x + u;
				const Y = y + v;
				const value = c.at(X, Y);
				if (value >= 0 && (X + Y) % 2 === 0) {
					const other = NEIGHBORS.map(([p, q]) => c.at(X + p * 2, Y + q * 2)).find(
						(near) => near >= 0 && near !== value,
					);
					if (other !== undefined) {
						c.put(X, Y, c.colorAt(other), other % SHADES, 0, 0, true);
					}
				}
			}),
	},
	{
		id: "smudge",
		sample: { on: "ball" },
		name: "Smudge",
		group: "change",
		sees: "thing",
		hint: "Drags pixels along with you, whole ones, never a blur.",
		tags: "smear push",
		takes: ["size"],
		size: 9,
		dab: (c, x, y, dx, dy) => {
			const far = Math.hypot(dx, dy) || 1;
			inDisc(c.options.size, (u, v) => {
				const by = 1 + Math.floor(c.random() * 4);
				const value = c.at(
					Math.round(x + u - (dx / far) * by),
					Math.round(y + v - (dy / far) * by),
				);
				if (value >= 0 && c.random() > 0.35) {
					c.put(x + u, y + v, c.colorAt(value), value % SHADES, 0, 0, true);
				}
			});
		},
	},
	{
		id: "worn",
		sample: { on: "wall" },
		name: "Wear down",
		group: "change",
		sees: "thing",
		hint: "Chips and holes, so new things look old.",
		tags: "damage ruin crack",
		takes: ["size"],
		size: 14,
		gap: 0.25,
		dab: (c, x, y) => {
			const u = Math.round((c.random() - 0.5) * c.options.size);
			const v = Math.round((c.random() - 0.5) * c.options.size);
			const clump = CLUMPS[Math.floor(c.random() * CLUMPS.length)] ?? [];
			clump.forEach((row, j) => {
				for (let i = 0; i < row.length; i++) {
					if (row[i] === "#" && c.isThing(x + u + i, y + v + j)) {
						c.shift(x + u + i, y + v + j, j === clump.length - 1 ? 1 : -2);
					}
				}
			});
		},
	},
	{
		id: "tidy",
		sample: { on: "ball" },
		name: "Tidy",
		group: "change",
		sees: "thing",
		hint: "Stroke over it: single stray pixels join what's round them.",
		tags: "clean noise orphan",
		takes: ["size"],
		size: 16,
		dab: (c, x, y) =>
			inDisc(c.options.size, (u, v) => {
				const X = x + u;
				const Y = y + v;
				const value = c.at(X, Y);
				const near = NEIGHBORS.map(([p, q]) => c.at(X + p, Y + q)).filter((one) => one >= 0);
				if (value >= 0 && near.length > 2 && !near.includes(value)) {
					const most =
						near.sort(
							(a, b) => near.filter((q) => q === b).length - near.filter((q) => q === a).length,
						)[0] ?? value;
					c.put(X, Y, c.colorAt(most), most % SHADES, 0, 0, true);
				}
			}),
	},
];
