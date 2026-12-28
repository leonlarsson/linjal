import { clamp } from "../field";
import { SHADES } from "../ramps";

import {
	amount,
	type IAmountSetting,
	type ISwitchSetting,
	isOn,
	share,
	timesOf,
} from "./ownSettings";
import { inDisc, inTip, NEIGHBORS } from "./places";
import type { IPixelTool } from "./tool";

const CLUMPS = [
	["##.", "###", ".##"],
	[".##", "###", "##."],
	[".#.", "###", "##."],
	["##", "##"],
	[".##.", "####", ".##."],
];

const LIGHTER_BY: IAmountSetting = {
	id: "lighterBy",
	kind: "amount",
	name: "Lighter by",
	about: "How many shades lighter it gets as its color changes; below 0, darker.",
	starts: 0,
	least: -6,
	most: 6,
};
const HAS_ALL_SHADES: ISwitchSetting = {
	id: "allShades",
	kind: "switch",
	name: "All its shades",
	about: "Changes every shade of the color you press, each to the same shade of the new one.",
	starts: false,
};
const BLEND_DISTANCE: IAmountSetting = {
	id: "distance",
	kind: "amount",
	name: "Distance",
	about: "How many pixels from where two shades meet the dots reach.",
	starts: 2,
	least: 1,
	most: 8,
};
const SMUDGE_STRENGTH = share(
	"strength",
	"Strength",
	"How many of the pixels under it are dragged along.",
	{
		starts: 0.65,
		least: 0.05,
		most: 1,
	},
);
const SMUDGE_DISTANCE: IAmountSetting = {
	id: "distance",
	kind: "amount",
	name: "Distance",
	about: "How many pixels far they're dragged, at most.",
	starts: 4,
	least: 1,
	most: 16,
};
const WEAR_DENSITY = share("density", "Density", "How many chips a stroke makes.");
const WEAR_DEPTH: IAmountSetting = {
	id: "depth",
	kind: "amount",
	name: "Depth",
	about: "How many shades darker the chips are.",
	starts: 2,
	least: 1,
	most: 6,
};

/** What takes away, moves or tidies what is there. */
export const CHANGE_TOOLS: readonly IPixelTool[] = [
	{
		id: "recolor",
		sample: { of: "bloom", on: "ball" },
		name: "Recolor",
		group: "change",
		sees: "thing",
		hint: "Gives what you stroke over the color in hand. Its light and shade stay.",
		tags: "tint replace hue material",
		takes: ["size", "tip", "color"],
		settings: [LIGHTER_BY],
		size: 12,
		dab: (c, x, y) =>
			inTip(c, x, y, (u, v) => {
				const value = c.at(u, v);

				if (value >= 0 && c.isThing(u, v)) {
					const shade = clamp((value % SHADES) + amount(c, LIGHTER_BY), 0, SHADES - 1);
					c.put(u, v, c.options.of, shade, 0, 0, true);
				}
			}),
	},
	{
		id: "swap",
		sample: { of: "leaf", on: "wall" },
		name: "Swap color",
		group: "change",
		sees: "thing",
		hint: "Click a color in the picture: it turns into the color in hand everywhere.",
		tags: "replace all",
		takes: ["ink"],
		settings: [HAS_ALL_SHADES],
		press: (c, x, y) => {
			const value = c.at(x, y);
			const hasAll = isOn(c, HAS_ALL_SHADES) && value >= 0;
			const color = Math.floor(value / SHADES);

			for (let v = 0; v < c.height; v++) {
				for (let u = 0; u < c.width; u++) {
					const here = c.at(u, v);

					if (hasAll && !c.options.texture && here >= 0 && Math.floor(here / SHADES) === color) {
						c.put(u, v, c.options.of, here % SHADES, 0, 0, true);
					} else if (here === value || (hasAll && Math.floor(here / SHADES) === color)) {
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
		settings: [BLEND_DISTANCE],
		size: 10,
		dab: (c, x, y) => {
			const far = amount(c, BLEND_DISTANCE);
			inDisc(c.options.size, (u, v) => {
				const X = x + u;
				const Y = y + v;
				const value = c.at(X, Y);

				if (value >= 0 && (X + Y) % 2 === 0) {
					const other = NEIGHBORS.map(([p, q]) => c.at(X + p * far, Y + q * far)).find(
						(near) => near >= 0 && near !== value,
					);

					if (other !== undefined) {
						c.put(X, Y, c.colorAt(other), other % SHADES, 0, 0, true);
					}
				}
			});
		},
	},
	{
		id: "smudge",
		sample: { on: "ball" },
		name: "Smudge",
		group: "change",
		sees: "thing",
		hint: "Drags the pixels along with your stroke, like a finger through wet paint.",
		tags: "smear push",
		takes: ["size"],
		settings: [SMUDGE_STRENGTH, SMUDGE_DISTANCE],
		size: 9,
		dab: (c, x, y, dx, dy) => {
			const [left, most] = [1 - amount(c, SMUDGE_STRENGTH), amount(c, SMUDGE_DISTANCE)];
			const far = Math.hypot(dx, dy) || 1;
			inDisc(c.options.size, (u, v) => {
				const by = 1 + Math.floor(c.random() * most);
				const value = c.at(
					Math.round(x + u - (dx / far) * by),
					Math.round(y + v - (dy / far) * by),
				);

				if (value >= 0 && c.random() > left) {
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
		hint: "Breaks chips and holes in things, so they look old.",
		tags: "damage ruin crack",
		takes: ["size"],
		settings: [WEAR_DENSITY, WEAR_DEPTH],
		size: 14,
		gap: 0.25,
		dab: (c, x, y) => {
			const depth = amount(c, WEAR_DEPTH);
			const count = timesOf(c, amount(c, WEAR_DENSITY));

			for (let k = 0; k < count; k++) {
				const u = Math.round((c.random() - 0.5) * c.options.size);
				const v = Math.round((c.random() - 0.5) * c.options.size);
				const clump = CLUMPS[Math.floor(c.random() * CLUMPS.length)] ?? [];
				clump.forEach((row, j) => {
					for (let i = 0; i < row.length; i++) {
						if (row[i] === "#" && c.isThing(x + u + i, y + v + j)) {
							c.shift(x + u + i, y + v + j, j === clump.length - 1 ? 1 : -depth);
						}
					}
				});
			}
		},
	},
	{
		id: "tidy",
		sample: { on: "ball" },
		name: "Tidy",
		group: "change",
		sees: "thing",
		hint: "Cleans up: single stray pixels take the color of what's round them.",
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
