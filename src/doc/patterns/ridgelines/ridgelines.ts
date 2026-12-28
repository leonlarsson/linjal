import { newId } from "#/doc/ids";
import { makeGroup, newShapeOf, rectShape } from "#/doc/makers";
import type { TStroke } from "#/doc/schema/look";
import type { TPaint } from "#/doc/schema/paint";
import type { TEdge, TShape } from "#/doc/schema/shape";
import { hexOfRgb, rgbOf, withAlpha } from "#/lib/color";
import { clamp, hundredths, smoothstep } from "#/lib/math";
import { lerp3 } from "#/lib/vector3";

import type { TPattern } from "../patternSchema";
import { patternStrokeOf } from "../shared/marks";
import {
	type IPatternMade,
	markColorsOf,
	middleOf,
	NO_STROKE,
	numberedIds,
	rampOf,
} from "../shared/parts";

import { landOf } from "./land";
import { looksOf } from "./lineLooks";
import { edgeOf, netBetween, netOf, pointOf } from "./net";
import {
	type ILine,
	type IPlaces,
	LONGEST_CURVE,
	type TRgb,
	type TStretch,
} from "./ridgelineParts";
import { rimOf, silhouetteOf } from "./rims";
import {
	curvesOf,
	joinedRuns,
	MIST_STEPS,
	MOST_INK,
	paintAlong,
	paintOf,
	seenOf,
} from "./seenLines";
import { hasSkyLight, orbsOf, skyOf } from "./sky";
import { backOf, frontOf, sidesOfLand } from "./slab";

export const ridgelinesIn = (options: TPattern): IPatternMade => {
	const { box } = options;
	const group = makeGroup("Ridgelines");
	const inside = makeGroup("Land", { parentId: group.id, isClipped: true });
	const { lines, places } = landOf(options);
	const edge = rectShape(box.minX, box.minY, box.maxX - box.minX, box.maxY - box.minY, {
		name: "Edge",
		fill: null,
		stroke: { ...NO_STROKE },
	} as Partial<TShape>);
	const drawn = [...orbsOf(options), ...drawnLand(options, lines, places)];

	return {
		shapes: [
			skyOf(options, group.id),
			...[edge, ...drawn].map((shape) => ({ ...shape, groupId: inside.id })),
		],
		groups: [group, inside],
	};
};

