import { clamp, type IBounds, invert, lerp, multiply, type TMatrix } from "#/lib/math";

import type { IDrawGroup, IDrawItem } from "./displayList";
import { boxPath, filled, type IFinishSheet, laid, sheetCut } from "./finishParts";
import { lightOfPicture } from "./pictureLight";
import type { TFinish } from "./schema";
import { newScreenView, type TScreenLight } from "./screenLight";
import {
	haloShareAt,
	type ICellStroke,
	type IStrokeLook,
	sizeOfStep,
	strokeMarks,
	strokesOf,
	toneBy,
} from "./screenStrokes";

/**
 * The picture shown on an old tube screen: read as light, one row after the other, and drawn again
 * in the upright strokes Scanlines is drawn in (`doc/screenStrokes.ts`). Nothing of the picture
 * itself is left under them.
 */

type TScreen = Extract<TFinish, { kind: "screen" }>;

/** The most strokes there are, lit or not: finer than that, rows are taken larger. */
const MOST_STROKES = 60_000;
/** How many places the picture is read at for each row, down and as far across: fewer in fine rows. */
const placesIn = (rows: number) => clamp(Math.round(240 / rows), 2, 4);
/** How much a row shows what stands out in it, and not only how light it is all together. */
const FINE_SEEN = 0.7;
/** How many steps of brightness its strokes come in. */
const STEPS = 20;

/** The colors a color screen's strokes are, a cell after the other. */
const TUBE = ["#ff1a0e", "#20f252", "#2030ff"];

/** The strokes of a cell: those someone gave it, or its tube's own. */
const cellOf = ({ tube, tubeColor, strokes, fringeDrop }: TScreen): ICellStroke[] => {
	if (strokes.length > 0) {
		return strokes.map((stroke, channel) => ({ ...stroke, channel }));
	}
	return tube === "mono"
		? [{ channel: 0, color: tubeColor, x: 0.5, width: 0.8, drop: 0, strength: 1 }]
		: TUBE.map((color, i) => ({
				channel: i,
				color,
				x: (i + 0.5) / 3,
				width: 0.33,
				drop: i * fringeDrop,
				strength: 1,
			}));
};

/** How much further apart a color's red, green and blue are taken: strokes side by side pale it. */
const VIVID = 1.45;

const lightIn = (r: number, g: number, b: number) => 0.3 * r + 0.59 * g + 0.11 * b;
const vivid = (own: number, light: number) => clamp(light + (own - light) * VIVID, 0, 1);

/** How much of a color each channel shows: red, green and blue apart, or how light it is. */
const channelsOf = ({ tube, strokes }: TScreen): ((r: number, g: number, b: number) => number)[] =>
	strokes.length === 0 && tube === "color"
		? [
				(r, g, b) => vivid(r, lightIn(r, g, b)),
				(r, g, b) => vivid(g, lightIn(r, g, b)),
				(r, g, b) => vivid(b, lightIn(r, g, b)),
			]
		: Array.from({ length: Math.max(strokes.length, 1) }, () => lightIn);

const thousandths = (value: number) => Math.round(value * 1000) / 1000;

