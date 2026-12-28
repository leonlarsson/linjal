import { clamp } from "#/lib/math";

/**
 * What stands and floats in a Pixel land, each from a recipe that's drawn for the height it has in
 * whole pixels, so a pine of six pixels is a pine and not a small picture of a large one. A sprite
 * is drawn from where it stands: x to either side of its middle, y up from its foot.
 */

/** What a pixel of a sprite is, which the hour and the distance turn into a color. */
export type TInk = "dark" | "base" | "lit" | "snow" | "snowDim" | "lamp" | "pale" | "paleDim";
export type TPut = (x: number, y: number, ink: TInk) => void;

/** A number from 0 to 1 that's always the same for the same three. */
export const chanceOf = (seed: number, a: number, b = 0) => {
	let h = (Math.imul(seed | 0, 374761393) + Math.imul(a | 0, 668265263)) | 0;
	h = (h + Math.imul(b | 0, 2147483647 - 1640531526)) | 0;
	h = Math.imul(h ^ (h >>> 13), 1274126177);
	h = Math.imul(h ^ (h >>> 16), 2246822519);

	return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
};

const smooth = (t: number) => t * t * (3 - 2 * t);

/** Hills and hollows along a line, one a unit apart, from 0 to 1. */
export const waveOf = (seed: number, x: number) => {
	const i = Math.floor(x);
	const [a, b] = [chanceOf(seed, i), chanceOf(seed, i + 1)];

	return a + (b - a) * smooth(x - i);
};

/** The same over a plane. */
export const bumpsOf = (seed: number, x: number, y: number) => {
	const [i, j] = [Math.floor(x), Math.floor(y)];
	const [u, v] = [smooth(x - i), smooth(y - j)];
	const top = chanceOf(seed, i, j) * (1 - u) + chanceOf(seed, i + 1, j) * u;
	const under = chanceOf(seed, i, j + 1) * (1 - u) + chanceOf(seed, i + 1, j + 1) * u;

	return top + (under - top) * v;
};

/**
 * What `bumpsOf()` gives, for many places one after another: it holds on to the four throws round
 * the last one, since the next is nearly always between the same four.
 */
export const bumpsField = (seed: number) => {
	const held = new Float64Array(4);
	let [atX, atY] = [0.5, 0.5];

	return (x: number, y: number) => {
		const i = Math.floor(x);
		const j = Math.floor(y);

		if (i !== atX || j !== atY) {
			const isNext = i === atX + 1 && j === atY;
			held[0] = isNext ? held[1] : chanceOf(seed, i, j);
			held[2] = isNext ? held[3] : chanceOf(seed, i, j + 1);
			held[1] = chanceOf(seed, i + 1, j);
			held[3] = chanceOf(seed, i + 1, j + 1);
			atX = i;
			atY = j;
		}

		const u = smooth(x - i);
		const top = held[0] * (1 - u) + held[1] * u;
		const under = held[2] * (1 - u) + held[3] * u;

		return top + (under - top) * smooth(y - j);
	};
};

export interface ISpriteLook {
	/** How tall, in pixels. */
	tall: number;
	seed: number;
	/** Which side the light comes from: -1 the left, 1 the right. */
	light: number;
	/** How much snow lies on it, from 0 to 1. */
	snow: number;
}