/** The land as shapes, the farthest first. */
const drawnLand = (options: TPattern, lines: ILine[], places: IPlaces): TShape[] => {
	const { box, colors, ridgelines: land, lineWidth } = options;
	const looks = looksOf(options, places);
	const xAt = (at: number) => places.xs[at] ?? places.xs[0] + at * places.step;
	const nearest = lines[lines.length - 1];
	const shorter = Math.min(box.maxX - box.minX, box.maxY - box.minY);
	const origin = middleOf(box);
	const glows = land.glowStrength > 0 && land.glowReach > 0;
	const isFilled = land.landFill !== "none";
	const hasBreak = land.colorsBy === "peaks" && !isFilled;
	const breaks =
		hasBreak && markColorsOf(colors).length > 1
			? [...new Set(land.peakBands.map((band) => band.from))].sort((a, b) => a - b)
			: [];
	// Made once, since making sure a shape holds what it should takes longer than drawing it.
	const plain = newShapeOf({
		name: "Line",
		origin,
		fill: null,
		stroke: NO_STROKE,
	} as Partial<TShape>);
	const shapeOf = (rest: Partial<TShape>): TShape => ({ ...plain, id: newId(), ...rest });
	const joined = lines.map(({ ys }) =>
		// A line colored bit by bit needs its bits.
		joinedRuns(ys, shorter * 0.00025, glows && !looks.isLinePlain ? 4 : LONGEST_CURVE),
	);

	// However many lines there are and however little room, there's ground to see between them.
	const widthOf = ({ along, gap }: ILine) =>
		Math.min(lineWidth * (1 + land.widthGrowth * along), gap * MOST_INK);
	const strokeOf = (line: ILine, paint: TPaint) =>
		patternStrokeOf({ ...options, lineWidth: widthOf(line) }, paint as TStroke["paint"]);
	/** A line's own paint over a stretch of it, as far as it's there. */
	const linePaintOf = (line: ILine, from: number, to: number, shown = 1): TPaint => {
		const air = looks.airAt(line);
		const colorAt = (at: number, height: number) => {
			const color = looks.lineAt(line, at, height);

			return shown < 1 ? lerp3(air, color, shown) : color;
		};

		return looks.isLinePlain
			? { kind: "solid", color: hexOfRgb(colorAt(0, 0)) }
			: paintAlong(line, { from, to, breaks: options.lineColor ? [] : breaks }, colorAt);
	};

	const landPaintOf = (line: ILine, top: number, floor: number): TPaint => {
		if (!isFilled) {
			return { kind: "solid", color: colors[0] };
		}

		if (land.landFill === "flat") {
			return looks.isLandPlain
				? { kind: "solid", color: hexOfRgb(looks.landAt(line, 0)) }
				: paintAlong(line, { from: line.span[0], to: line.span[1], breaks: [] }, (at, height) =>
						looks.litLandAt(line, at, height),
					);
		}

		const air = looks.airAt(line);
		const colorAt = (height: number) =>
			lerp3(looks.landAt(line, height), air, 0.88 * (1 - smoothstep(0, 0.6, height)));
		const shareOf = (height: number) =>
			(line.base - height * line.rise - top) / Math.max(floor - top, 1e-6);
		const highest = Math.max((line.base - top) / Math.max(line.rise, 1e-6), 0);
		const spots = Array.from({ length: MIST_STEPS + 1 }, (_, i) => {
			const height = highest * (1 - i / MIST_STEPS);

			return { share: shareOf(height), color: colorAt(height) };
		});

		return paintOf([...spots, { share: 1, color: colorAt(0) }], "down");
	};

	const nets = lines.map((line, i) =>
		land.crossLineCount > 0 ? netBetween(line, lines[i + 1], places) : [],
	);

	const front = isFilled ? frontOf(options) : null;
	/** The front of filled land cut out as a slab, a little darker than what lies on it. */
	const faceOf = ({ top, foot }: NonNullable<typeof front>): TShape => {
		const idOf = numberedIds("f");
		const points = [top.right, top.left, foot.left, foot.right].map(([x, y]) =>
			pointOf(idOf(), x, y),
		);
		const [a, b, c, d] = points.map(({ id }) => id);
		const { handleA, handleB } = foot.edge;

		return shapeOf({
			name: "Front",
			points,
			edges: [
				edgeOf(idOf(), a, b, top.edge),
				edgeOf(idOf(), b, c),
				edgeOf(idOf(), c, d, handleA && handleB ? { handleA: handleB, handleB: handleA } : {}),
				edgeOf(idOf(), d, a),
			],
			fill: {
				kind: "solid",
				color: hexOfRgb(lerp3(looks.landAt(nearest, 0), rgbOf(colors[0]), 0.3)),
			},
		});
	};

	/** The land under a line, down to where the next one's covers it. */
	const areaOf = (i: number, hasLine: boolean): TShape => {
		const line = lines[i];
		const idOf = numberedIds("r");
		const { points, edges } = curvesOf(line, places, joined[i], [line.span], idOf);
		const next = lines[i + 1];
		const before = lines[i - 1];
		const gap = next ? next.base - line.base : before ? line.base - before.base : shorter * 0.05;
		const lowest = Math.max(...line.ys, ...(next?.ys ?? []));
		const floor = hundredths(lowest + Math.max(gap, 0) * (next ? 0.2 : 1) + 1);
		// The nearest ends where the front of the slab begins, if it has one.
		const end = next ? null : front?.top;
		const right = pointOf(idOf(), ...(end?.right ?? [xAt(line.span[1]), floor]));
		const left = pointOf(idOf(), ...(end?.left ?? [xAt(line.span[0]), floor]));
		const hidden = { isHidden: true };
		const net = netOf(hasLine ? nets[i] : [], places, idOf);
		// The box its paint is laid across, as the display list has it.
		let top = Math.min(floor, ...net.points.map(({ y }) => y));
		points.forEach(({ y }, k) => {
			const [into, out] = [edges[k - 1]?.handleB, edges[k]?.handleA];
			top = Math.min(top, y, y + (into?.[1] ?? 0) / 1.5, y + (out?.[1] ?? 0) / 1.5);
		});

		return shapeOf({
			name: `Line ${i + 1}`,
			points: [...points, right, left, ...net.points],
			edges: [
				...edges,
				edgeOf(idOf(), points[points.length - 1].id, right.id, hidden),
				edgeOf(idOf(), right.id, left.id, { ...hidden, ...end?.edge }),
				edgeOf(idOf(), left.id, points[0].id, hidden),
				...net.edges,
			],
			fill: landPaintOf(line, top, floor),
			stroke: hasLine ? strokeOf(line, linePaintOf(line, ...line.span)) : plain.stroke,
			opacity: clamp(line.shown, 0, 1),
		});
	};

	const sides = land.rims.length > 0 ? sidesOfLand(options, lines, places) : [];
	/** The rims, over the land they run round. */
	const rimsOf = (seen: ReturnType<typeof seenOf> | null) => [
		...(front ? [faceOf(front)] : []),
		...land.rims.map((rim, i) =>
			shapeOf({
				name: `Rim ${i + 1}`,
				...rimOf(options, rim, places, {
					sides: (seen?.sides ?? sides).flat(),
					back: backOf(lines, places, seen?.skyline ?? null),
					skyline: seen?.skyline ?? null,
				}),
				stroke: patternStrokeOf(
					{
						lineWidth: hundredths(options.lineWidth * (1 + land.widthGrowth) * rim.width),
						lineStyle: "solid",
					},
					{
						kind: "solid",
						color: withAlpha(
							options.lineColor ?? rampOf(markColorsOf(colors), rim.tone),
							rim.opacity,
						),
					},
				),
				...(glows && {
					glow: {
						...plain.glow,
						enabled: true,
						radius: land.glowReach,
						strength: land.glowStrength,
					},
				}),
			}),
		),
	];

	// Filled land hides what's behind it anyway, and one shape a line is half as many.
	if (!glows && (land.hiddenLines === "covered" || (isFilled && land.hiddenLines === "cut"))) {
		return [
			...lines.map((_, i) => areaOf(i, true)),
			...(sides.length > 0 ? rimsOf(seenOf(lines, places, nets, box, sides)) : []),
		];
	}

	const shapes: TShape[] = isFilled ? lines.map((_, i) => areaOf(i, false)) : [];
	const seen = land.hiddenLines === "shown" ? null : seenOf(lines, places, nets, box, sides);
	const hasBehind = hasSkyLight(options) || land.orbs.length > 0;

	if (seen && !isFilled && hasBehind) {
		shapes.push(silhouetteOf(seen.skyline, places, box.maxY, shapeOf, colors[0]));
	}

	/** What's drawn of a line, and of those that cross it on their way to the next. */
	const partsOf = (i: number, idOf: () => string, lookOf?: (at: number) => Partial<TEdge>) => {
		const stretches: TStretch[] = seen?.stretches[i] ?? [lines[i].span];
		const curves = curvesOf(lines[i], places, joined[i], stretches, idOf, lookOf);
		const net = netOf(seen?.nets[i] ?? nets[i], places, idOf, lookOf);

		return {
			points: [...curves.points, ...net.points],
			edges: [...curves.edges, ...net.edges],
		};
	};

	if (!glows) {
		for (const [i, line] of lines.entries()) {
			const cut = partsOf(i, numberedIds("r"));
			// All of it behind nearer land, or past the picture's edge: it's kept whole and hidden,
			// so every line has its shape and none comes and goes in the list as the view moves.
			const isHidden = cut.edges.length === 0;
			const parts = isHidden
				? curvesOf(line, places, joined[i], [line.span], numberedIds("r"))
				: cut;
			// Its colors are laid across what's drawn of it, however little that is.
			const across = parts.points.map(({ x }) => (x - places.xs[0]) / places.step);
			const [begins, ends] = line.span;
			const from = clamp(Math.min(...across), begins, ends);
			const to = clamp(Math.max(...across), begins, ends);
			const paint = linePaintOf(line, to > from ? from : begins, to > from ? to : ends, line.shown);
			shapes.push(
				shapeOf({ name: `Line ${i + 1}`, ...parts, stroke: strokeOf(line, paint), isHidden }),
			);
		}

		return [...shapes, ...rimsOf(seen)];
	}

	// All the lines in one shape, so they glow in one go however many there are.
	const idOf = numberedIds("r");
	const parts = lines.map((line, i) => {
		const width = hundredths(widthOf(line));
		const air = looks.airAt(line);
		const lookAt = (at: number): Partial<TEdge> => {
			const height = line.heights[Math.round(at)];
			const color = lerp3(air, looks.lineAt(line, at, height), line.shown);

			return { color: hexOfRgb(color.map((value) => Math.round(value / 6) * 6) as TRgb), width };
		};
		const same = lookAt(0);
		const lookOf = looks.isLinePlain ? () => same : lookAt;

		return partsOf(i, idOf, lookOf);
	});
	shapes.push(
		shapeOf({
			name: "Lines",
			points: parts.flatMap((part) => part.points),
			edges: parts.flatMap((part) => part.edges),
			stroke: strokeOf(lines[lines.length - 1], { kind: "solid", color: colors[0] }),
			glow: { ...plain.glow, enabled: true, radius: land.glowReach, strength: land.glowStrength },
		}),
	);

	return [...shapes, ...rimsOf(seen)];
};
