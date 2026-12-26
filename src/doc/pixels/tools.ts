import { type IDrawnPixels, NOTHING } from "./draw";
import { clamp, ditherAt, hashAt, seededRandom } from "./field";
import { type ILettersInHand, LETTERS, spotsOfText } from "./letters";
import { gapOfStamp, type IStampInHand, NO_STAMP, pixelsOfBrush } from "./ownBrush";
import { FACING_PARTS, type IPaint, type IPixelBox, SHADE_PARTS } from "./paint";
import { SHADES } from "./ramps";
import { type IMask, isInMask } from "./selection";
import { textureOf } from "./textureList";
import { texelAt } from "./textures";

/** What a brush touches the picture with. */
export interface IBrushTip {
	size: number;
	shape: "round" | "square";
	/** How far out it's solid, from 0 to 1: past that it thins out in dots, never in new colors. */
	hardness: number;
}

/** What a tool draws with, and how. Every tool that fills or strokes takes a texture as well as a color. */
export interface IToolOptions {
	/** The color's id: a material's, or one of one's own. */
	of: string;
	shade: number;
	/** A texture's id, or null for the plain color. */
	texture: string | null;
	size: number;
	tipShape: IBrushTip["shape"];
	hardness: number;
	/** Whether a plain color takes the light, or stays the very one that was picked. */
	isLit: boolean;
	mirror: "none" | "sideways" | "both";
	/** What goes off one side comes in at the other, for a tile that repeats. */
	wraps: boolean;
	isFilled: boolean;
	letters: ILettersInHand;
	stamp: IStampInHand;
	seed: number;
}

/** Off the picture, where nothing can be painted, and inside it with nothing there. */
const OUTSIDE = -2;
const EMPTY = -1;

/** What a tool draws on: paint that keeps how it takes the light. */
export interface ICanvas {
	options: IToolOptions;
	width: number;
	height: number;
	random: () => number;
	/** The color or texture in hand, at a place. */
	ink: (x: number, y: number) => void;
	/** A pixel that takes the light, unless it's fixed. */
	put: (
		x: number,
		y: number,
		of: string,
		shade: number,
		nx?: number,
		ny?: number,
		isFixed?: boolean,
	) => void;
	/** So many shades up or down, once a stroke. */
	shift: (x: number, y: number, by: number) => void;
	clear: (x: number, y: number) => void;
	/** What's there as it looked when the stroke began: a color's place times `SHADES` plus a shade; below zero is nothing. */
	at: (x: number, y: number) => number;
	/** The color `at` tells of. */
	colorAt: (value: number) => string;
	isThing: (x: number, y: number) => boolean;
	/** Whether this stroke comes here for the first time. */
	isFirst: (x: number, y: number) => boolean;
	/** The box round everything it has changed since that was last asked for; null for nothing. */
	takeChanged: () => IPixelBox | null;
	/** Counts a box as changed too: what was put back to how it was. */
	touch: (box: IPixelBox | null) => void;
	/** What a pixel holds now, to put back later. */
	hold: (x: number, y: number) => () => void;
}