/** A pine: tiers of boughs, each wider than the last, their tips hanging out over the next. */
export const drawPine = (put: TPut, { tall, seed, light, snow }: ISpriteLook) => {
	const h = Math.max(Math.round(tall), 2);
	const trunk = h < 7 ? 1 : Math.max(Math.round(h * 0.09), 1);
	const crown = h - trunk;
	const wide = Math.max(crown * (0.2 + chanceOf(seed, 1) * 0.07), 1);
	const tiers = Math.max(Math.round(Math.sqrt(crown) * 0.95), 1);
	const thick = Math.max(Math.floor(h / 22), 0);

	for (let y = 0; y < trunk; y++) {
		for (let x = -thick; x <= thick; x++) {
			put(x, y, "dark");
		}
	}

	for (let i = 0; i < crown; i++) {
		// From the top down: `t` how far, `u` how far down its own tier.
		const t = (i + 0.5) / crown;
		const down = t ** 0.86 * tiers;
		const tier = Math.floor(down);
		const u = down - tier;
		const reach = ((tier + 0.75) / tiers) * wide;
		const half = i === 0 ? 0 : reach * (0.42 + 0.62 * u);
		const y = h - 1 - i;
		const lean = (side: number) =>
			(chanceOf(seed, tier * 2 + (side > 0 ? 1 : 0), 7) - 0.5) * 0.35 * reach;
		const left = -Math.round(Math.max(half + lean(-1) * u, 0));
		const right = Math.round(Math.max(half + lean(1) * u, 0));

		for (let x = left; x <= right; x++) {
			const lit = light < 0 ? x - left : right - x;
			const far = light < 0 ? right - x : x - left;
			const span = right - left;
			// Snow lies on each tier's shoulders; the light on the tips that face it.
			const isShoulder = u < 0.34 + 0.2 * chanceOf(seed, x, tier + 40) || i < 2;
			let ink: TInk = "base";

			if (span >= 3 && far < span * 0.3 && !isShoulder) {
				ink = "dark";
			}

			if (lit <= span * (0.16 + 0.22 * u) && u > 0.3 && h > 7) {
				ink = "lit";
			}

			if (snow > 0 && h > 4 && isShoulder && chanceOf(seed, tier, 90) < 0.35 + snow) {
				ink = lit <= span * 0.6 ? "snow" : "snowDim";
			}

			put(x, y, ink);
		}
	}
};

/** Balls of leaves, lit on the side the light comes from: what broad trees, bushes and clouds are. */
const drawBalls = (
	put: TPut,
	balls: { x: number; y: number; r: number }[],
	light: number,
	inks: [TInk, TInk, TInk],
) => {
	const left = Math.floor(Math.min(...balls.map((one) => one.x - one.r)));
	const right = Math.ceil(Math.max(...balls.map((one) => one.x + one.r)));
	const low = Math.floor(Math.min(...balls.map((one) => one.y - one.r)));
	const high = Math.ceil(Math.max(...balls.map((one) => one.y + one.r)));
	const isIn = (x: number, y: number, grown = 0) =>
		balls.some((one) => (x - one.x) ** 2 + (y - one.y) ** 2 <= (one.r + grown) ** 2);

	for (let y = low; y <= high; y++) {
		for (let x = left; x <= right; x++) {
			if (!isIn(x, y)) {
				continue;
			}

			// Each ball is lit on its own, from above on the light's side, those in front last.
			let ink = inks[1];

			for (const one of balls) {
				const [u, v] = [(x - one.x) / one.r, (y - one.y) / one.r];

				if (u * u + v * v > 1) {
					continue;
				}

				const lit = v * 0.8 + u * light * 0.55;
				ink = lit > 0.34 ? inks[0] : lit < -0.42 ? inks[2] : inks[1];
			}

			put(x, y, ink);
		}
	}
};

/** A broad tree: a crown of leaves on a trunk. */
export const drawLeafy = (put: TPut, { tall, seed, light, snow }: ISpriteLook) => {
	const h = Math.max(Math.round(tall), 3);
	const r = h * 0.3;
	const thick = Math.floor(h / 16);

	for (let y = 0; y < h * 0.45; y++) {
		for (let x = -thick; x <= thick; x++) {
			put(x, y, "dark");
		}
	}

	const balls = [
		{ x: r * 0.75, y: h * 0.5, r: r * 0.72 },
		{ x: -r * 0.8, y: h * 0.47, r: r * 0.68 },
		{ x: (chanceOf(seed, 3) - 0.5) * r * 0.7, y: h - r * 0.95 - 0.5, r: r * 0.92 },
		{ x: (chanceOf(seed, 4) - 0.5) * r, y: h * 0.52, r: r * 0.7 },
	];
	drawBalls(put, balls, light, snow > 0.3 ? ["snow", "base", "dark"] : ["lit", "base", "dark"]);
};

