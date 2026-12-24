import { lightnessOf, parseColor, toHex } from "#/lib/color";
import {
	around,
	degToRad,
	multiply,
	rotation,
	scaling,
	seededRandom,
	TAU,
	type TMatrix,
	type TVec,
	translation,
} from "#/lib/math";

import type { IDrawGroup, IDrawItem, IDrawLayer } from "./displayList";
import { boxPath, filled, grownBox, type IFinishSheet, laid, sheetCut } from "./finishParts";
import type { TResolvedPaint } from "./paint";
import type { TFinish, TGradientStop } from "./schema";

/**
 * A misprint: the picture taken apart into the plates it would be printed from, each laid down a
 * little out of place. On light paper every plate darkens what's under it, as ink does; on dark
 * paper every plate lights it, as pale ink on a dark stock does. With the plates in their places
 * they make the very picture again, so what shows is only how far out they are: ink over ink
 * where two meet, a sliver of paper where they part.
 */

type TMisprint = Extract<TFinish, { kind: "misprint" }>;

/** How much of the light each of red, green and blue a place lets through: 1 all, 0 none. */
type TTones = [number, number, number];

const CLEAR: TTones = [1, 1, 1];
/** What a clear place is told by: less than this short of it can't be seen. */
const NEAR_CLEAR = 0.985;
const isClear = (tones: TTones) => tones.every((tone) => tone >= NEAR_CLEAR);

const channelsOf = (color: string): TTones => {
	const { r, g, b } = parseColor(color);
	return [r / 255, g / 255, b / 255];
};

/** How dark or light a ground has to be to be the paper itself. */
const DARK_PAPER = 0.42;
const LIGHT_PAPER = 0.8;
/** The paper under a picture whose ground is printed on it too. */
const PLAIN_PAPER = "#fbf8f1";

/** The color that lies under everything, where one does: a first shape right across the picture. */
const groundOf = (groups: IDrawGroup[], sheet: IFinishSheet): string | null => {
	const first = groups.at(0);
	const item = first?.items.at(0);
	if (item?.fill?.paint.kind !== "solid" || (first?.opacity ?? 0) < 1) {
		return null;
	}
	const { box, matrix } = sheet;
	const spots = item.path.flatMap((segment): TVec[] =>
		segment[0] === "M" || segment[0] === "L" ? [[segment[1], segment[2]]] : [],
	);
	const [a, b, c, d, e, f] = item.matrix;
	const [x, y] = [0, 1].map((axis) =>
		spots.map(([px, py]) => (axis === 0 ? a * px + c * py + e : b * px + d * py + f)),
	);
	const reach = (values: number[]) => [Math.min(...values), Math.max(...values)];
	if (spots.length === 0 || spots.length > 12) {
		return null;
	}
	const [left, right] = reach(x);
	const [top, bottom] = reach(y);
	const width = (box.maxX - box.minX) * matrix[0];
	const height = (box.maxY - box.minY) * matrix[3];
	return right - left >= width * 0.98 && bottom - top >= height * 0.98
		? item.fill.paint.color
		: null;
};

/** How a color is made from the plates: what each lets through, and back to a color to draw. */
interface IPress {
	paper: string;
	isDark: boolean;
	count: number;
	platesOf: (tones: TTones) => TTones[];
}

const lerpTones = (from: TTones, to: TTones, share: number): TTones => [
	from[0] + (to[0] - from[0]) * share,
	from[1] + (to[1] - from[1]) * share,
	from[2] + (to[2] - from[2]) * share,
];

/** The nearest place to `tones` on the way from one tone to another: how far along, and how far off. */
const nearestBetween = (tones: TTones, from: TTones, to: TTones) => {
	let [along, whole] = [0, 0];
	for (let i = 0; i < 3; i++) {
		along += (tones[i] - from[i]) * (to[i] - from[i]);
		whole += (to[i] - from[i]) ** 2;
	}
	const share = whole > 0 ? Math.min(Math.max(along / whole, 0), 1) : 0;
	const at = lerpTones(from, to, share);
	return { share, off: Math.hypot(tones[0] - at[0], tones[1] - at[1], tones[2] - at[2]) };
};

