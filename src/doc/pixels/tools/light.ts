import { SHADES } from "../ramps";

import {
	amount,
	type IAmountSetting,
	type ISwitchSetting,
	isOn,
	isOnIn,
	type TToolSets,
} from "./ownSettings";
import { alike, inDisc, inTip, NEIGHBORS } from "./places";
import { type ISight, isTop } from "./sight";
import type { IPixelTool } from "./tool";

const strength = (starts: number): IAmountSetting => ({
	id: "strength",
	kind: "amount",
	name: "Strength",
	about: "How many shades a stroke moves what it goes over.",
	starts,
	least: 1,
	most: 6,
});
const STRENGTH = strength(1);
const RIM_STRENGTH = strength(2);

const IS_FROM_LEFT: ISwitchSetting = {
	id: "fromLeft",
	kind: "switch",
	name: "From the left",
	about: "Lights the left edges and not the right ones, besides the tops.",
	starts: false,
};

const OUTLINE_SHADE: IAmountSetting = {
	id: "shade",
	kind: "amount",
	name: "Shade",
	about: "How light the line is: 0 is the darkest shade of what it goes round.",
	starts: 0,
	least: 0,
	most: SHADES - 1,
};
const HAS_CORNERS: ISwitchSetting = {
	id: "corners",
	kind: "switch",
	name: "Corners",
	about: "Fills the line's corners too, for a heavier outline.",
	starts: false,
};
const DIAGONALS = [
	[-1, -1],
	[1, -1],
	[-1, 1],
	[1, 1],
] as const;

/** Whether light from behind catches here: a top, or the side it comes from. */
const isRim = (sight: ISight, x: number, y: number, sets: TToolSets) =>
	isTop(sight, x, y) ||
	(sight.isThing(x, y) && !sight.isThing(x + (isOnIn(sets, IS_FROM_LEFT) ? -1 : 1), y));

/** What only lights or shades what is there. */
export const LIGHT_TOOLS: readonly IPixelTool[] = [
	{
		id: "lighter",
		sample: { on: "ball" },
		name: "Lighter",
		group: "light",
		sees: "thing",
		key: "D",
		hint: "Makes what you stroke over one shade lighter, in its own colors. Stroke again for more.",
		tags: "dodge highlight bright",
		takes: ["size", "tip"],
		settings: [STRENGTH],
		size: 9,
		dab: (c, x, y) => inTip(c, x, y, (u, v) => c.shift(u, v, amount(c, STRENGTH))),
	},
	{
		id: "darker",
		sample: { on: "ball" },
		name: "Darker",
		group: "light",
		sees: "thing",
		key: "S",
		hint: "Makes what you stroke over one shade darker, in its own colors. Stroke again for more.",
		tags: "burn shadow shade",
		takes: ["size", "tip"],
		settings: [STRENGTH],
		size: 9,
		dab: (c, x, y) => inTip(c, x, y, (u, v) => c.shift(u, v, -amount(c, STRENGTH))),
	},
	{
		id: "soft-light",
		sample: { on: "ball" },
		name: "Soft light",
		group: "light",
		sees: "thing",
		hint: "Lights what you stroke over, most in the middle, fading out in dots.",
		tags: "glow dither highlight",
		takes: ["size", "tip"],
		settings: [STRENGTH],
		size: 22,
		hardness: 0,
		dab: (c, x, y) => inTip(c, x, y, (u, v) => c.shift(u, v, amount(c, STRENGTH))),
	},
	{
		id: "soft-shade",
		sample: { on: "ball" },
		name: "Soft shade",
		group: "light",
		sees: "thing",
		hint: "Shades what you stroke over, most in the middle, fading out in dots.",
		tags: "shadow dither",
		takes: ["size", "tip"],
		settings: [STRENGTH],
		size: 22,
		hardness: 0,
		dab: (c, x, y) => inTip(c, x, y, (u, v) => c.shift(u, v, -amount(c, STRENGTH))),
	},
	{
		id: "rim",
		sample: { on: "ball" },
		name: "Rim light",
		group: "light",
		sees: "thing",
		hint: "Puts a bright line along the upper edges of a thing, as if light came from behind it.",
		tags: "edge highlight shine",
		takes: ["size"],
		settings: [RIM_STRENGTH, IS_FROM_LEFT],
		worksAt: isRim,
		size: 14,
		dab: (c, x, y) => {
			const by = amount(c, RIM_STRENGTH);
			inDisc(c.options.size, (u, v) => {
				const X = x + u;
				const Y = y + v;

				if (isRim(c, X, Y, c.options.sets)) {
					c.shift(X, Y, by);
				}
			});
		},
	},
	{
		id: "outline",
		sample: { on: "ball" },
		name: "Outline",
		group: "light",
		sees: "thing",
		hint: "Click a thing to draw a dark line round it, in its own colors.",
		tags: "border contour ink",
		takes: [],
		settings: [OUTLINE_SHADE, HAS_CORNERS],
		press: (c, x, y) => {
			const around = isOn(c, HAS_CORNERS) ? [...NEIGHBORS, ...DIAGONALS] : NEIGHBORS;
			const edge = new Map<string, readonly [number, number, number]>();
			alike(
				c,
				x,
				y,
				(u, v) => {
					for (const [p, q] of around) {
						if (!c.isThing(u + p, v + q)) {
							edge.set(`${u + p},${v + q}`, [u + p, v + q, c.at(u, v)]);
						}
					}
				},
				(u, v) => c.isThing(u, v),
			);

			for (const [u, v, value] of edge.values()) {
				c.put(u, v, c.colorAt(value), amount(c, OUTLINE_SHADE), 0, 0, true);
			}
		},
	},
];
