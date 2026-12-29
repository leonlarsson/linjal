import type { TResolvedPaint } from "#/doc/look/paint/resolvedPaint";
import {
	colorOfLab,
	labOf,
	lightnessOf,
	mixColors,
	parseColor,
	type TLab,
	toHex,
	withAlpha,
} from "#/lib/color";
import { boundsOf, IDENTITY, scaleOf, type TVec } from "#/lib/math";
import { distance3 } from "#/lib/vector3";

import type { IDrawGroup, IDrawItem } from "../display/drawList";
import type { TPath } from "../geometry/path";

import { boundsOnPage, boxPath, filled, grownBox, type IFinishSheet, laid } from "./finishParts";
import { groundOf, recolored } from "./finishPlates";
import type { TFinish } from "./finishSchema";
import { bonesOf, sidesNotIn, thicknessOf } from "./wire/wireBones";

/**
 * Wireframe: a picture as the lines it's built of.
 * Every shape is its outline, and hides the lines of what's behind it unless it's seen through.
 */

type TWire = Extract<TFinish, { kind: "wireframe" }>;

/** How far a line's color is from the ground's at least, or it couldn't be seen on it. */
const LEAST_APART = 0.42;

const apartFrom = (ground: string) => {
	const under = labOf(ground);

	return (color: string) => distance3(labOf(color), under);
};

/** How much stronger a color gets at most as it's lightened, or navy would turn a loud blue. */
const MOST_STRONGER = 2.6;

/** A color so far on its way to white or black, as strong for its lightness as it was. */
const towards = ([light, a, b]: TLab, end: number, share: number) => {
	const next = light + (end - light) * share;
	const stronger = end > light ? Math.min(next / Math.max(light, 0.05), MOST_STRONGER) : 1;

	return colorOfLab([next, a * stronger, b * stronger]);
};

/** The color, or as much lighter or darker as it takes to be seen on the ground. */
const seenOn = (ground: string) => {
	const apart = apartFrom(ground);
	const end = lightnessOf(ground) > 0.6 ? 0 : 1;
	const known = new Map<string, string>();

	return (color: string) => {
		let made = known.get(color);

		if (!made) {
			const { a } = parseColor(color);
			made = withAlpha(color, 1);

			if (apart(made) < LEAST_APART) {
				const lab = labOf(color);
				let [from, to] = [0, 1];

				// Halved down to, so a color that changes as it moves never jumps.
				for (let step = 0; step < 9; step++) {
					const share = (from + to) / 2;

					if (apart(towards(lab, end, share)) >= LEAST_APART) {
						to = share;
					} else {
						from = share;
					}
				}

				made = towards(lab, end, to);
			}

			made = withAlpha(made, a);
			known.set(color, made);
		}

		return made;
	};
};

/** Whether what it paints hides what's behind it, not only tints it. */
const isSolid = (paint: TResolvedPaint) =>
	paint.kind === "solid"
		? parseColor(paint.color).a > 0.5
		: "stops" in paint && paint.stops.every(({ color }) => parseColor(color).a > 0.5);

/** Specks and grain have no outline worth drawing: they stay. */
const isTexture = ({ fill }: IDrawItem) =>
	fill?.paint.kind === "specks" || fill?.paint.kind === "grain" || fill?.paint.kind === "pixels";

const cornersOf = (path: TPath): TVec[] | null =>
	path.length <= 6 && path.every(([kind]) => kind === "M" || kind === "L" || kind === "Z")
		? path.flatMap((segment): TVec[] =>
				segment[0] === "M" || segment[0] === "L" ? [[segment[1], segment[2]]] : [],
			)
		: null;

/** Whether an item is a plain box over the whole picture: its ground, which has no outline to show. */
const coversAll = ({ path, matrix }: IDrawItem, sheet: IFinishSheet) => {
	const corners = cornersOf(path);

	if (!corners || corners.length < 4 || corners.length > 5) {
		return false;
	}

	const [a, b, c, d, e, f] = matrix;
	const box = boundsOf(corners.map(([x, y]): TVec => [a * x + c * y + e, b * x + d * y + f]));
	const all = boundsOnPage(sheet);
	const [wide, high] = [(all.maxX - all.minX) * 0.01, (all.maxY - all.minY) * 0.01];

	return (
		box.minX <= all.minX + wide &&
		box.maxX >= all.maxX - wide &&
		box.minY <= all.minY + high &&
		box.maxY >= all.maxY - high
	);
};

/** How many lines' widths thick something has to be to have an outline of its own. */
const THIN = 2.6;

