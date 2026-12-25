import { mixColors, parseColor } from "#/lib/color";
import { clamp, hashToUnit, type IBounds, lerp, mod, seededRandom } from "#/lib/math";

import { makeGroup, newShapeOf, rectShape } from "./makers";
import { bayerOf } from "./patternDither";
import {
	backdropOf,
	type IPatternMade,
	middleOf,
	NO_STROKE,
	numberedIds,
	type TPatternOptions,
	throwOfId,
} from "./patternParts";
import { layPicture, type TScanlinesPicture } from "./patternScanlinePictures";
import { ghostsShownWith, picturesIn, strokesIn } from "./patternScanlinesLook";
import { MOST_PILL_STRETCH, type TShape } from "./schema";
import { type IScreenView, newScreenView, noLight, type TScreenLight } from "./screenLight";
import {
	type ICellStroke,
	type IRowWay,
	type IStrokeLook,
	layersOfStep,
	lightOfStep,
	sizeOfStep,
	strokesOf,
} from "./screenStrokes";

/**
 * Scanlines: an old tube screen seen from close by. What's on it is laid down as light
 * (`doc/patternScanlinePictures.ts`), rolled over by bands and spoiled by faults here, and drawn
 * in the strokes of `doc/screenStrokes.ts`.
 */

type TScanlines = TPatternOptions["scanlines"];

/** The most strokes a screen has, lit or not: finer than that, its rows are taken larger. */
export const MOST_SCREEN_STROKES = 100_000;

/** How many layers a stroke has at the most, and how wide it is before it has each, in px. */
const LAYER_WIDTHS = [0, 4, 9];
/** How many times static and flicker change in a turn. */
export const FLICKER_STEPS = 24;
const thousandths = (value: number) => Math.round(value * 1000) / 1000;

/** The strokes of a cell, each with the channel of light it shows. */
const cellStrokesOf = (
	options: TPatternOptions,
	accents: string[],
): { strokes: ICellStroke[]; channels: number } => {
	const { colors, scanlines } = options;
	const all = strokesIn(options).map((stroke, i) => ({
		channel: i,
		color: stroke.color ?? colors[1 + (i % Math.max(colors.length - 1, 1))] ?? colors[0],
		x: stroke.x,
		width: stroke.width * scanlines.strokeWidth,
		drop: stroke.drop,
		strength: stroke.strength,
	}));
	if (scanlines.strokeLayout === "beside") {
		return { strokes: all, channels: all.length };
	}
	// The first on top, the rest hanging out under it: the last is the lowest, so it's drawn first.
	const hung = [null, ...accents].flatMap((accent, channel) =>
		all
			.map((stroke, i) => ({
				...stroke,
				channel,
				isDarkUnlit: channel > 0,
				color:
					accent === null
						? stroke.color
						: i === 0
							? accent
							: mixColors(accent, colors[0], Math.min(0.3 + i * 0.15, 0.8)),
			}))
			.reverse(),
	);
	return { strokes: hung, channels: accents.length + 1 };
};

const toLight = (color: string) => {
	const { r, g, b } = parseColor(color);
	// Near enough to light, and the same in every browser.
	return [r, g, b].map((one) => (one / 255) * (one / 255));
};

/** How much of each stroke's light makes a color: a dark one little of any. */
export const sharesOfColor = (color: string, strokes: string[]) => {
	const wanted = toLight(color);
	const parts = strokes.map(toLight);
	const shares = parts.map(() => 0);
	const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
	for (let round = 0; round < 40; round++) {
		for (let i = 0; i < parts.length; i++) {
			const rest = wanted.map(
				(one, k) =>
					one - parts.reduce((sum, part, j) => sum + (j === i ? 0 : part[k] * shares[j]), 0),
			);
			shares[i] = Math.max(dot(rest, parts[i]) / Math.max(dot(parts[i], parts[i]), 1e-6), 0);
		}
	}
	const most = Math.max(...shares);
	const parted = shares.map((share) => (most > 0 ? share / most : 1));
	// How bright the strokes are in those shares, all lit, and how much of that the color is.
	const full = [0, 1, 2].map((k) => parts.reduce((sum, part, i) => sum + part[k] * parted[i], 0));
	const level = Math.min(Math.max(...wanted) / Math.max(...full, 1e-6), 1);
	return parted.map((share) => Math.round(Math.sqrt(share * level) * 100) / 100);
};