/** A line of whole pixels from one place to another, no corner filled twice. */
const drawLine = (
	from: [number, number],
	to: [number, number],
	at: (x: number, y: number) => void,
) => {
	const [x0, y0] = from.map(Math.round);
	const [x1, y1] = to.map(Math.round);
	const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);

	for (let i = 0; i <= steps; i++) {
		at(Math.round(x0 + ((x1 - x0) * i) / steps), Math.round(y0 + ((y1 - y0) * i) / steps));
	}
};

/** A palm: a trunk that leans and bends up, and fronds that arch from its top. */
export const drawPalm = (put: TPut, { tall, seed, light }: ISpriteLook) => {
	const h = Math.max(Math.round(tall), 4);
	const lean = (chanceOf(seed, 5) < 0.5 ? -1 : 1) * h * (0.1 + chanceOf(seed, 6) * 0.22);
	const top = h * 0.8;
	const thick = h > 26 ? 1 : 0;
	const xAt = (y: number) => Math.round(lean * (y / top) ** 1.7);

	for (let y = 0; y < top; y++) {
		const wide = thick + (y < h * 0.08 && h > 14 ? 1 : 0);

		for (let x = 0; x <= wide; x++) {
			put(xAt(y) + x, y, x === (light < 0 ? 0 : wide) && h > 16 ? "lit" : "dark");
		}
	}

	const [cx, cy] = [xAt(top), Math.round(top)];
	const reach = h * 0.34;
	const fronds = h < 12 ? 5 : 7;

	for (let i = 0; i < fronds; i++) {
		const turn = (i / (fronds - 1)) * Math.PI;
		const [ox, oy] = [Math.cos(turn), Math.sin(turn)];
		const long = reach * (0.85 + chanceOf(seed, i, 9) * 0.3);
		const steps = Math.ceil(long * 1.5);

		for (let k = 0; k <= steps; k++) {
			const t = k / steps;
			const x = Math.round(cx + ox * long * t);
			// Up and out, then down under its own weight.
			const y = Math.round(cy + (oy * 0.75 + 0.35) * long * t - long * 0.95 * t * t);
			const ink: TInk = ox * light > 0.2 || oy > 0.8 ? "lit" : "base";
			put(x, y, h > 10 ? ink : "base");

			// Leaves hang from its rib.
			if (h > 13 && k % 2 === 0 && t > 0.15) {
				const hang = Math.max(Math.round(h * 0.05 * (1.2 - t)), 1);

				for (let d = 1; d <= hang; d++) {
					put(x, y - d, "base");
				}
			}
		}
	}

	if (h > 18) {
		put(cx - 1, cy - 1, "dark");
		put(cx + 1, cy - 1, "dark");
	}
};

