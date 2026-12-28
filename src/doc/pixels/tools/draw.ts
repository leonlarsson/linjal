import { clamp, ditherAt } from "../field";
import { spotsOfText } from "../letters";
import { pixelsOfBrush } from "../ownBrush";
import { SHADES } from "../ramps";

import {
	amount,
	type IAmountSetting,
	type ISwitchSetting,
	isOn,
	share,
	timesOf,
} from "./ownSettings";
import { alike, alongLine, boxBetween, inTip, joined, NEIGHBORS, type TSpot } from "./places";
import { OUTSIDE } from "./sight";
import type { IPixelTool } from "./tool";

/** The tool that draws with a brush of one's own. */
export const OWN_BRUSH_ID = "own";

/** A pen's slanted edge, two wide so it leaves no gaps. */
const nibOf = (size: number) =>
	Array.from({ length: size }, (_, k) => k - Math.floor(size / 2)).flatMap((q): TSpot[] => [
		[q, -q],
		[q + 1, -q],
	]);

const SPRAY_DENSITY = share("density", "Density", "How many dots fall along the stroke.", {
	most: 8,
});

const DASH: IAmountSetting = {
	id: "dash",
	kind: "amount",
	name: "Dash",
	about: "How many pixels long each dash is. It shows once there's a gap.",
	starts: 4,
	least: 1,
	most: 64,
};
const DASH_GAP: IAmountSetting = {
	id: "gap",
	kind: "amount",
	name: "Gap",
	about: "Pixels left out between dashes. At 0 the line is whole.",
	starts: 0,
	least: 0,
	most: 64,
};

const LINE_WIDTH: IAmountSetting = {
	id: "lineWidth",
	kind: "amount",
	name: "Line width",
	about: "How many pixels thick the outline is.",
	starts: 1,
	least: 1,
	most: 32,
	whyOff: ({ isFilled }) => (isFilled ? "Turn off Filled first." : null),
};
const CORNERS: IAmountSetting = {
	id: "corners",
	kind: "amount",
	name: "Corners",
	about: "How many pixels the corners are rounded by.",
	starts: 0,
	least: 0,
	most: 64,
};

const BOX_CONTRAST = share(
	"contrast",
	"Contrast",
	"How far apart the sides are in light and shade.",
	{
		least: 0,
		most: 2,
	},
);

const IS_FILLED_EVERYWHERE: ISwitchSetting = {
	id: "everywhere",
	kind: "switch",
	name: "Everywhere",
	about: "Fills that color wherever it is in the picture, not only where it's joined.",
	starts: false,
};

const IS_ROUND: ISwitchSetting = {
	id: "round",
	kind: "switch",
	name: "Round",
	about: "Runs outward from where you press, like a glow, instead of straight along the drag.",
	starts: false,
};
const DITHER = share(
	"dither",
	"Dots",
	"How much the shades mix in dots where they meet. At 0 they're clean bands.",
	{
		least: 0,
		most: 1,
	},
);

/** Whether a place in a box is within its rounded corners. */
const isInRounded = (u: number, v: number, w: number, h: number, radius: number) => {
	const r = Math.min(radius, w / 2, h / 2);
	const across = Math.max(r - (u + 0.5), u + 0.5 - (w - r), 0);
	const down = Math.max(r - (v + 0.5), v + 0.5 - (h - r), 0);

	return Math.hypot(across, down) <= r || r <= 0;
};