/** How large a point is at most, as a share of how thick its shape is: more for points that are asked large. */
const pointShare = (pointSize: number) => 0.2 + pointSize / 40;

/** How many rings a light that fades out from its middle is drawn as. */
const RINGS = 7;

/** A radial gradient over the whole picture has no edge, so its rings are what it's built of. */
const ringsOf = ({ fill, matrix }: IDrawItem, width: number): IDrawItem[] => {
	const paint = fill?.paint;

	if (paint?.kind !== "radial") {
		return [];
	}

	const [first] = paint.stops;
	const { a } = parseColor(first.color);

	return Array.from({ length: RINGS }, (_, i): IDrawItem => {
		const share = (i + 1) / RINGS;

		return {
			path: [["O", paint.cx, paint.cy, paint.r * share]],
			matrix,
			stroke: {
				paint: { kind: "solid", color: withAlpha(first.color, a * (1 - share * 0.8)) },
				width: width / (scaleOf(matrix) || 1),
				cap: "round",
				join: "miter",
				dash: null,
				dashOffset: 0,
			},
		};
	});
};

const marksAt = (spots: TVec[], size: number, shape: TWire["pointShape"]): TPath => {
	const known = new Set<string>();
	const places = spots.filter(([x, y]) => {
		const key = `${Math.round(x * 4)} ${Math.round(y * 4)}`;

		return !known.has(key) && known.add(key);
	});

	return places.length > 0 ? [["D", shape, size, Float64Array.from(places.flat())]] : [];
};

const linesOf = (lines: [TVec, TVec][]): TPath =>
	lines.flatMap(
		([from, to]): TPath => [
			["M", ...from],
			["L", ...to],
		],
	);