/**
 * What each ink's plate prints of a color: all of it on one plate where the color is that ink, or
 * a tint of it; shared between two where it lies between them, so that the two together are it.
 */
const ownPlates =
	(inks: TTones[]) =>
	(tones: TTones): TTones[] => {
		const plates = inks.map(() => CLEAR);
		if (isClear(tones) || inks.length === 0) {
			return plates;
		}
		let best = { off: Number.POSITIVE_INFINITY, one: 0, other: 0, share: 0 };
		inks.forEach((ink, one) => {
			const { off } = nearestBetween(tones, CLEAR, ink);
			if (off < best.off - 1e-6) {
				best = { off, one, other: one, share: 0 };
			}
		});
		inks.forEach((ink, one) => {
			for (let other = one + 1; other < inks.length; other++) {
				const { off, share } = nearestBetween(tones, ink, inks[other]);
				if (off < best.off - 0.02) {
					best = { off, one, other, share };
				}
			}
		});
		const { one, other, share } = best;
		if (share < 0.02 || share > 0.98) {
			plates[share > 0.5 ? other : one] = tones;
			return plates;
		}
		const second = lerpTones(CLEAR, inks[other], share);
		plates[other] = second;
		plates[one] = tones.map((tone, i) => Math.min(tone / Math.max(second[i], 0.004), 1)) as TTones;
		return plates;
	};

/** Three inks that make every color between them: each keeps back one of red, green and blue. */
const threePlates = (tones: TTones): TTones[] => [
	[tones[0], 1, 1],
	[1, tones[1], 1],
	[1, 1, tones[2]],
];

/**
 * Whether a picture is lines more than areas, but for what's in its ground's color. Lines thinner
 * than the plates are out would leave bare paper where they were and be lost on a dark ground.
 */
const isLinework = (groups: IDrawGroup[], ground: string) => {
	let [lines, areas] = [0, 0];
	for (const { fill, stroke } of groups.flatMap((group) => group.items)) {
		if (stroke) {
			lines += 1;
		} else if (fill && !(fill.paint.kind === "solid" && fill.paint.color === ground)) {
			areas += 1;
		}
	}
	return lines > areas;
};

/** How much lighter than its ground something has to be to be missed where it can't be printed. */
const LIGHTER = 0.1;

/**
 * Whether anything in a picture is lighter than its ground. Ink only darkens, so it would be lost
 * on paper of the ground's color: a cloud, in its sky.
 */
const hasLighterThan = (groups: IDrawGroup[], light: number) => {
	const colors = new Set<string>();
	for (const { fill, stroke } of groups.flatMap((group) => group.items)) {
		for (const paint of [fill?.paint, stroke?.paint]) {
			if (paint?.kind === "solid") {
				colors.add(paint.color);
			}
		}
	}
	return [...colors].some((color) => lightnessOf(color) > light + LIGHTER);
};

/** The most plates there are for a picture's own colors: past that, three inks make them all. */
const MOST_PLATES = 8;

const pressOf = (finish: TMisprint, groups: IDrawGroup[], sheet: IFinishSheet): IPress => {
	const ground = groundOf(groups, sheet);
	const light = ground ? lightnessOf(ground) : 1;
	const isOwnPaper =
		ground !== null &&
		((light > LIGHT_PAPER && !hasLighterThan(groups, light)) ||
			(light < DARK_PAPER && isLinework(groups, ground)));
	const paper = finish.paperColor ?? (isOwnPaper ? ground : PLAIN_PAPER);
	const isDark = lightnessOf(paper) < DARK_PAPER + 0.1;
	const under = channelsOf(paper);
	const inks = sheet.colors
		.map((color) => tonesOn(channelsOf(color), under, isDark))
		.filter((tones) => !isClear(tones));
	return finish.inks === "three" || inks.length > MOST_PLATES
		? { paper, isDark, count: 3, platesOf: threePlates }
		: { paper, isDark, count: inks.length, platesOf: ownPlates(inks) };
};