/** A cactus: a column with an arm or two, each going out and then up. */
export const drawCactus = (put: TPut, { tall, seed, light }: ISpriteLook) => {
	const h = Math.max(Math.round(tall), 3);
	const wide = Math.max(Math.round(h * 0.15), h > 8 ? 2 : 1);
	/** Round at its top, and at its elbow where it's an arm; ribbed where there's room for that. */
	const column = (x0: number, from: number, to: number, w: number, elbow = 0) => {
		for (let y = from; y < to; y++) {
			const fromTop = to - 1 - y;
			const cut = w > 2 && fromTop < w * 0.3 ? Math.ceil(w * 0.3 - fromTop) : 0;
			const bend = elbow !== 0 && w > 1 && y - from < w * 0.4 ? Math.ceil(w * 0.4 - (y - from)) : 0;
			const [left, right] = [cut + (elbow < 0 ? bend : 0), w - 1 - cut - (elbow > 0 ? bend : 0)];

			for (let x = left; x <= right; x++) {
				// From its light side to its dark one.
				const across = light < 0 ? x : w - 1 - x;
				const isRib = w > 4 && across % 3 === 2 && fromTop > w * 0.3;
				const ink =
					h > 7 && across <= (w > 6 ? 1 : 0)
						? "lit"
						: w > 2 && (across >= w - Math.max(Math.round(w * 0.25), 1) || isRib)
							? "dark"
							: "base";
				put(x0 + x, y, ink);
			}
		}
	};
	const left = -Math.floor(wide / 2);
	column(left, 0, h, wide);

	if (h < 5) {
		return;
	}

	const arm = Math.max(Math.round(wide * 0.75), 1);
	const out = Math.max(Math.round(h * 0.1), 1);
	const first = chanceOf(seed, 12) < 0.5 ? -1 : 1;

	for (const side of [-1, 1]) {
		// A young one has a single arm, or none yet.
		if (side !== first && chanceOf(seed, 11) < 0.35) {
			continue;
		}

		const y = Math.round(h * (0.26 + chanceOf(seed, side + 20) * 0.26));
		const up = Math.round(h * (0.16 + chanceOf(seed, side + 30) * 0.24));
		const x0 = side < 0 ? left - out - arm : left + wide + out;
		const [from, to] = side < 0 ? [x0 + arm, left] : [left + wide, x0];

		for (let x = from; x < to; x++) {
			for (let d = 0; d < arm; d++) {
				put(x, y + d, d === arm - 1 && arm > 1 ? "lit" : d === 0 && arm > 2 ? "dark" : "base");
			}
		}

		column(x0, y, Math.min(y + arm + up, h - 1), arm, side);
	}

	// Flowers on the crowns of a large one.
	if (h > 30 && chanceOf(seed, 13) < 0.6) {
		for (let x = left + 1; x < left + wide - 1; x += 2) {
			put(x, h, "pale");
		}
	}
};

/** A bare tree: a trunk that parts, and parts again. */
export const drawBare = (put: TPut, { tall, seed, snow }: ISpriteLook) => {
	const h = Math.max(Math.round(tall), 4);
	const branch = (x: number, y: number, turn: number, long: number, depth: number, n: number) => {
		const to: [number, number] = [x + Math.sin(turn) * long, y + Math.cos(turn) * long];
		drawLine([x, y], to, (px, py) => {
			put(px, py, "dark");

			if (depth === 0 && h > 18) {
				put(px + 1, py, "base");
			}

			if (snow > 0.3 && depth > 0 && Math.abs(turn) > 0.5) {
				put(px, py + 1, "snow");
			}
		});

		if (long > 2.4 && depth < 5) {
			const open = 0.35 + chanceOf(seed, n, 1) * 0.35;
			branch(
				to[0],
				to[1],
				turn - open,
				long * (0.62 + chanceOf(seed, n, 2) * 0.16),
				depth + 1,
				n * 2,
			);
			branch(
				to[0],
				to[1],
				turn + open,
				long * (0.62 + chanceOf(seed, n, 3) * 0.16),
				depth + 1,
				n * 2 + 1,
			);
		}
	};
	branch(0, 0, (chanceOf(seed, 8) - 0.5) * 0.2, h * 0.32, 0, 1);
};