/** A canvas over a layer's paint, which it writes into. `before` is what the tool sees. */
export const newCanvas = (
	paint: IPaint,
	before: IDrawnPixels,
	colorIds: readonly string[],
	given: IToolOptions,
	/** Only what's in it changes. */
	mask: IMask | null = null,
): ICanvas => {
	// Its own: a pen changes the size as it goes.
	const options = { ...given };
	const { width, height } = paint;
	const seen = new Uint8Array(width * height);
	const texture = options.texture ? textureOf(options.texture) : undefined;
	const places = new Map(colorIds.map((id, i) => [id, i]));
	let changed: IPixelBox | null = null;
	const touch = (i: number) => {
		const x = i % width;
		const y = (i - x) / width;
		if (!changed) {
			changed = { left: x, top: y, right: x + 1, bottom: y + 1 };
			return;
		}
		changed.left = Math.min(changed.left, x);
		changed.top = Math.min(changed.top, y);
		changed.right = Math.max(changed.right, x + 1);
		changed.bottom = Math.max(changed.bottom, y + 1);
	};
	/** A place, and its likenesses across the middle. */
	const each = (x: number, y: number, visit: (i: number, flipX: number, flipY: number) => void) => {
		const X = Math.round(x);
		const Y = Math.round(y);
		const one = (a: number, b: number, fx: number, fy: number) => {
			const u = options.wraps ? ((a % width) + width) % width : a;
			const v = options.wraps ? ((b % height) + height) % height : b;
			if (u >= 0 && v >= 0 && u < width && v < height && (!mask || isInMask(mask, u, v))) {
				touch(v * width + u);
				visit(v * width + u, fx, fy);
			}
		};
		one(X, Y, 1, 1);
		if (options.mirror !== "none") {
			one(width - 1 - X, Y, -1, 1);
		}
		if (options.mirror === "both") {
			one(X, height - 1 - Y, 1, -1);
			one(width - 1 - X, height - 1 - Y, -1, -1);
		}
	};
	const put: ICanvas["put"] = (x, y, of, shade, nx = 0, ny = 0, isFixed = false) => {
		const place = places.get(of) ?? 0;
		each(x, y, (i, fx, fy) => {
			paint.of[i] = place;
			paint.shade[i] = clamp(Math.round(shade * SHADE_PARTS), -128, 127);
			paint.nx[i] = clamp(Math.round(nx * fx * FACING_PARTS), -127, 127);
			paint.ny[i] = clamp(Math.round(ny * fy * FACING_PARTS), -127, 127);
			paint.isFixed[i] = isFixed ? 1 : 0;
		});
	};
	return {
		options,
		width,
		height,
		random: seededRandom(options.seed),
		put,
		ink: (x, y) => {
			if (texture) {
				const X = Math.round(x);
				const Y = Math.round(y);
				const texel = texelAt(texture, X + 512, Y + 512);
				put(X, Y, texel.of, 4 + texel.shade, texel.nx * 0.7, texel.ny * 0.7 - 0.1, texel.glows);
			} else {
				put(x, y, options.of, options.shade, 0, 0, !options.isLit);
			}
		},
		shift: (x, y, by) =>
			each(x, y, (i) => {
				if (!seen[i] && (paint.of[i] ?? -1) >= 0) {
					seen[i] = 1;
					const [least, most] = paint.isFixed[i] ? [0, (SHADES - 1) * SHADE_PARTS] : [-128, 127];
					paint.shade[i] = clamp((paint.shade[i] ?? 0) + by * SHADE_PARTS, least, most);
				}
			}),
		clear: (x, y) =>
			each(x, y, (i) => {
				paint.of[i] = -1;
			}),
		at: (x, y) => {
			if (x < 0 || y < 0 || x >= width || y >= height) {
				return OUTSIDE;
			}
			const value = before.at[y * width + x] ?? NOTHING;
			return value === NOTHING ? EMPTY : value;
		},
		colorAt: (value) => colorIds[Math.floor(value / SHADES)] ?? colorIds[0] ?? "",
		isThing: (x, y) =>
			x >= 0 &&
			y >= 0 &&
			x < width &&
			y < height &&
			(before.at[y * width + x] ?? NOTHING) !== NOTHING,
		isFirst: (x, y) => {
			const i = y * width + x;
			if (x < 0 || y < 0 || x >= width || y >= height || seen[i]) {
				return false;
			}
			seen[i] = 1;
			return true;
		},
		takeChanged: () => {
			const box = changed;
			changed = null;
			return box;
		},
		touch: (box) => {
			if (box) {
				touch(box.top * width + box.left);
				touch((box.bottom - 1) * width + box.right - 1);
			}
		},
		hold: (x, y) => {
			if (x < 0 || y < 0 || x >= width || y >= height) {
				return () => {};
			}
			const i = y * width + x;
			const { of, shade, nx, ny, isFixed } = paint;
			const was = [of[i], shade[i], nx[i], ny[i], isFixed[i]];
			return () => {
				touch(i);
				[of[i], shade[i], nx[i], ny[i], isFixed[i]] = was;
			};
		},
	};
};