export const screened = (
	groups: IDrawGroup[],
	finish: TScreen,
	sheet: IFinishSheet,
): IDrawGroup[] => {
	const { box, unit } = sheet;
	const [wide, tall] = [Math.max(box.maxX - box.minX, 1), Math.max(box.maxY - box.minY, 1)];
	const strokes = cellOf(finish);
	const { cellWidth, stagger, swell } = finish;
	const size = finish.size * unit;
	const wanted = (wide / (size * cellWidth) + 2) * (tall / size + 4) * strokes.length;
	const larger = Math.max(Math.sqrt(wanted / MOST_STROKES), 1);
	const row = size * (Math.ceil(larger * 4 - 1e-6) / 4);
	const cell = row * cellWidth;
	// From the middle, a row and a cell past every edge.
	const rows = Math.ceil(tall / row / 2) * 2 + 2;
	const cells = Math.ceil(wide / cell / 2) * 2 + 2;
	const [x, y] = [(box.minX + box.maxX - cells * cell) / 2, (box.minY + box.maxY - rows * row) / 2];
	const width = cells * cellWidth;
	const places = placesIn(rows);
	const pixels = Math.max(Math.round(width * places), 1);
	const frame: IBounds = { minX: 0, minY: 0, maxX: width, maxY: rows };
	const view = newScreenView({ rows, width, pixels, pixel: width / pixels, isFine: true, frame });
	const across = pixels / (cells * cell);
	const down = places / row;
	const toPlaces: TMatrix = [across, 0, 0, down, -x * across, -y * down];
	const seen = lightOfPicture(groups, {
		width: pixels,
		height: rows * places,
		matrix: multiply(toPlaces, invert(sheet.matrix)),
		ground: sheet.ground ?? finish.screenColor,
	});
	const channels = channelsOf(finish);
	const light: TScreenLight = channels.map((shown) => {
		const values = new Float32Array(pixels * rows);
		for (let at = 0; at < values.length; at++) {
			const from = (Math.floor(at / pixels) * places * pixels + (at % pixels)) * 4;
			let sum = 0;
			let [least, most] = [1, 0];
			for (let place = 0; place < places; place++) {
				const i = from + place * pixels * 4;
				const lit = shown(seen[i], seen[i + 1], seen[i + 2]);
				sum += lit;
				least = Math.min(least, lit);
				most = Math.max(most, lit);
			}
			const mean = sum / places;
			// A hairline is a small part of a row and would be gone from its average.
			const stands = most - mean > mean - least ? most : least;
			values[at] = lerp(mean, stands, FINE_SEEN);
		}
		return values;
	});
	const look: IStrokeLook = {
		cell: cellWidth,
		stagger: stagger / 2,
		longest: 1.04,
		shortest: 1.04 * lerp(1, 0.3, swell),
		thinnest: lerp(1, 0.3, swell),
		softness: 1,
		steps: STEPS,
		glow: finish.screenGlow * 0.5,
		toneOf: toneBy(finish),
	};
	const made = strokesOf(view, light, strokes, look);
	const placed = made.map(({ spots, stroke, step }) => {
		const { width: broad, length } = sizeOfStep(look, strokes[stroke], step);
		const [reachX, reachY] = [broad * row, length * row];
		const kept: number[] = [];
		for (let i = 0; i < spots.length; i += 2) {
			const [px, py] = [x + spots[i] * row, y + spots[i + 1] * row];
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
	const marks = strokeMarks(made, placed, {
		strokes,
		look,
		row,
		ground: finish.screenColor,
		heat: 0.5,
		fade: 0.7,
		halo: finish.halo > 0 ? finish.halo * haloShareAt(row / unit) : null,
		// Every tone has one, so none is lifted above the next.
		haloSteps: 6,
		haloFrom: 0,
		isMixed: false,
		unit,
	}).filter(({ spots }) => spots.length > 0);
	const itemOf = (mark: (typeof marks)[number]): IDrawItem =>
		filled([["D", "pill", mark.width, Float64Array.from(mark.spots), mark.length]], mark.color);
	const cut = sheetCut(sheet);
	const cutOff = (group: IDrawGroup): IDrawGroup => ({
		...group,
		clips: [...(group.clips ?? []), ...cut],
	});
	return [
		laid(sheet, `${finish.id}-screen`, [filled(boxPath(box), finish.screenColor)]),
		cutOff(laid(sheet, `${finish.id}-strokes`, marks.filter((one) => !one.isMixed).map(itemOf))),
		// Light adds up: each of these goes over all the rest by itself.
		...marks
			.filter((one) => one.isMixed)
			.map((one, i) =>
				cutOff(laid(sheet, `${finish.id}-halo${i}`, [itemOf(one)], { blend: "screen" })),
			),
	];
};