/** A cabin: a gable to the front, a long roof beside it, a door, a lit window, a chimney. */
export const drawCabin = (put: TPut, { tall, seed, light, snow }: ISpriteLook) => {
	const h = Math.max(Math.round(tall), 4);
	const wall = Math.max(Math.round(h * 0.46), 2);
	const roof = h - wall;
	const half = Math.max(roof - 1, 1);
	const long = Math.round(h * (0.75 + chanceOf(seed, 2) * 0.35));
	// The long side goes away from the light, so the gable is what's lit.
	const away = -light;
	const at = (x: number, y: number, ink: TInk) => put(away < 0 ? -x : x, y, ink);
	const shift = -Math.round(long / 2);

	for (let y = 0; y < wall; y++) {
		for (let x = -half + 1; x < half; x++) {
			at(shift + x, y, "lit");
		}

		for (let x = half; x < half + long; x++) {
			at(shift + x, y, "base");
		}
	}

	for (let i = 0; i < roof; i++) {
		const y = wall + i;
		const w = half - i;

		for (let x = -w + 1; x < w; x++) {
			at(shift + x, y, "lit");
		}

		for (let x = Math.max(w, 0); x < w + long + 1; x++) {
			at(shift + x, y, snow > 0.25 ? (i === 0 ? "snowDim" : "snow") : "dark");
		}

		at(shift - w, y, snow > 0.25 ? "snow" : "dark");
	}

	for (let x = 0; x <= long; x++) {
		at(shift + x, h, snow > 0.25 ? "snow" : "dark");
	}

	if (h >= 9) {
		const up = Math.max(Math.round(h * 0.2), 2);
		const x0 = shift + Math.round(long * 0.66);

		for (let y = 0; y < up; y++) {
			for (let x = 0; x < Math.max(Math.round(h * 0.09), 1); x++) {
				at(x0 + x, h + y, "dark");
			}
		}
	}

	// A door in the gable, and windows with the light on.
	const pane = Math.max(Math.round(h * 0.13), 1);

	if (h >= 7) {
		const door = Math.max(Math.round(wall * 0.66), 2);

		for (let y = 0; y < door; y++) {
			for (let x = 0; x < Math.max(pane, 1); x++) {
				at(shift - Math.floor(pane / 2) + x, y, "dark");
			}
		}

		if (h >= 14) {
			for (let y = 0; y < pane; y++) {
				for (let x = 0; x < pane; x++) {
					at(shift - Math.floor(pane / 2) + x, wall + Math.round(roof * 0.25) + y, "lamp");
				}
			}
		}
	}

	const sill = Math.max(Math.round((wall - pane) / 2), 0);
	const windows = h < 12 ? 1 : 2;

	for (let i = 0; i < windows; i++) {
		const x0 = shift + half + Math.round((long * (i + 0.5)) / windows) - Math.ceil(pane / 2);

		for (let y = 0; y < pane; y++) {
			for (let x = 0; x < pane; x++) {
				at(x0 + x, sill + y, "lamp");
			}
		}
	}
};

/** Where a cabin's smoke leaves its chimney, from the middle of its foot; null for one too small. */
export const chimneyOf = ({ tall, seed, light }: ISpriteLook) => {
	const h = Math.max(Math.round(tall), 4);

	if (h < 9) {
		return null;
	}

	const long = Math.round(h * (0.75 + chanceOf(seed, 2) * 0.35));
	const x = Math.round(long * 0.66) - Math.round(long / 2);

	return { x: light > 0 ? -x : x, y: h + Math.max(Math.round(h * 0.2), 2) };
};

/** A lighthouse: a tower that narrows, in bands, with its lamp under a cap. */
export const drawLighthouse = (put: TPut, { tall, light }: ISpriteLook) => {
	const h = Math.max(Math.round(tall), 6);
	const lamp = Math.max(Math.round(h * 0.1), 1);
	const cap = Math.max(Math.round(h * 0.07), 1);
	const body = h - lamp - cap;
	const [foot, neck] = [Math.max(h * 0.12, 1), Math.max(h * 0.075, 0.6)];
	const band = Math.max(Math.round(body / 5), 1);

	for (let y = 0; y < body; y++) {
		const half = Math.round(foot + (neck - foot) * (y / body));
		const isPale = Math.floor(y / band) % 2 === 0;

		for (let x = -half; x <= half; x++) {
			const isLit = x * light >= -half * 0.2;
			put(x, y, isPale ? (isLit ? "pale" : "paleDim") : isLit ? "base" : "dark");
		}
	}

	const half = Math.round(neck);

	for (let x = -half - 1; x <= half + 1; x++) {
		put(x, body, "dark");
	}

	for (let y = 0; y < lamp; y++) {
		for (let x = -half; x <= half; x++) {
			put(x, body + 1 + y, "lamp");
		}
	}

	for (let y = 0; y <= cap; y++) {
		const w = Math.round((half + 0.5) * (1 - y / (cap + 1)));

		for (let x = -w; x <= w; x++) {
			put(x, body + 1 + lamp + y, "dark");
		}
	}
};