/** What has to be let through over the paper for a color to come out. */
const tonesOn = (color: TTones, paper: TTones, isDark: boolean): TTones =>
	color.map((value, i) =>
		Math.min(
			isDark ? (1 - value) / Math.max(1 - paper[i], 0.004) : value / Math.max(paper[i], 0.004),
			1,
		),
	) as TTones;

/** A gradient's stops with more of them, so what's worked out for each holds between them too. */
const FINER = 6;
const finerStops = (stops: TGradientStop[]): TGradientStop[] => {
	const sorted = [...stops].sort((a, b) => a.offset - b.offset);
	return sorted.flatMap((stop, i) => {
		const next = sorted[i + 1];
		if (!next || next.offset - stop.offset < 1e-6 || next.color === stop.color) {
			return [stop];
		}
		const [a, b] = [parseColor(stop.color), parseColor(next.color)];
		return Array.from({ length: FINER }, (_, k) => {
			const t = k / FINER;
			return {
				offset: stop.offset + (next.offset - stop.offset) * t,
				color: toHex({
					r: a.r + (b.r - a.r) * t,
					g: a.g + (b.g - a.g) * t,
					b: a.b + (b.b - a.b) * t,
					a: a.a + (b.a - a.a) * t,
				}),
			};
		});
	});
};

const inkedPaint = (
	paint: TResolvedPaint,
	inked: (color: string) => string,
	known: Map<string, TGradientStop[]>,
): TResolvedPaint => {
	switch (paint.kind) {
		case "solid":
			return { kind: "solid", color: inked(paint.color) };
		case "specks":
			return { ...paint, color: inked(paint.color) };
		case "grain":
			return {
				...paint,
				color: inked(paint.color),
				backgroundColor: paint.backgroundColor && inked(paint.backgroundColor),
			};
		default: {
			// Thousands of threads each have a gradient of their own place, in the same few colors.
			const key = paint.stops.map(({ offset, color }) => `${offset} ${color}`).join();
			let stops = known.get(key);
			if (!stops) {
				stops = finerStops(paint.stops).map((stop) => ({ ...stop, color: inked(stop.color) }));
				known.set(key, stops);
			}
			return { ...paint, stops };
		}
	}
};

/** Items in other colors, each paint worked out once however many items share it. */
export const recolored = (
	groups: IDrawGroup[],
	inked: (color: string, isAdded: boolean) => string,
): IDrawGroup[] => {
	const known = [false, true].map(() => ({
		paints: new Map<TResolvedPaint, TResolvedPaint>(),
		stops: new Map<string, TGradientStop[]>(),
	}));
	return groups.map((group) => {
		const isAdded = group.blend === "add" || group.blend === "screen";
		const { paints, stops } = known[isAdded ? 1 : 0];
		const paintOf = (paint: TResolvedPaint) => {
			let made = paints.get(paint);
			if (!made) {
				made = inkedPaint(paint, (color) => inked(color, isAdded), stops);
				paints.set(paint, made);
			}
			return made;
		};
		return {
			...group,
			glow: group.glow && {
				...group.glow,
				color: group.glow.color && inked(group.glow.color, isAdded),
			},
			items: group.items.map(
				(item): IDrawItem => ({
					...item,
					...(item.fill && { fill: { ...item.fill, paint: paintOf(item.fill.paint) } }),
					...(item.stroke && { stroke: { ...item.stroke, paint: paintOf(item.stroke.paint) } }),
				}),
			),
		};
	});
};