/** Where a thing that goes down the screen is, off it at both ends of its way. */
const passing = (y: number, height: number, shift: number) =>
	mod(y + shift * (1 + height), 1 + height);

/** What the bands of light and the faults do to a row. */
const rowWayOf = (
	{ bands, faults, rollShift, faultShift, flickerStrength, flickerShift }: TScanlines,
	view: IScreenView,
	strokeCount: number,
	seed: number,
): ((row: number) => IRowWay) => {
	const { frame } = view;
	const tall = frame.maxY - frame.minY;
	const wide = frame.maxX - frame.minX;
	const frameOfFlicker = Math.floor(mod(flickerShift, 1) * FLICKER_STEPS + 1e-6);
	return (row) => {
		const at = (row + 0.5 - frame.minY) / tall;
		let [gain, lift, slide] = [1, 0, 0];
		const lost = new Set<number>();
		for (const { y, height, strength, pace } of bands) {
			const above = passing(y, height, rollShift * pace) - at;
			// A sharp lower edge with a long tail above it.
			const into = clamp(1 - above / height, 0, 1) * clamp((above / height) * 14 + 0.5, 0, 1);
			const much = into * into * strength;
			gain *= 1 + much * (much > 0 ? 0.9 : 1);
			lift += Math.max(much, 0) * 0.2;
		}
		for (const fault of faults) {
			const { height, tear, lostStroke } = fault;
			const middle = passing(fault.y + height / 2, height, faultShift * fault.pace) - height / 2;
			const off = Math.abs((at - middle) / (height / 2));
			if (off >= 1) {
				continue;
			}
			const own = hashToUnit(`${fault.id}:${row - Math.round(middle * tall)}:${seed}`) * 2 - 1;
			const lean = (1 - off * off) * (1 - off * off);
			slide += fault.slide * wide * lerp(lean, own * Math.sqrt(1 - off), tear);
			if (lostStroke > 0) {
				lost.add(lostStroke - 1);
			}
		}
		if (flickerStrength > 0) {
			gain *= 1 - flickerStrength * 0.7 * hashToUnit(`${row}:${frameOfFlicker}:${seed}`);
		}
		return {
			gains: Array.from({ length: strokeCount }, (_, i) => (lost.has(i) ? 0 : gain)),
			lift,
			slide,
		};
	};
};

/** Breaks shading into whole pixels that are lit or not, as many of them as it was bright. */
const ditherLight = (light: TScreenLight, { pixels, rows }: IScreenView, strength: number) => {
	const side = 4;
	const grid = bayerOf(side);
	for (const values of light) {
		for (let row = 0; row < rows; row++) {
			const line = grid[row % side];
			for (let i = 0; i < pixels; i++) {
				const at = row * pixels + i;
				const value = values[at];
				if (value > 0 && value < 1) {
					const isLit = value > (line[i % side] + 0.5) / side ** 2;
					values[at] = lerp(value, isLit ? 1 : 0, strength);
				}
			}
		}
	}
};

/** The screen a box holds: how large its rows and cells are, and where its first row is. */
const screenOf = (options: TPatternOptions, strokeCount: number, coarser = 1) => {
	const { box, size, scanlines } = options;
	const { cellWidth, stagger, pixelWidth } = scanlines;
	const [wide, tall] = [Math.max(box.maxX - box.minX, 1), Math.max(box.maxY - box.minY, 1)];
	const wanted = (wide / (size * cellWidth) + 2) * (tall / size + 6) * strokeCount;
	// In quarters, so cells a whole number of px wide are so still, and no broad stripes show.
	const larger = Math.max(Math.sqrt(wanted / MOST_SCREEN_STROKES), 1) * coarser;
	const row = size * (Math.ceil(larger * 4 - 1e-6) / 4);
	const cell = row * cellWidth;
	// Laid out from the middle, a row or two past the edges, where fringes and longer strokes of
	// rows outside still show.
	const rows = Math.ceil(tall / row / 2) * 2 + 2 + (stagger > 0 ? 2 : 0);
	const cells = Math.ceil(wide / cell / 2) * 2 + 2;
	const [x, y] = [(box.minX + box.maxX - cells * cell) / 2, (box.minY + box.maxY - rows * row) / 2];
	const width = cells * cellWidth;
	const isFine = pixelWidth < 0.5;
	const pixels = isFine ? cells * 2 : Math.max(Math.round(cells / pixelWidth), 1);
	const frame: IBounds = {
		minX: (box.minX - x) / row,
		maxX: (box.maxX - x) / row,
		minY: (box.minY - y) / row,
		maxY: (box.maxY - y) / row,
	};
	return {
		row,
		cell,
		x,
		y,
		view: newScreenView({ rows, width, pixels, pixel: width / pixels, isFine, frame }),
	};
};

