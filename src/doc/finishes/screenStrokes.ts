import { mixColors, parseColor, toHex } from "#/lib/color";
import { clamp, lerp } from "#/lib/math";

import { type IScreenView, newRowReader, type TScreenLight } from "./screenLight";

/**
 * The strokes an old screen is drawn with: no pixels, but short upright strokes of light in level
 * rows. A brighter one is longer and wider, not only lighter; a dim one is a sliver; a full one all
 * but touches the next. Each color of a cell sits a little lower than the last, so the last one
 * shows under everything.
 *
 * What's on the screen is light (`doc/finishes/screenLight.ts`); this is what becomes of it. The strokes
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

/** What becomes of a brightness: lifted or lowered, and its dark and light parted. */
export const toneBy = ({ brightness, contrast }: { brightness: number; contrast: number }) => {
	const lifted = 2 ** (-brightness * 1.4);
	const hard = (contrast - 0.5) * 2;

	return (light: number) => {
		const t = lifted === 1 ? light : light ** lifted;
		const curve = t * t * (3 - 2 * t);

		return clamp(t + (curve - t) * (hard > 0 ? hard * 1.6 : hard), 0, 1);
	};
};

/** Light is added on a dark ground, and on a light one strokes take some of it away. */
export const isDarkGround = (color: string) => {
	const { r, g, b } = parseColor(color);

	return r * 0.3 + g * 0.59 + b * 0.11 < 140;
};

/** How many layers a stroke has at the most, and how wide it is before it has each, in px. */
const LAYER_WIDTHS = [0, 4, 9];
/** How many steps of light halos come in, and how bright a stroke is from which it has one. */
const HALO_STEPS = 3;
const HALO_FROM = 0.3;
const thousandths = (value: number) => Math.round(value * 1000) / 1000;

/**
 * How much of a stroke's color its halo has where a cell's strokes stand side by side, by how high
 * a row is: a great deal in fine rows, which have to add up to white from afar, and little in
 * coarse ones, whose colors are there to be seen pure.
 */
export const haloShareAt = (row: number) => lerp(2, 0.45, clamp((row - 20) / 90, 0, 1));

/** One lot of strokes that are as wide, as long and as bright as each other, in px. */
export interface IScreenMarks {
	name: string;
	color: string;
	/** Its color is mixed with what's under it, as light is, and doesn't cover it. */
	isMixed: boolean;
	width: number;
	length: number;
	/** Where each one's middle is, one place after the other. */
	spots: number[];
}

/** How many layers a screen's strokes have, `row` px to a row: more, the wider the widest is. */
export const layerCountOf = (strokes: ICellStroke[], cell: number, row: number, unit = 1) => {
	const widest = Math.max(...strokes.map(({ width }) => width)) * cell * row;

	return LAYER_WIDTHS.filter((from) => widest >= from * unit).length;
};

interface IMarksLook {
	strokes: ICellStroke[];
	look: IStrokeLook;
	/** How high a row is, in px. */
	row: number;
	ground: string;
	heat: number;
	fade: number;
	/** How much of its color a stroke's halo has; null where there are to be none, however set. */
	halo: number | null;
	/** Whether strokes add to what's under them, and don't cover it. */
	isMixed: boolean;
	/** How long a px is, where a picture is made larger than it's thought of. */
	unit?: number;
}

/**
 * What strokes are drawn as, the lowest first: each step's in its layers, then the halos of the
 * bright ones. `placed` is where each step's are, in px. There are as many lots whatever is lit.
 */
export const strokeMarks = (
	made: IStrokeStep[],
	placed: number[][],
	{ strokes, look, row, ground, heat, fade, halo, isMixed, unit = 1 }: IMarksLook,
): IScreenMarks[] => {
	const lots: IScreenMarks[] = [];
	const isAdded = isDarkGround(ground);
	const layers = layerCountOf(strokes, look.cell, row, unit);

	for (let layer = 0; layer < LAYER_WIDTHS.length; layer++) {
		made.forEach(({ stroke, step }, i) => {
			const { width, length } = sizeOfStep(look, strokes[stroke], step);
			const drawn = layersOfStep(strokes[stroke], {
				ground,
				laid: isMixed ? (isAdded ? "added" : "taken") : "over",
				isLight: !isAdded,
				light: lightOfStep(step, look.steps),
				count: layers,
				heat,
				fade,
			})[layer];
			lots.push({
				name: layer === 0 ? "Strokes" : "Light",
				isMixed,
				color: drawn?.color ?? strokes[stroke].color,
				width: thousandths(width * row * (drawn?.width ?? 1)),
				length: thousandths(length * row * (drawn?.length ?? 1)),
				spots: drawn ? placed[i] : [],
			});
		});
	}

	if (halo !== null) {
		strokes.forEach(({ color }, stroke) => {
			for (let level = 0; level < HALO_STEPS; level++) {
				const lit = lerp(HALO_FROM, 1, (level + 1) / HALO_STEPS);
				const isIn = (step: number) => {
					const light = lightOfStep(step, look.steps);

					return light <= lit + 1e-9 && light > lit - (1 - HALO_FROM) / HALO_STEPS;
				};
				lots.push({
					name: "Halo",
					isMixed: true,
					color: isAdded
						? mixColors("#000000", color, clamp(halo * lit, 0, 1))
						: mixColors("#ffffff", color, clamp(halo * 0.6 * lit, 0, 1)),
					width: thousandths(look.cell * row * 1.15),
					length: thousandths(look.longest * row * 1.1),
					spots:
						halo > 0
							? made.flatMap((one, i) => (one.stroke === stroke && isIn(one.step) ? placed[i] : []))
							: [],
				});
			}
		});
	}

	return lots;
};
