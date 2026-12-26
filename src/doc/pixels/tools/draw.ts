import { clamp, ditherAt } from "../field";
import { spotsOfText } from "../letters";
import { pixelsOfBrush } from "../ownBrush";
import { SHADES } from "../ramps";

import { OUTSIDE } from "./canvas";
import { alike, alongLine, boxBetween, inTip, joined, NEIGHBORS, type TSpot } from "./places";
import type { IPixelTool } from "./tool";

/** The tool that draws with a brush of one's own. */
export const OWN_BRUSH_ID = "own";

/** A pen's slanted edge, two wide so it leaves no gaps. */
const nibOf = (size: number) =>
	Array.from({ length: size }, (_, k) => k - Math.floor(size / 2)).flatMap((q): TSpot[] => [
		[q, -q],
		[q + 1, -q],
	]);

/** Lines, shapes, brushes, text and fills, in the color or texture in hand. */
export const DRAW_TOOLS: readonly IPixelTool[] = [
	{
		id: "pencil",
		name: "Pencil",
		group: "draw",
		key: "B",
		hint: "Clean one-pixel lines, no doubled corners.",
		tags: "pen draw pixel",
		takes: ["size", "tip", "ink"],
		size: 1,
		isCleanLine: true,
		dab: (c, x, y) => inTip(c, x, y, c.ink),
	},
	{
		id: "soft",
		sample: { size: 15 },
		name: "Soft brush",
		group: "draw",
		hint: "Fades out in dots, never in new colors.",
		tags: "airbrush dither fade",
		takes: ["size", "tip", "ink"],
		size: 16,
		hardness: 0,
		dab: (c, x, y) => inTip(c, x, y, c.ink),
	},
	{
		id: "nib",
		sample: { size: 5 },
		name: "Ink nib",
		group: "draw",
		hint: "Thick one way, thin the other, like a pen for lettering.",
		tags: "calligraphy pen lettering",
		takes: ["size", "ink"],
		size: 7,
		reach: nibOf,
		dab: (c, x, y) => {
			for (const [u, v] of nibOf(c.options.size)) {
				c.ink(x + u, y + v);
			}
		},
	},
	{
		id: "spray",
		sample: { size: 14 },
		name: "Spray",
		group: "draw",
		hint: "Strews dots for as long as you go.",
		tags: "splatter noise speckle",
		takes: ["size", "ink"],
		size: 16,
		dab: (c, x, y) => {
			for (let k = 0; k < 2; k++) {
				const a = c.random() * 6.283;
				const r = Math.sqrt(c.random()) * c.options.size * 0.5;
				c.ink(x + Math.cos(a) * r, y + Math.sin(a) * r);
			}
		},
	},
	{
		id: "line",
		name: "Line",
		group: "draw",
		key: "L",
		hint: "Drag from one end to the other.",
		tags: "straight",
		takes: ["size", "tip", "ink"],
		size: 1,
		drag: (c, from, to) => alongLine(from, to, (x, y) => inTip(c, x, y, c.ink)),
	},
	{
		id: "rectangle",
		name: "Rectangle",
		group: "draw",
		key: "R",
		hint: "Drag from corner to corner.",
		tags: "square box shape",
		takes: ["ink", "fill"],
		isBoxed: true,
		drag: (c, from, to) => {
			const { x, y, w, h } = boxBetween(from, to);
			const left = Math.round(x - (w - 1) / 2);
			for (let v = 0; v < h; v++) {
				for (let u = 0; u < w; u++) {
					if (c.options.isFilled || !u || !v || u === w - 1 || v === h - 1) {
						c.ink(left + u, y - v);
					}
				}
			}
		},
	},
	{
		id: "ellipse",
		name: "Ellipse",
		group: "draw",
		key: "O",
		hint: "Drag from corner to corner.",
		tags: "circle round shape",
		takes: ["ink", "fill"],
		isBoxed: true,
		drag: (c, from, to) => {
			const { x, y, w, h } = boxBetween(from, to);
			const left = Math.round(x - (w - 1) / 2);
			const isIn = (u: number, v: number) =>
				((u + 0.5 - w / 2) / (w / 2)) ** 2 + ((v + 0.5 - h / 2) / (h / 2)) ** 2 <= 1;
			for (let v = 0; v < h; v++) {
				for (let u = 0; u < w; u++) {
					if (
						isIn(u, v) &&
						(c.options.isFilled || NEIGHBORS.some(([p, q]) => !isIn(u + p, v + q)))
					) {
						c.ink(left + u, y - v);
					}
				}
			}
		},
	},
	{
		id: "box",
		sample: { from: [7, 2], to: [34, 24] },
		name: "Isometric box",
		group: "draw",
		hint: "Drag from corner to corner. Shift: a cube.",
		tags: "cube block isometric 3d tile",
		takes: ["color"],
		isBoxed: true,
		drag: (c, from, to) => {
			const { x, y, w: across, h } = boxBetween(from, to);
			const w = Math.max(across - (across % 2), 4);
			const left = Math.round(x - (w - 1) / 2);
			const [half, topHeight] = [w / 2, Math.round(w / 2)];
			const wall = Math.max(h - topHeight, 0);
			const top = y - topHeight - wall + 1;
			const { of, shade, isLit } = c.options;
			const put = (u: number, v: number, by: number) =>
				c.put(left + u, top + v, of, clamp(shade + by, 0, SHADES - 1), 0, 0, !isLit);
			for (let u = 0; u < w; u++) {
				// Two along for every one down, as clean as a slanted line gets in pixels.
				const reach = Math.floor((half - Math.abs(u + 0.5 - half) + 1) / 2 + 0.25);
				const first = Math.max(Math.round(topHeight / 2) - reach, 0);
				const last = Math.min(Math.round(topHeight / 2) + reach, topHeight);
				for (let v = first; v < last; v++) {
					put(u, v, v === last - 1 && wall > 0 ? 2 : 1);
				}
				for (let v = 0; v < wall; v++) {
					put(u, last + v, u < half ? 0 : -2);
				}
			}
		},
	},
	{
		id: "text",
		sample: { to: [8, 6] },
		name: "Text",
		group: "draw",
		key: "T",
		hint: "Type it in the bar, then click where it goes.",
		tags: "letters words type font",
		takes: ["ink", "text"],
		drag: (c, _from, [x, y]) => {
			const { text, face, size } = c.options.letters;
			for (const [u, v] of spotsOfText(text, face, size)) {
				c.ink(x + u, y + v);
			}
		},
	},
	{
		id: OWN_BRUSH_ID,
		name: "Own brush",
		group: "draw",
		hint: "Click: put it down once · Drag: a row of them",
		tags: "stamp custom made pattern",
		takes: ["ink", "stamp"],
		dab: (c, x, y) => {
			const { brush, takesInk, varies } = c.options.stamp;
			if (!brush) {
				return;
			}
			const flip = varies && c.random() < 0.5 ? -1 : 1;
			for (const one of pixelsOfBrush(brush)) {
				const [u, v] = [x + one.x * flip, y + one.y];
				if (takesInk) {
					c.ink(u, v);
				} else {
					c.put(u, v, one.of, one.shade, one.nx * flip, one.ny, one.isFixed);
				}
			}
		},
	},
	{
		id: "fill",
		name: "Fill",
		group: "draw",
		key: "G",
		hint: "Fills what's joined and alike, with a color or a texture.",
		tags: "bucket paint",
		takes: ["ink"],
		press: (c, x, y) => joined(c, x, y, c.ink),
	},
	{
		id: "gradient",
		name: "Gradient",
		group: "draw",
		hint: "Drag from dark to light: dithered, in the shades you have.",
		tags: "fade dither sky",
		takes: ["color"],
		drag: (c, from, to) => {
			const dx = to[0] - from[0];
			const dy = to[1] - from[1];
			const far = dx * dx + dy * dy;
			if (far < 4) {
				return;
			}
			alike(
				c,
				from[0],
				from[1],
				(x, y) => {
					const t = clamp(((x - from[0]) * dx + (y - from[1]) * dy) / far, 0, 1);
					c.put(x, y, c.options.of, Math.floor(t * 6 + ditherAt(x, y)), 0, 0, true);
				},
				(x, y) =>
					Math.floor(c.at(x, y) / SHADES) === Math.floor(c.at(from[0], from[1]) / SHADES) &&
					c.at(x, y) !== OUTSIDE,
			);
		},
	},
	{
		id: "eraser",
		name: "Eraser",
		group: "draw",
		key: "E",
		hint: "Takes off what's painted on this layer.",
		tags: "rubber delete",
		takes: ["size", "tip"],
		size: 9,
		dab: (c, x, y) => inTip(c, x, y, c.clear),
	},
];