export type TScreen = ReturnType<typeof screenOf>;

/** What a picture in a color the pattern hasn't got keeps of its light, for each it's past the last. */
const LESS_LIGHT = 0.65;

/** The color a picture is in on a screen whose strokes hang under one, where it isn't the main one. */
const accentOf = ({ color, inks }: TScanlinesPicture, colors: string[]) => {
	const ink = inks.at(-1) ?? 1;
	return color ?? (ink > 1 ? (colors[ink] ?? null) : null);
};

/** Those colors, each once. */
const accentsOf = (pictures: TScanlinesPicture[], { colors, scanlines }: TPatternOptions) =>
	scanlines.strokeLayout === "beside"
		? []
		: [...new Set(pictures.flatMap((picture) => accentOf(picture, colors) ?? []))].slice(0, 6);

/** How much of each channel of the light a picture is in. */
const channelsLitBy = (
	picture: TScanlinesPicture,
	{ colors, scanlines }: TPatternOptions,
	{ strokes, channels }: { strokes: ICellStroke[]; channels: number },
	accents: string[],
) => {
	const { color, inks } = picture;
	const isBeside = scanlines.strokeLayout === "beside";
	const all = Array.from({ length: channels }, () => 1);
	const most = isBeside ? channels : colors.length - 1;
	/** Of one that isn't there every stroke gives a little less, so it's still told apart. */
	const leftOf = (ink: number) => (ink > most ? LESS_LIGHT ** (ink - most) : 1);
	if (!isBeside) {
		const accent = accentOf(picture, colors);
		const own = accent ? accents.indexOf(accent) + 1 : 0;
		const left = color ? 1 : leftOf(inks.at(-1) ?? 1);
		return all.map((_, i) => (i === own ? left : 0));
	}
	if (color) {
		return sharesOfColor(
			color,
			strokes.map((stroke) => stroke.color),
		);
	}
	return inks.length === 0
		? all
		: all.map((_, i) =>
				Math.max(...inks.map((ink) => (ink > most || ink === i + 1 ? leftOf(ink) : 0))),
			);
};

/** The light on the screen: every picture, and what's left of where they were. */
const lightOf = (
	options: TPatternOptions,
	pictures: TScanlinesPicture[],
	view: IScreenView,
	{ strokes, channels }: { strokes: ICellStroke[]; channels: number },
	accents: string[],
) => {
	const { scanlines, seed, flowShift } = options;
	const shares = pictures.map((picture) =>
		channelsLitBy(picture, options, { strokes, channels }, accents),
	);
	const lay = (turn: number, offset: [number, number]) => {
		const light = noLight(view, channels);
		pictures.forEach((picture, i) => {
			layPicture(light, view, picture, {
				turn,
				seed: seed * 31 + throwOfId(picture.id) * 7 + 5,
				shares: shares[i],
				offset,
			});
		});
		return light;
	};
	const light = lay(flowShift, [0, 0]);
	const most = ghostsShownWith(pictures.length);
	for (const ghost of scanlines.ghosts.slice(0, most)) {
		const earlier = lay(flowShift - ghost.lag, [ghost.x, ghost.y]);
		light.forEach((values, channel) => {
			const left = earlier[channel];
			for (let i = 0; i < values.length; i++) {
				values[i] = Math.max(values[i], left[i] * ghost.strength);
			}
		});
	}
	if (!view.isFine && scanlines.ditherStrength > 0) {
		ditherLight(light, view, scanlines.ditherStrength);
	}
	return light;
};

/** What becomes of a brightness: lifted or lowered, and its dark and light parted. */
const toneOf = ({ brightness, contrast }: TScanlines) => {
	const lifted = 2 ** (-brightness * 1.4);
	const hard = (contrast - 0.5) * 2;
	return (light: number) => {
		const t = lifted === 1 ? light : light ** lifted;
		const curve = t * t * (3 - 2 * t);
		return clamp(t + (curve - t) * (hard > 0 ? hard * 1.6 : hard), 0, 1);
	};
};

