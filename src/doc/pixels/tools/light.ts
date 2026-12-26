import { alike, inDisc, inTip, NEIGHBORS } from "./places";
import type { IPixelTool } from "./tool";

/** What only lights or shades what is there. */
export const LIGHT_TOOLS: readonly IPixelTool[] = [
	{
		id: "lighter",
		sample: { on: "ball" },
		name: "Lighter",
		group: "light",
		sees: "thing",
		key: "D",
		hint: "One shade up its own ramp, once a stroke.",
		tags: "dodge highlight bright",
		takes: ["size", "tip"],
		size: 9,
		dab: (c, x, y) => inTip(c, x, y, (u, v) => c.shift(u, v, 1)),
	},
	{
		id: "darker",
		sample: { on: "ball" },
		name: "Darker",
		group: "light",
		sees: "thing",
		key: "S",
		hint: "One shade down its own ramp, once a stroke.",
		tags: "burn shadow shade",
		takes: ["size", "tip"],
		size: 9,
		dab: (c, x, y) => inTip(c, x, y, (u, v) => c.shift(u, v, -1)),
	},
	{
		id: "soft-light",
		sample: { on: "ball" },
		name: "Soft light",
		group: "light",
		sees: "thing",
		hint: "Lighter in the middle, dots at the edge.",
		tags: "glow dither highlight",
		takes: ["size", "tip"],
		size: 22,
		hardness: 0,
		dab: (c, x, y) => inTip(c, x, y, (u, v) => c.shift(u, v, 1)),
	},
	{
		id: "soft-shade",
		sample: { on: "ball" },
		name: "Soft shade",
		group: "light",
		sees: "thing",
		hint: "Darker in the middle, dots at the edge.",
		tags: "shadow dither",
		takes: ["size", "tip"],
		size: 22,
		hardness: 0,
		dab: (c, x, y) => inTip(c, x, y, (u, v) => c.shift(u, v, -1)),
	},
	{
		id: "rim",
		sample: { on: "ball" },
		name: "Rim light",
		group: "light",
		sees: "thing",
		hint: "Stroke over a thing: only its upper edges light up.",
		tags: "edge highlight shine",
		takes: ["size"],
		size: 14,
		dab: (c, x, y) =>
			inDisc(c.options.size, (u, v) => {
				const X = x + u;
				const Y = y + v;
				if (c.isThing(X, Y) && (!c.isThing(X, Y - 1) || !c.isThing(X + 1, Y))) {
					c.shift(X, Y, 2);
				}
			}),
	},
	{
		id: "outline",
		sample: { on: "ball" },
		name: "Outline",
		group: "light",
		sees: "thing",
		hint: "Press a thing: a dark line round it, in its own colors.",
		tags: "border contour ink",
		takes: [],
		press: (c, x, y) => {
			const edge = new Map<string, readonly [number, number, number]>();
			alike(
				c,
				x,
				y,
				(u, v) => {
					for (const [p, q] of NEIGHBORS) {
						if (!c.isThing(u + p, v + q)) {
							edge.set(`${u + p},${v + q}`, [u + p, v + q, c.at(u, v)]);
						}
					}
				},
				(u, v) => c.isThing(u, v),
			);
			for (const [u, v, value] of edge.values()) {
				c.put(u, v, c.colorAt(value), 0, 0, 0, true);
			}
		},
	},
];