/** Lines, shapes, brushes, text and fills, in the color or texture in hand. */
export const DRAW_TOOLS: readonly IPixelTool[] = [
	{
		id: "pencil",
		name: "Pencil",
		group: "draw",
		key: "B",
		hint: "Draws lines and paints. One pixel wide, a line never gets doubled corners.",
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
		hint: "Paints with an edge that fades out in dots, never in new colors.",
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
		hint: "Draws thick one way and thin the other, like a pen for lettering.",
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
		hint: "Strews dots of the color, more the longer you stay.",
		tags: "splatter noise speckle",
		takes: ["size", "ink"],
		settings: [SPRAY_DENSITY],
		size: 16,
		dab: (c, x, y) => {
			const count = timesOf(c, 2 * amount(c, SPRAY_DENSITY));

			for (let k = 0; k < count; k++) {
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
		hint: "Draws a straight line: drag from one end to the other.",
		tags: "straight",
		takes: ["size", "tip", "ink"],
		settings: [DASH_GAP, DASH],
		size: 1,
		drag: (c, from, to) => {
			const [dash, gap] = [amount(c, DASH), amount(c, DASH_GAP)];
			let gone = 0;
			alongLine(from, to, (x, y) => {
				if (gone % (dash + gap) < dash || gap === 0) {
					inTip(c, x, y, c.ink);
				}

				gone += 1;
			});
		},
	},
	{
		id: "rectangle",
		name: "Rectangle",
		group: "draw",
		key: "R",
		hint: "Drag from corner to corner.",
		tags: "square box shape",
		takes: ["ink", "fill"],
		settings: [LINE_WIDTH, CORNERS],
		isBoxed: true,
		drag: (c, from, to) => {
			const { x, y, w, h } = boxBetween(from, to);
			const left = Math.round(x - (w - 1) / 2);
			const [line, corners] = [amount(c, LINE_WIDTH), amount(c, CORNERS)];
			const [innerWidth, innerHeight] = [w - line * 2, h - line * 2];
			const isHollow = (u: number, v: number) =>
				u >= line &&
				v >= line &&
				u < w - line &&
				v < h - line &&
				isInRounded(u - line, v - line, innerWidth, innerHeight, corners - line);

			for (let v = 0; v < h; v++) {
				for (let u = 0; u < w; u++) {
					if (isInRounded(u, v, w, h, corners) && (c.options.isFilled || !isHollow(u, v))) {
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
		settings: [LINE_WIDTH],
		isBoxed: true,
		drag: (c, from, to) => {
			const { x, y, w, h } = boxBetween(from, to);
			const left = Math.round(x - (w - 1) / 2);
			const line = amount(c, LINE_WIDTH);
			const [halfWidth, halfHeight] = [w / 2 - line, h / 2 - line];
			/** Whether it's further in than a thick outline reaches; one pixel's is what has a neighbor outside. */
			const isHollow = (u: number, v: number) =>
				line > 1 &&
				halfWidth > 0 &&
				halfHeight > 0 &&
				((u + 0.5 - w / 2) / halfWidth) ** 2 + ((v + 0.5 - h / 2) / halfHeight) ** 2 <= 1;
			const isIn = (u: number, v: number) =>
				((u + 0.5 - w / 2) / (w / 2)) ** 2 + ((v + 0.5 - h / 2) / (h / 2)) ** 2 <= 1;

			for (let v = 0; v < h; v++) {
				for (let u = 0; u < w; u++) {
					if (
						isIn(u, v) &&
						(c.options.isFilled ||
							(line > 1 ? !isHollow(u, v) : NEIGHBORS.some(([p, q]) => !isIn(u + p, v + q))))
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
		settings: [BOX_CONTRAST],
		isBoxed: true,
		drag: (c, from, to) => {
			const { x, y, w: across, h } = boxBetween(from, to);
			const w = Math.max(across - (across % 2), 4);
			const left = Math.round(x - (w - 1) / 2);
			const [half, topHeight] = [w / 2, Math.round(w / 2)];
			const wall = Math.max(h - topHeight, 0);
			const top = y - topHeight - wall + 1;
			const { of, shade, isLit } = c.options;
			const contrast = amount(c, BOX_CONTRAST);
			const put = (u: number, v: number, by: number) =>
				c.put(left + u, top + v, of, clamp(shade + by * contrast, 0, SHADES - 1), 0, 0, !isLit);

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
		settings: [IS_FILLED_EVERYWHERE],
		press: (c, x, y) => {
			if (!isOn(c, IS_FILLED_EVERYWHERE)) {
				joined(c, x, y, c.ink);

				return;
			}

			const colorOf = (value: number) => (value < 0 ? value : Math.floor(value / SHADES));
			const wanted = colorOf(c.at(x, y));

			for (let v = 0; v < c.height; v++) {
				for (let u = 0; u < c.width; u++) {
					if (colorOf(c.at(u, v)) === wanted) {
						c.ink(u, v);
					}
				}
			}
		},
	},
	{
		id: "gradient",
		name: "Gradient",
		group: "draw",
		hint: "Drag from dark to light: dithered, in the shades you have.",
		tags: "fade dither sky",
		takes: ["color"],
		settings: [DITHER, IS_ROUND],
		drag: (c, from, to) => {
			const [isRound, dither] = [isOn(c, IS_ROUND), amount(c, DITHER)];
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
					const [u, v] = [x - from[0], y - from[1]];
					// Round, it's lightest where it was pressed.
					const gone = isRound ? 1 - Math.sqrt((u * u + v * v) / far) : (u * dx + v * dy) / far;
					const dots = 0.5 + (ditherAt(x, y) - 0.5) * dither;
					c.put(x, y, c.options.of, Math.floor(clamp(gone, 0, 1) * 6 + dots), 0, 0, true);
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