/** What a cell's place does to its light: static over it, and the dark towards the edges. */
const cellWayOf = (
	{ noiseStrength, flickerShift, edgeFade }: TScanlines,
	{ rows, frame, width }: IScreenView,
	cells: number,
	seed: number,
) => {
	if (noiseStrength === 0 && edgeFade === 0) {
		return undefined;
	}
	const frameOfNoise = Math.floor(mod(flickerShift, 1) * FLICKER_STEPS + 1e-6);
	const random = seededRandom(seed * 977 + frameOfNoise * 131 + 7);
	const noise =
		noiseStrength > 0 ? Float32Array.from({ length: rows * cells }, () => random()) : null;
	const across = Array.from({ length: cells }, (_, i) => {
		const u = ((((i + 0.5) / cells) * width - frame.minX) / (frame.maxX - frame.minX)) * 2 - 1;
		return Math.min(u * u, 1);
	});
	const down = Array.from({ length: rows }, (_, i) => {
		const v = ((i + 0.5 - frame.minY) / (frame.maxY - frame.minY)) * 2 - 1;
		return Math.min(v * v, 1);
	});
	return (light: number, cell: number, row: number) => {
		let lit = light;
		if (noise) {
			const own = noise[row * cells + cell];
			lit += (own * own - lit * 0.6) * noiseStrength;
		}
		const out = 1 - (1 - across[cell] ** 2) * (1 - down[row] ** 2);
		return lit * (1 - edgeFade * out);
	};
};

/** Light is added on a dark ground, and on a light one strokes take some of it away. */
export const isDarkGround = (color: string) => {
	const { r, g, b } = parseColor(color);
	return r * 0.3 + g * 0.59 + b * 0.11 < 140;
};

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

/** How many steps of light halos come in, and how bright a stroke is from which it has one. */
const HALO_STEPS = 3;
const HALO_FROM = 0.3;

/**
 * How much of a stroke's color its halo has. Strokes side by side are a third of the light each,
 * so from afar it's the halo that makes them add up: the smaller they are, the more of it. Large
 * ones stay pure.
 */
const haloOf = ({ halo, strokeLayout }: TScanlines, row: number) =>
	halo *
	(strokeLayout === "beside"
		? lerp(2, 0.45, clamp((row - 20) / 90, 0, 1))
		: 0.7 * clamp((row - 22) / 14, 0, 1));

/**
 * Whether strokes of a cell are so wide that they lie over each other, where their light has to
 * add up. The rest are drawn plainly, which takes a browser half as long.
 */
const areCrowded = (strokes: ICellStroke[], layout: TPatternOptions["scanlines"]["strokeLayout"]) =>
	layout === "beside" &&
	strokes.some((one, i) =>
		strokes.some((other, j) => {
			const apart = Math.abs(one.x - other.x);
			return j > i && Math.min(apart, 1 - apart) < ((one.width + other.width) / 2) * 0.9;
		}),
	);

/**
 * Everything on a screen as strokes, the lowest first. There are as many lots whatever is on it,
 * empty where nothing is that bright, so what's one shape stays that shape while it all moves.
 */