/** A boat under sail: a hull, a mast, a mainsail and a jib. */
export const drawSail = (put: TPut, { tall, light }: ISpriteLook) => {
	const h = Math.max(Math.round(tall), 4);
	const hull = Math.max(Math.round(h * 0.13), 1);
	const half = Math.max(Math.round(h * 0.34), 2);

	for (let y = 0; y < hull; y++) {
		const cut = hull - 1 - y;

		for (let x = -half + cut * 2; x <= half - cut; x++) {
			put(x, y, y === hull - 1 && hull > 1 ? "lit" : "dark");
		}
	}

	const from = hull + (h > 8 ? 1 : 0);

	for (let y = hull; y < h; y++) {
		put(0, y, "dark");
	}

	const sail = h - from - 1;

	for (let i = 0; i <= sail; i++) {
		const t = i / Math.max(sail, 1);
		const main = Math.round(half * 0.92 * (1 - t ** 1.15));

		for (let x = 1; x <= main; x++) {
			put(x, from + i, light > 0 || x > main * 0.55 ? "pale" : "paleDim");
		}

		const jib = Math.round(half * 0.7 * (1 - t / 0.84));

		for (let x = 1; x <= jib; x++) {
			put(-x, from + i, light < 0 ? "pale" : "paleDim");
		}
	}
};

/** A rowing boat, with somebody in it. */
export const drawRowing = (put: TPut, { tall }: ISpriteLook) => {
	const h = Math.max(Math.round(tall), 3);
	const hull = Math.max(Math.round(h * 0.34), 1);
	const half = Math.max(Math.round(h * 0.95), 2);

	for (let y = 0; y < hull; y++) {
		const cut = hull - 1 - y;

		for (let x = -half + cut; x <= half - cut; x++) {
			put(x, y, y === hull - 1 && hull > 1 ? "lit" : "dark");
		}
	}

	const thick = Math.max(Math.round(h * 0.12), 0);

	for (let y = hull; y < h; y++) {
		const isHead = y >= h - Math.max(Math.round(h * 0.25), 1);
		const w = isHead ? Math.max(thick - 1, 0) : thick;

		for (let x = -w; x <= w; x++) {
			put(x, y, "dark");
		}
	}

	drawLine([0, hull + 1], [half * 0.9, 0], (x, y) => put(x, y, "dark"));
};

/** A cloud heaped up on a level base: its tops in the light, its underside in shade. */
export const drawPuffy = (
	put: TPut,
	{ wide, seed, light }: { wide: number; seed: number; light: number },
) => {
	const half = Math.max(wide / 2, 2);
	// Some lie low, and some tower.
	const tall = half * (0.34 + chanceOf(seed, 1) ** 1.5 * 0.56);
	const heaps = clamp(Math.round(3 + half / 9), 3, 9);
	const peak = (chanceOf(seed, 2) - 0.5) * 0.7;
	const balls = Array.from({ length: heaps }, (_, i) => {
		const u = ((i + 0.5) / heaps) * 2 - 1;
		const swell = Math.max(1 - ((u - peak) / (1.25 + Math.abs(peak) * 0.4)) ** 2, 0.12);
		const r = Math.max(tall * swell * (0.52 + chanceOf(seed, i, 3) * 0.3), 1);

		return { x: u * (half - r * 0.75), y: tall * swell * (0.42 + chanceOf(seed, i, 4) * 0.2), r };
	});
	const base = Math.max(Math.round(tall * 0.16), 0);
	// Heaps from the outside in, so the largest is in front.
	balls.sort((a, b) => a.r - b.r);
	const rowEnds: [number, number][] = [];
	drawBalls(
		(x, y, ink) => {
			if (y < 0) {
				return;
			}

			put(x, y, y <= base ? "dark" : ink);
			const ends = rowEnds[y] ?? [x, x];
			rowEnds[y] = [Math.min(ends[0], x), Math.max(ends[1], x)];
		},
		balls,
		light,
		["lit", "base", "dark"],
	);
	// Its level base runs on a little to either side.
	const [from, to] = rowEnds[0] ?? [0, 0];
	const on = Math.round(half * 0.14);

	for (let x = from - on; x <= to + on * (1 + Math.round(chanceOf(seed, 6))); x++) {
		put(x, 0, "dark");
	}
};