export type TSpot = readonly [x: number, y: number];
export type TToolGroup = "draw" | "nature" | "light" | "change";
/** `tip` is a brush whose shape and hardness are one's own, besides its size. */
type TOption = "size" | "tip" | "color" | "ink" | "fill" | "text" | "stamp";

export interface IPixelTool {
	id: string;
	name: string;
	group: TToolGroup;
	hint: string;
	/** Words to find it by, besides its name. */
	tags?: string;
	key?: string;
	takes: readonly TOption[];
	size?: number;
	/** How hard its tip is until it's changed; solid unless given. */
	hardness?: number;
	/** The color it starts with, until another is picked for it. */
	of?: string;
	/** What it goes by of what's there: the whole picture, or only the layer it paints on. */
	sees?: "picture" | "layer";
	/** How far apart its dabs are, as a share of its size. */
	gap?: number;
	/** Drawn as one goes: a dab at every step. */
	dab?: (canvas: ICanvas, x: number, y: number, dx: number, dy: number) => void;
	/** Drawn from where one pressed to where one is, again at every move. */
	drag?: (canvas: ICanvas, from: TSpot, to: TSpot) => void;
	/** Drawn at once where one presses. */
	press?: (canvas: ICanvas, x: number, y: number) => void;
}

const inDisc = (size: number, visit: (x: number, y: number, out: number) => void) => {
	const r = size / 2;
	const o = size % 2 ? 0 : 0.5;
	for (let y = -Math.ceil(r); y <= r; y++) {
		for (let x = -Math.ceil(r); x <= r; x++) {
			const d = Math.hypot(x + o, y + o);
			if (d <= r || (size <= 1 && !x && !y)) {
				visit(x, y, d / Math.max(r, 0.5));
			}
		}
	}
};

/** Every pixel of a brush's tip, from the one it's held at, and how far out each is: 1 is its edge. */
export const visitTip = (
	{ size, shape }: Pick<IBrushTip, "size" | "shape">,
	visit: (x: number, y: number, out: number) => void,
) => {
	if (shape === "round") {
		inDisc(size, (x, y, out) => {
			// Three wide and round is a plus: with its corners it would be the square one.
			if (size !== 3 || !x || !y) {
				visit(x, y, out);
			}
		});
		return;
	}
	const start = -Math.floor(size / 2);
	const o = size % 2 ? 0 : 0.5;
	for (let y = start; y < start + size; y++) {
		for (let x = start; x < start + size; x++) {
			visit(x, y, Math.max(Math.abs(x + o), Math.abs(y + o)) / Math.max(size / 2, 0.5));
		}
	}
};

/** Whether a brush paints this place, so far out from its middle: all of it where it's hard, dots past that. */
export const isInked = (x: number, y: number, out: number, hardness: number) =>
	out <= hardness || ditherAt(x, y) < (1.02 - out) / (1.02 - Math.min(hardness, 1));

/** The pixels a brush of one's own shape and hardness paints, held at a place. */
const inTip = (
	{ options: { size, tipShape, hardness } }: ICanvas,
	x: number,
	y: number,
	visit: (x: number, y: number) => void,
) =>
	visitTip({ size, shape: tipShape }, (u, v, out) => {
		if (isInked(x + u, y + v, out, hardness)) {
			visit(x + u, y + v);
		}
	});

/** Every pixel of a line one pixel wide, no corner doubled. */
export const alongLine = (
	[ax, ay]: TSpot,
	[bx, by]: TSpot,
	visit: (x: number, y: number) => void,
) => {
	const steps = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
	for (let i = 0; i <= steps; i++) {
		const t = steps ? i / steps : 0;
		visit(Math.round(ax + (bx - ax) * t), Math.round(ay + (by - ay) * t));
	}
};