export const screenMarks = (options: TPatternOptions, coarser = 1): IScreenMarks[] => {
	const { box, colors, scanlines, seed } = options;
	const pictures = picturesIn(options);
	const accents = accentsOf(pictures, options);
	const { strokes, channels } = cellStrokesOf(options, accents);
	const { row, x, y, view } = screenOf(options, strokesIn(options).length, coarser);
	const cells = Math.round(view.width / scanlines.cellWidth);
	const light = lightOf(options, pictures, view, { strokes, channels }, accents);
	const { swell, strokeLength, tipFade, heat, bulge } = scanlines;
	// One that hangs out under another shows best where the other stops short of the next row.
	const longest = scanlines.strokeLayout === "over" ? 0.86 : 1.04;
	const look: IStrokeLook = {
		cell: scanlines.cellWidth,
		stagger: scanlines.stagger / 2,
		longest: longest * strokeLength,
		shortest: longest * strokeLength * lerp(1, 0.3, swell),
		thinnest: lerp(1, 0.3, swell),
		softness: scanlines.softness,
		steps: scanlines.lightSteps,
		glow: scanlines.screenGlow * 0.5,
		toneOf: toneOf(scanlines),
	};
	const made = strokesOf(view, light, strokes, look, {
		rowWay: rowWayOf(scanlines, view, strokes.length, seed),
		cellWay: cellWayOf(scanlines, view, cells, seed),
	});
	// Pictures in colors of their own, one over another, are more strokes than were counted on.
	const count = made.reduce((sum, { spots }) => sum + spots.length / 2, 0);
	if (count > MOST_SCREEN_STROKES * 1.05) {
		return screenMarks(options, coarser * Math.max(Math.sqrt(count / MOST_SCREEN_STROKES), 1.1));
	}
	const [midX, midY] = middleOf(box);
	const [halfX, halfY] = [(box.maxX - box.minX) / 2, (box.maxY - box.minY) / 2];
	const placed = made.map(({ spots, stroke, step }) => {
		const { width, length } = sizeOfStep(look, strokes[stroke], step);
		const [reachX, reachY] = [width * row, length * row];
		const kept: number[] = [];
		for (let i = 0; i < spots.length; i += 2) {
			let [px, py] = [x + spots[i] * row, y + spots[i + 1] * row];
			if (bulge > 0) {
				const [u, v] = [(px - midX) / halfX, (py - midY) / halfY];
				px = midX + (px - midX) * (1 - bulge * 0.1 * v * v);
				py = midY + (py - midY) * (1 - bulge * 0.1 * u * u);
			}
			if (
				px > box.minX - reachX &&
				px < box.maxX + reachX &&
				py > box.minY - reachY &&
				py < box.maxY + reachY
			) {
				kept.push(thousandths(px), thousandths(py));
			}
		}
		return kept;
	});
	const lots: IScreenMarks[] = [];
	const ground = colors[0];
	const isAdded = isDarkGround(ground);
	const widest = Math.max(...strokes.map(({ width }) => width)) * look.cell * row;
	const layers = LAYER_WIDTHS.filter((from) => widest >= from).length;
	const isMixed = areCrowded(strokes, scanlines.strokeLayout);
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
				fade: tipFade,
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
	if (scanlines.halo > 0) {
		const halo = haloOf(scanlines, row);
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

export const scanlines = (options: TPatternOptions): IPatternMade => {
	const { box, colors } = options;
	const group = makeGroup("Scanlines");
	// Strokes along the edge are cut by it, as a screen's are by its frame.
	const inside = makeGroup("Light", { parentId: group.id, isClipped: true });
	const origin = middleOf(box);
	const isDark = isDarkGround(colors[0]);
	/** The very same places are the very same points, whichever layers of a stroke they're for. */
	const pointsOf = new Map<number[], TShape["points"]>();
	const shapes = screenMarks(options).map(({ name, color, isMixed, width, length, spots }) => {
		let points = pointsOf.get(spots);
		if (!points) {
			const idOf = numberedIds("p");
			points = Array.from({ length: spots.length / 2 }, (_, i) => ({
				id: idOf(),
				x: spots[i * 2],
				y: spots[i * 2 + 1],
				isDot: false,
				cornerRadius: null,
			}));
			pointsOf.set(spots, points);
		}
		return newShapeOf({
			name,
			groupId: inside.id,
			points,
			// Nothing is that bright just now.
			isHidden: points.length === 0,
			origin,
			stroke: NO_STROKE,
			fill: null,
			blend: isMixed ? (isDark ? "screen" : "multiply") : "normal",
			dots: {
				enabled: true,
				placement: "everyPoint",
				shape: "pill",
				size: clamp(width, 0.5, 200),
				stretch: clamp(length / Math.max(width, 0.5), 0.1, MOST_PILL_STRETCH),
				color,
			},
		} as unknown as Partial<TShape>);
	});
	const edge = rectShape(box.minX, box.minY, box.maxX - box.minX, box.maxY - box.minY, {
		name: "Edge",
		groupId: inside.id,
		fill: null,
		stroke: NO_STROKE,
	} as unknown as Partial<TShape>);
	return {
		shapes: [backdropOf(options, group.id), edge, ...shapes],
		groups: [group, inside],
	};
};
