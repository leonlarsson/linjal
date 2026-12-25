import { mixColors, parseColor, toHex } from "#/lib/color";
import { clamp, lerp } from "#/lib/math";

import { type IScreenView, newRowReader, type TScreenLight } from "./screenLight";

/**
 * The strokes an old screen is drawn with: no pixels, but short upright strokes of light in level
 * rows. A brighter one is longer and wider, not only lighter; a dim one is a sliver; a full one all
 * but touches the next. Each color of a cell sits a little lower than the last, so the last one
 * shows under everything.
 *
 * What's on the screen is light (`doc/screenLight.ts`); this is what becomes of it. The strokes
 * come out sorted by how bright they are into a few steps, since a thousand of one size and color
 * are drawn as one.
 */

/** One of the strokes each cell has. */
export interface ICellStroke {
	/** Which channel of the light it shows. */
	channel: number;
	color: string;
	/** Where in the cell it stands, and how wide it is at its brightest, as shares of the cell. */
	x: number;
	width: number;
	/** How much lower than its row it hangs, in rows. */
	drop: number;
	/** How much of the light it shows. */
	strength: number;
	/** It takes no part in the glow of a screen with nothing on it. */
	isDarkUnlit?: boolean;
}

export interface IStrokeLook {
	/** How wide a cell is, in rows. */
	cell: number;
	/** How much lower every other cell sits, in rows. */
	stagger: number;
	/** How long the brightest stroke is and the dimmest, in rows. */
	longest: number;
	shortest: number;
	/** How wide the dimmest is, as a share of the brightest. */
	thinnest: number;
	/** How soft the light is along a row, in cells. */
	softness: number;
	/** How many steps of brightness strokes are sorted into. */
	steps: number;
	/** How much light every stroke gives with nothing on the screen. */
	glow: number;
	/** What becomes of a brightness, from 0 to 1. */
	toneOf: (light: number) => number;
}

/** What's done to a row as a whole. */
export interface IRowWay {
	/** How much brighter each stroke of a cell is there, 1 as it was, and what they all gain. */
	gains: number[];
	lift: number;
	/** How far to the right it's slid, in rows. */
	slide: number;
}

/** The strokes of one kind and one step: where the middle of each is, one place after the other. */
export interface IStrokeStep {
	stroke: number;
	step: number;
	spots: number[];
}

/** Below this a stroke isn't there at all. */
const LEAST_LIGHT = 0.02;

/** How bright a step is, from 0 to 1: the middle of what's sorted into it. */
export const lightOfStep = (step: number, steps: number) => (step + 0.5) / (steps - 0.5);

/** How wide and long a step's strokes are, in rows. */
export const sizeOfStep = (look: IStrokeLook, stroke: ICellStroke, step: number) => {
	const light = lightOfStep(step, look.steps);
	return {
		width: look.cell * stroke.width * lerp(look.thinnest, 1, light),
		length: lerp(look.shortest, look.longest, light),
	};
};

/**
 * The strokes a screen's light is drawn with. `rowWay` says what's done to a row (a band of light
 * rolling by, a fault); `cellWay`, what becomes of a cell's light (static, a dark edge).
 */