/** What's joined to a place and the same as it. */
const alike = (
	canvas: ICanvas,
	x: number,
	y: number,
	visit: (x: number, y: number) => void,
	isAlike?: (x: number, y: number) => boolean,
) => {
	const value = canvas.at(x, y);
	const same = isAlike ?? ((u: number, v: number) => canvas.at(u, v) === value);
	const left: TSpot[] = [[x, y]];
	while (left.length > 0) {
		const [u, v] = left.pop() ?? [0, 0];
		if (same(u, v) && canvas.isFirst(u, v)) {
			visit(u, v);
			left.push([u + 1, v], [u - 1, v], [u, v + 1], [u, v - 1]);
		}
	}
};

/** What's joined to a place in small steps: the same material, no more than a shade from one pixel to the next, so a dithered sky is one and a dark line still stops it. */
const joined = (canvas: ICanvas, x: number, y: number, visit: (x: number, y: number) => void) => {
	const left: (readonly [number, number, number])[] = [[x, y, canvas.at(x, y)]];
	while (left.length > 0) {
		const [u, v, from] = left.pop() ?? [0, 0, -1];
		const value = canvas.at(u, v);
		if (
			(value < 0
				? value === from
				: from >= 0 &&
					Math.floor(value / SHADES) === Math.floor(from / SHADES) &&
					Math.abs(value - from) <= 1) &&
			canvas.isFirst(u, v)
		) {
			visit(u, v);
			left.push([u + 1, v, value], [u - 1, v, value], [u, v + 1, value], [u, v - 1, value]);
		}
	}
};

const CLUMPS = [
	["##.", "###", ".##"],
	[".##", "###", "##."],
	[".#.", "###", "##."],
	["##", "##"],
	[".##.", "####", ".##."],
];

const boxBetween = ([ax, ay]: TSpot, [bx, by]: TSpot) => ({
	x: (ax + bx) / 2,
	y: Math.max(ay, by),
	w: Math.abs(bx - ax) + 1,
	h: Math.abs(by - ay) + 1,
});
const NEIGHBORS: readonly TSpot[] = [
	[1, 0],
	[-1, 0],
	[0, 1],
	[0, -1],
];

/** The tool that draws with a brush of one's own. */
export const OWN_BRUSH_ID = "own";