/** Where each plate lies: as the finish says, or dealt round a circle from its seed. */
const placesOf = (finish: TMisprint, count: number) => {
	if (finish.plates.length > 0) {
		return Array.from({ length: count }, (_, i) => finish.plates[i % finish.plates.length]);
	}
	const random = seededRandom(finish.seed * 7919 + 11);
	const start = random() * TAU;
	return Array.from({ length: count }, (_, i) => {
		// Each a good part of a turn on from the last, so no two lie the same way.
		const way = start + i * TAU * 0.382 + (random() - 0.5) * 0.5;
		const far = 0.62 + random() * 0.38;
		return { x: Math.cos(way) * far, y: Math.sin(way) * far, turn: (random() - 0.5) * 0.12 };
	});
};

export const misprinted = (
	groups: IDrawGroup[],
	finish: TMisprint,
	sheet: IFinishSheet,
): IDrawGroup[] => {
	if (finish.shift === 0 || groups.length === 0) {
		return groups;
	}
	const { box, unit, matrix } = sheet;
	const press = pressOf(finish, groups, sheet);
	const { paper, isDark } = press;
	const under = channelsOf(paper);
	const middle: TVec = [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2];
	const places = placesOf(finish, press.count);
	const shift = finish.shift * unit;
	// Everything is printed a hair larger, so no plate leaves the picture's edge bare.
	const [halfWidth, halfHeight] = [middle[0] - box.minX, middle[1] - box.minY];
	const bleed = places.reduce((most, { x, y, turn }) => {
		const swing = Math.abs(Math.sin(degToRad(turn)));
		return Math.max(
			most,
			(Math.abs(x) * shift + halfHeight * swing) / halfWidth,
			(Math.abs(y) * shift + halfWidth * swing) / halfHeight,
		);
	}, 0);
	const known = new Map<string, TTones[]>();
	const platesOf = (color: string, isAdded: boolean) => {
		const key = isAdded ? `+${color}` : color;
		let made = known.get(key);
		if (!made) {
			made = press.platesOf(tonesOn(channelsOf(color), isAdded ? [0, 0, 0] : under, isDark));
			known.set(key, made);
		}
		return made;
	};
	const depth = sheet.layers.length;
	const inverse = (m: TMatrix) => multiply(matrix, multiply(m, invertOf(matrix)));
	const cut = boxPath(box);
	const made: IDrawGroup[] = [laid(sheet, `${finish.id}-paper`, [filled(cut, paper)])];
	places.forEach((place, k) => {
		const layer: IDrawLayer = {
			id: `${sheet.id}:${finish.id}:${k}`,
			opacity: 1,
			blend: isDark ? "screen" : "multiply",
			clips: sheetCut(sheet),
		};
		const inkOf = (color: string, isAdded: boolean) => {
			const tones = platesOf(color, isAdded)[k];
			const [r, g, b] = tones.map((tone) => (isDark ? 1 - tone : tone) * 255);
			return toHex({ r, g, b, a: parseColor(color).a });
		};
		const moved = inverse(
			multiply(
				translation(place.x * shift, place.y * shift),
				around(middle, multiply(rotation(degToRad(place.turn)), scaling(1 + bleed, 1 + bleed))),
			),
		);
		const printed = recolored(groups, inkOf);
		made.push(
			laid(
				sheet,
				`${finish.id}-${k}`,
				[filled(boxPath(grownBox(box, 1)), isDark ? "#000000" : "#ffffff")],
				{
					layers: [layer],
				},
			),
			...printed.map((group) => ({
				...group,
				shapeId: `${group.shapeId}:${finish.id}-${k}`,
				drawnWithId: sheet.id,
				layers: [
					...(group.layers ?? []).slice(0, depth),
					layer,
					...(group.layers ?? []).slice(depth).map((one) => ({ ...one, id: `${one.id}:${k}` })),
				],
				items: group.items.map((item) => ({ ...item, matrix: multiply(moved, item.matrix) })),
			})),
		);
	});
	return made;
};

const invertOf = ([a, b, c, d, e, f]: TMatrix): TMatrix => {
	const by = a * d - b * c || 1;
	return [d / by, -b / by, -c / by, a / by, (c * f - d * e) / by, (b * e - a * f) / by];
};