/**
 * A cloud drawn out flat by the wind: a long lens, thick to one side and thin to the other, with a
 * streak or two come loose from it. Its rows end in long steps, never all at one place.
 */
export const drawFlat = (
	put: TPut,
	{ wide, seed }: { wide: number; seed: number; light: number },
) => {
	const half = Math.max(wide / 2, 2);
	const rows = clamp(Math.round(half * (0.16 + chanceOf(seed, 1) * 0.12)), 2, 16);
	const lean = (chanceOf(seed, 2) < 0.5 ? -1 : 1) * (0.25 + chanceOf(seed, 3) * 0.3);
	const streak = (y: number, from: number, to: number, ink: TInk) => {
		for (let x = Math.round(from); x <= Math.round(to); x++) {
			put(x, y, ink);
		}
	};
	let ends: [number, number] = [0, 0];

	for (let y = 0; y < rows; y++) {
		const t = y / Math.max(rows - 1, 1);
		// Widest a little over its base, and drawn in towards its thick end at the top.
		const long = half * (1 - Math.abs(t - 0.22) ** 1.3 * 1.05);
		const middle = lean * half * t * 0.9;
		const loose = half * 0.16;
		ends = [
			middle - long + (chanceOf(seed, y, 4) - 0.3) * loose,
			middle + long + (chanceOf(seed, y, 5) - 0.7) * loose,
		];
		const isTop = y >= rows - Math.max(Math.round(rows * 0.3), 1);
		streak(y, ...ends, isTop ? "lit" : y < rows * 0.25 ? "dark" : "base");

		// Its lit side runs down over the thick end.
		if (!isTop && y >= rows * 0.25) {
			const [from, to] = [middle - long * 0.45, middle + long * 0.45];
			streak(y, from + lean * half * 0.5, to + lean * half * 0.5, "lit");
		}
	}

	// What the wind took off it, a row clear of the rest.
	const away = -Math.sign(lean);
	const off = away * half * (0.7 + chanceOf(seed, 6) * 0.3);
	const long = half * (0.16 + chanceOf(seed, 7) * 0.2);
	streak(Math.max(Math.round(rows * 0.6), 1) + 1, off - long, off + long, "lit");

	if (rows > 3) {
		const under = -away * half * (0.2 + chanceOf(seed, 8) * 0.4);
		streak(-2, under - long * 1.2, under + long * 1.2, "dark");
	}
};

/** A bird far off: two wings and what joins them. */
export const drawBird = (put: TPut, { wide, beat }: { wide: number; beat: number }) => {
	const half = Math.max(Math.round(wide / 2), 1);
	const rise = [1, 0.4, -0.5, 0.4][((beat % 4) + 4) % 4];

	for (let i = 0; i <= half; i++) {
		const t = i / half;
		const y = Math.round(half * 0.62 * rise * Math.sin(t * Math.PI * 0.72));
		put(-i, y, "dark");
		put(i, y, "dark");
	}
};