export const strokesOf = (
	view: IScreenView,
	light: TScreenLight,
	strokes: ICellStroke[],
	look: IStrokeLook,
	{
		rowWay,
		cellWay,
		goesRound = false,
	}: {
		rowWay?: (row: number) => IRowWay;
		cellWay?: (light: number, cell: number, row: number, stroke: number) => number;
		goesRound?: boolean;
	} = {},
): IStrokeStep[] => {
	const { cell, stagger, steps, glow, toneOf } = look;
	const made: IStrokeStep[] = strokes.flatMap((_, stroke) =>
		Array.from({ length: steps }, (_, step) => ({ stroke, step, spots: [] })),
	);
	const reader = newRowReader(view, look.softness * cell);
	const next = newRowReader(view, look.softness * cell);
	const cells = Math.round(view.width / cell);
	const isStaggered = stagger > 0.001;
	for (let row = 0; row < view.rows; row++) {
		const way = rowWay?.(row);
		const slide = way?.slide ?? 0;
		for (let index = 0; index < strokes.length; index++) {
			const stroke = strokes[index];
			const values = light[stroke.channel];
			const least = stroke.isDarkUnlit ? 0 : glow + (way?.lift ?? 0);
			const gain = (way?.gains[index] ?? 1) * stroke.strength;
			reader.read(values, row);
			if (isStaggered) {
				next.read(values, Math.min(row + 1, view.rows - 1));
			}
			for (let i = 0; i < cells; i++) {
				const x = (i + stroke.x) * cell;
				const isLower = isStaggered && i % 2 === 1;
				const from = x - slide;
				let bright = reader.at(from, goesRound);
				if (isLower) {
					bright = lerp(bright, next.at(from, goesRound), stagger);
				}
				bright = clamp(least + (1 - least) * bright, 0, 1);
				if (cellWay) {
					bright = cellWay(bright, i, row, index);
				}
				bright = toneOf(clamp(bright * gain, 0, 1));
				if (bright < LEAST_LIGHT) {
					continue;
				}
				const step = clamp(Math.floor(bright * steps + 1e-6), 0, steps - 1);
				made[index * steps + step].spots.push(x, row + 0.5 + stroke.drop + (isLower ? stagger : 0));
			}
		}
	}
	return made;
};

/** One of the layers a stroke is drawn in, the widest first, so its ends and sides fade. */
export interface IStrokeLayer {
	/** How wide and long it is, as shares of the stroke's. */
	width: number;
	length: number;
	color: string;
}

/** What has to be laid over a color, by adding light or by taking some away, to make another. */
const laidOver = (under: string, wanted: string, isAdded: boolean) => {
	const [a, b] = [parseColor(under), parseColor(wanted)];
	const between = (from: number, to: number) => {
		const [low, high] = isAdded ? [255 - from, 255 - to] : [from, to];
		const share = low < 1 ? 1 : clamp(high / low, 0, 1);
		return isAdded ? (1 - share) * 255 : share * 255;
	};
	return toHex({ r: between(a.r, b.r), g: between(a.g, b.g), b: between(a.b, b.b), a: 1 });
};

/**
 * The layers of a step's strokes: `count` of them, each a little smaller and lighter than the
 * one under it, in the colors that make those shades laid over each other. `heat` is how pale the
 * middle of the brightest gets, `fade` how dark the ends.
 */
export const layersOfStep = (
	{ color }: ICellStroke,
	{
		ground,
		laid,
		isLight,
		light,
		count,
		heat,
		fade,
	}: {
		ground: string;
		/** How layers are laid: over each other, or adding light to what's under or taking it away. */
		laid: "over" | "added" | "taken";
		/** Whether the ground is a light one, on which the brightest are the darkest. */
		isLight: boolean;
		light: number;
		count: number;
		heat: number;
		fade: number;
	},
): IStrokeLayer[] => {
	const full = mixColors(ground, color, clamp(0.06 + 1.15 * light, 0, 1));
	const { r, g, b } = parseColor(color);
	// A dark color has little light to turn pale by.
	const lit = isLight ? 1 : Math.max(r, g, b) / 255;
	const pale = mixColors(full, isLight ? "#000000" : "#ffffff", heat * 0.6 * lit * light * light);
	let under = ground;
	return Array.from({ length: count }, (_, i) => {
		// 0 is the outermost, 1 the innermost; a stroke too small for layers is one between them.
		const inward = count === 1 ? 0.8 : i / (count - 1);
		const outer = mixColors(ground, full, 1 - fade * 0.8 * (1 - inward) ** 2);
		const wanted = mixColors(outer, pale, inward ** 1.5);
		const own = laid === "over" ? wanted : laidOver(under, wanted, laid === "added");
		under = wanted;
		return {
			width: count === 1 ? 1 : 1 - 0.42 * inward * fade,
			length: count === 1 ? 1 : 1 - 0.42 * inward * fade,
			color: own,
		};
	});
};