export const TOOLS: readonly IPixelTool[] = [
	{
		id: "pencil",
		name: "Pencil",
		group: "draw",
		key: "B",
		hint: "Clean one-pixel lines, no doubled corners.",
		tags: "pen draw pixel",
		takes: ["size", "tip", "ink"],
		size: 1,
		dab: (c, x, y) => inTip(c, x, y, c.ink),
	},
	{
		id: "soft",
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
		name: "Ink nib",
		group: "draw",
		hint: "Thick one way, thin the other, like a pen for lettering.",
		tags: "calligraphy pen lettering",
		takes: ["size", "ink"],
		size: 7,
		dab: (c, x, y) => {
			for (let k = 0; k < c.options.size; k++) {
				const q = k - Math.floor(c.options.size / 2);
				c.ink(x + q, y - q);
				c.ink(x + q + 1, y - q);
			}
		},
	},
	{
		id: "spray",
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
		name: "Isometric box",
		group: "draw",
		hint: "Drag from corner to corner. Shift: a cube.",
		tags: "cube block isometric 3d tile",
		takes: ["color"],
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
	{
		id: "leaves",
		name: "Leaves",
		group: "nature",
		hint: "Clumps of leaves, lit by the sun.",
		tags: "bush foliage tree",
		of: "leaf",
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
		name: "Grass",
		group: "nature",
		hint: "Blades that grow up from the stroke.",
		tags: "field lawn blades",
		of: "leaf",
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
		name: "Flowers",
		group: "nature",
		hint: "Stalks with a flower on each.",
		tags: "meadow garden bloom",
		of: "bloom",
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
		name: "Fur",
		group: "nature",
		hint: "Hairs that lie the way you stroke.",
		tags: "hair animal coat",
		of: "wood",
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
		name: "Snow",
		group: "nature",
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
		name: "Ivy",
		group: "nature",
		hint: "Hangs from the edges you stroke along, or from the stroke itself where there's nothing.",
		tags: "vine moss creeper hang",
		of: "leaf",
		takes: ["size", "color"],
		size: 12,
		dab: (c, x, y) =>
			inDisc(c.options.size, (u, v) => {
				const X = x + u;
				const Y = y + v;
				const isEdge = c.isThing(X, Y) ? !c.isThing(X, Y - 1) : !v && !c.isThing(x, y);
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
			}),
	},
	{
		id: "lighter",
		name: "Lighter",
		group: "light",
		key: "D",
		hint: "One shade up its own ramp, once a stroke.",
		tags: "dodge highlight bright",
		takes: ["size", "tip"],
		size: 9,
		dab: (c, x, y) => inTip(c, x, y, (u, v) => c.shift(u, v, 1)),
	},
	{
		id: "darker",
		name: "Darker",
		group: "light",
		key: "S",
		hint: "One shade down its own ramp, once a stroke.",
		tags: "burn shadow shade",
		takes: ["size", "tip"],
		size: 9,
		dab: (c, x, y) => inTip(c, x, y, (u, v) => c.shift(u, v, -1)),
	},
	{
		id: "soft-light",
		name: "Soft light",
		group: "light",
		hint: "Lighter in the middle, dots at the edge.",
		tags: "glow dither highlight",
		takes: ["size", "tip"],
		size: 22,
		hardness: 0,
		dab: (c, x, y) => inTip(c, x, y, (u, v) => c.shift(u, v, 1)),
	},
	{
		id: "soft-shade",
		name: "Soft shade",
		group: "light",
		hint: "Darker in the middle, dots at the edge.",
		tags: "shadow dither",
		takes: ["size", "tip"],
		size: 22,
		hardness: 0,
		dab: (c, x, y) => inTip(c, x, y, (u, v) => c.shift(u, v, -1)),
	},
	{
		id: "rim",
		name: "Rim light",
		group: "light",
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
		name: "Outline",
		group: "light",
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
	{
		id: "recolor",
		name: "Recolor",
		group: "change",
		sees: "layer",
		hint: "Changes what it's made of. The light and shade stay.",
		tags: "tint replace hue material",
		of: "bloom",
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
		name: "Swap color",
		group: "change",
		sees: "layer",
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
		name: "Blend",
		group: "change",
		sees: "layer",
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
		name: "Smudge",
		group: "change",
		sees: "layer",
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
		name: "Wear down",
		group: "change",
		sees: "layer",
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
		name: "Tidy",
		group: "change",
		sees: "layer",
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

/** The pixels a tool works on, from the one it's held at: what its outline under the pointer goes round. */
export const reachOf = (
	{ id, takes }: IPixelTool,
	{ size, shape }: Pick<IBrushTip, "size" | "shape">,
	letters: ILettersInHand = LETTERS,
	stamp: IStampInHand = NO_STAMP,
): TSpot[] => {
	const spots: TSpot[] = [];
	if (takes.includes("stamp")) {
		return stamp.brush ? pixelsOfBrush(stamp.brush).map(({ x, y }) => [x, y]) : [[0, 0]];
	}
	if (takes.includes("text")) {
		return spotsOfText(letters.text, letters.face, letters.size);
	}
	if (id === "nib") {
		for (let k = 0; k < size; k++) {
			const q = k - Math.floor(size / 2);
			spots.push([q, -q], [q + 1, -q]);
		}
		return spots;
	}
	const tip = { size: takes.includes("size") ? size : 1, shape };
	visitTip(takes.includes("tip") ? tip : { ...tip, shape: "round" }, (x, y) => {
		spots.push([x, y]);
	});
	return spots;
};

export const TOOL_GROUPS: readonly { id: TToolGroup; name: string }[] = [
	{ id: "draw", name: "Draw" },
	{ id: "nature", name: "Nature" },
	{ id: "light", name: "Light" },
	{ id: "change", name: "Change" },
];
export const toolOf = (id: string) => TOOLS.find((tool) => tool.id === id);

/** What a pen makes of a tip where it is: how hard it's pressed changes it along the stroke. */
export type TPenTip = Pick<IBrushTip, "size" | "hardness">;

type TGoTo = (x: number, y: number, pen?: TPenTip) => void;

/** Dabs along a stroke, evenly apart however fast it goes. */
const strokeOf = (tool: IPixelTool, canvas: ICanvas): TGoTo => {
	const { options } = canvas;
	let last: TSpot | null = null;
	let gone = 0;
	return (x, y, pen) => {
		const { size, hardness } = options;
		const to = pen ?? { size, hardness };
		/** The tip partway from how it was to how it is here. */
		const tipAt = (share: number) => {
			options.size = Math.max(1, Math.round(size + (to.size - size) * share));
			options.hardness = hardness + (to.hardness - hardness) * share;
		};
		if (!last) {
			tipAt(1);
			tool.dab?.(canvas, x, y, 0, 1);
			last = [x, y];
			return;
		}
		const [fx, fy] = last;
		const steps = Math.max(Math.abs(x - fx), Math.abs(y - fy));
		if (steps === 0 && to.size > size && !tool.gap) {
			// Pressed harder where it is.
			tipAt(1);
			tool.dab?.(canvas, x, y, 0, 1);
			return;
		}
		for (let i = 1; i <= steps; i++) {
			gone += 1;
			tipAt(i / steps);
			const gap = tool.takes.includes("stamp")
				? gapOfStamp(options.stamp)
				: Math.max(1, options.size * (tool.gap ?? 0));
			if (gone >= gap) {
				gone = 0;
				tool.dab?.(
					canvas,
					Math.round(fx + ((x - fx) * i) / steps),
					Math.round(fy + ((y - fy) * i) / steps),
					x - fx,
					y - fy,
				);
			}
		}
		last = [x, y];
	};
};

/**
 * A stroke one pixel wide: where the way turns by a pixel across and a pixel down, the corner between
 * the two is taken out again, so a line drawn by hand is never two thick.
 */
const cleanStrokeOf = (canvas: ICanvas): TGoTo => {
	const trail: { x: number; y: number; putBack: () => void }[] = [];
	const dot = (x: number, y: number) => {
		const last = trail.at(-1);
		if (last?.x === x && last.y === y) {
			return;
		}
		const before = trail.at(-2);
		if (
			last &&
			before &&
			canvas.options.mirror === "none" &&
			Math.abs(before.x - x) === 1 &&
			Math.abs(before.y - y) === 1 &&
			(last.x === before.x || last.y === before.y) &&
			(last.x === x || last.y === y)
		) {
			trail.pop();
			last.putBack();
		}
		trail.push({ x, y, putBack: canvas.hold(x, y) });
		canvas.ink(x, y);
	};
	return (x, y) => {
		const last = trail.at(-1);
		if (last) {
			alongLine([last.x, last.y], [x, y], dot);
		} else {
			dot(x, y);
		}
	};
};

/** What draws along a stroke: told each place it comes to. */
export const strokeWith = (tool: IPixelTool, canvas: ICanvas) =>
	tool.id === "pencil" && canvas.options.size === 1
		? cleanStrokeOf(canvas)
		: strokeOf(tool, canvas);

/** A whole stroke at once, from one place to another: for a tool's picture, and for tests. */
export const drawOnce = (tool: IPixelTool, canvas: ICanvas, from: TSpot, to: TSpot) => {
	if (tool.dab) {
		const stroke = strokeWith(tool, canvas);
		stroke(...from);
		stroke(...to);
	}
	tool.drag?.(canvas, from, to);
	tool.press?.(canvas, ...from);
};