export const inWires = (groups: IDrawGroup[], finish: TWire, sheet: IFinishSheet): IDrawGroup[] => {
	const { inks, color, fill, isSeeThrough, pointShape, handleStrength, gap, echoes } = finish;
	const paper =
		finish.paperColor ?? groundOf(groups, sheet) ?? sheet.ground ?? sheet.colors[0] ?? "#0b0a0e";
	const unit = sheet.unit * scaleOf(sheet.matrix);
	const width = finish.lineWidth * unit;
	const inkOf = seenOn(paper);
	const apart = apartFrom(paper);
	const lineColor = (one: string) =>
		inks === "one" ? toHex({ ...parseColor(color), a: parseColor(one).a }) : inkOf(one);
	const bodyColor = (one: string) => {
		const { a } = parseColor(one);
		const own = inks === "one" ? color : withAlpha(one, 1);

		return isSeeThrough ? withAlpha(own, a * fill) : mixColors(paper, own, fill);
	};
	const lined = recolored(groups, lineColor);
	const bodies = recolored(groups, bodyColor);
	const depth = sheet.layers.length;

	const wired = lined.map((group, g): IDrawGroup => {
		const hides = group.blend === "normal" && !isSeeThrough;
		const under: IDrawItem[] = [];
		const lines: IDrawItem[] = [];
		const over: IDrawItem[] = [];
		const sides = new Set<string>();
		const given = groups[g].items;
		const hasFills = given.some((one) => one.fill && !coversAll(one, sheet));

		group.items.forEach((item, i) => {
			const body = bodies[g].items[i];

			if (isTexture(item)) {
				lines.push(item);

				return;
			}

			if (coversAll(item, sheet)) {
				// Something else's ground, half way up a picture, hides what's under it as it did.
				if (item.fill && hides && isSolid(item.fill.paint)) {
					under.push({ ...body, fill: { hasSeam: false, paint: { kind: "solid", color: paper } } });
				}

				lines.push(...ringsOf(item, width));

				return;
			}

			const own = given.at(i)?.stroke?.paint;

			// What only parts shapes from each other, in the ground's color, has their outlines in its place.
			if (hasFills && !item.fill && own?.kind === "solid" && apart(own.color) < LEAST_APART) {
				return;
			}

			const { path, matrix, clip } = item;
			const scale = scaleOf(matrix) || 1;
			const paint =
				item.stroke && !item.fill ? item.stroke.paint : (item.fill ?? item.stroke)?.paint;
			const place = { path, matrix, ...(clip && { clip }) };
			const [mark] = path;
			const thickness = thicknessOf(path) * scale;
			const isSpeck = mark?.[0] === "D" ? mark[2] * scale < width * 3 : thickness < width * THIN;

			if (!paint) {
				return;
			}

			// An outline of anything thinner would be a smudge, so it stays as it is.
			if (item.fill && isSpeck) {
				lines.push(item);

				return;
			}

			if (item.fill && body.fill && (fill > 0 || (hides && isSolid(item.fill.paint)))) {
				under.push({ ...place, fill: { ...body.fill, hasSeam: false } });
			}

			const strokeOf = (wide: number, of: TResolvedPaint): IDrawItem => ({
				...place,
				stroke: {
					paint: of,
					width: wide / scale,
					cap: item.stroke?.cap ?? "round",
					join: item.stroke?.join ?? "miter",
					dash:
						gap > 0
							? [
									(finish.dashLength * unit * (1 - gap)) / scale,
									(finish.dashLength * unit * gap) / scale,
								]
							: (item.stroke?.dash ?? null),
					dashOffset:
						gap > 0
							? (finish.shift * finish.dashLength * unit) / scale
							: (item.stroke?.dashOffset ?? 0),
				},
			});
			const drawnWidth = item.stroke && !item.fill ? item.stroke.width * scale : 0;
			const isTube = drawnWidth > width * 3;

			// Lines round lines: each a wide one with a narrower one of the paper's color over it.
			for (let ring = echoes; ring > 0; ring--) {
				const far = (isTube ? drawnWidth : width) + ring * 2 * finish.echoDistance * unit;
				under.push(strokeOf(far, paint));
				under.push(strokeOf(far - width * 2, { kind: "solid", color: paper }));
			}

			if (isTube && body.stroke) {
				lines.push({
					...place,
					stroke: { ...item.stroke, paint, width: drawnWidth / scale } as IDrawItem["stroke"],
				});
				lines.push({
					...place,
					stroke: { ...body.stroke, width: (drawnWidth - width * 2) / scale },
				});
			} else {
				const line = strokeOf(width, paint);
				lines.push(gap > 0 && item.fill ? { ...line, path: sidesNotIn(path, sides) } : line);
			}

			if (finish.pointSize === 0 && finish.overshoot === 0 && handleStrength === 0) {
				return;
			}

			const { corners, handles, tails } = bonesOf(path, matrix);
			const flat =
				paint.kind === "solid" ? paint.color : "stops" in paint ? paint.stops[0].color : color;
			const drawn = (at: TPath, wide: number, alpha: number): IDrawItem => ({
				path: at,
				matrix: IDENTITY,
				stroke: {
					paint: { kind: "solid", color: withAlpha(flat, parseColor(flat).a * alpha) },
					width: wide,
					cap: "round",
					join: "miter",
					dash: null,
					dashOffset: 0,
				},
			});

			if (finish.overshoot > 0) {
				const past = tails
					.filter(({ long }) => long > width * 2)
					.map(({ at, way, long }): [TVec, TVec] => {
						// A short side runs on by less, or its ends would be longer than itself.
						const by = Math.min(finish.overshoot * unit, long * 0.25);

						return [at, [at[0] + way[0] * by, at[1] + way[1] * by]];
					});
				over.push(drawn(linesOf(past), width, 1));
			}

			if (handleStrength > 0 && handles.length > 0) {
				const shown = handles.filter(
					([from, to]) => Math.hypot(to[0] - from[0], to[1] - from[1]) > width * 3,
				);
				over.push(drawn(linesOf(shown), width * 0.7, handleStrength));
				over.push({
					...filled(
						marksAt(
							shown.map(([, to]) => to),
							Math.max(finish.pointSize * unit * 0.7, width * 3),
							"circle",
						),
						withAlpha(flat, handleStrength),
					),
				});
			}

			// Points shrink with what they're on, or they'd hide a small letter's shape.
			const pointSize = Math.min(
				finish.pointSize * unit,
				item.fill ? thickness * pointShare(finish.pointSize) : Number.POSITIVE_INFINITY,
			);

			if (pointSize > width * 1.4 || (pointSize > 0 && !item.fill)) {
				const spots = marksAt(corners, pointSize, pointShape);

				if (spots.length > 0) {
					over.push(pointShape === "cross" ? drawn(spots, width, 1) : filled(spots, flat));
				}
			}
		});

		return {
			...group,
			...(group.layers && {
				layers: group.layers.map((layer, i) =>
					i < depth || !layer.blur ? layer : { ...layer, blur: undefined },
				),
			}),
			items: [...under, ...lines, ...over].filter(({ path }) => path.length > 0),
		};
	});

	return [
		laid(sheet, `${finish.id}-paper`, [filled(boxPath(grownBox(sheet.box, 1)), paper)]),
		...wired.filter(({ items }) => items.length > 0),
	];
};
