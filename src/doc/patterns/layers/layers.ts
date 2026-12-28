import { makeEdge, makeGroup, makePoint, newShapeOf, rectShape } from "#/doc/makers";
import { type TShape } from "#/doc/schema/shape";
import { seededRandom, type TVec } from "#/lib/math";

import { PATTERN_KINDS } from "../kinds/kinds";
import type { TPattern } from "../patternSchema";
import { type ILayerAcross, layersAcross, lengthOfEdges } from "../shared/across";
import { ownLinePaint, patternStrokeOf } from "../shared/marks";
import {
	areaOf,
	atShareOf,
	backdropOf,
	cornersOf,
	type IPatternMade,
	markColorsOf,
	middleOf,
	NO_STROKE,
	outlinesShape,
	rampOf,
	regularOutline,
	starOutline,
	type TMarkShape,
	withinBox,
} from "../shared/parts";
import { withWholeDashes } from "../shared/repeats";
import { type IWrap, nearestCopy, roomShown, roundsShown } from "../shared/wrap";

import { LEAST_WASH, MOST_BENDS, washPatchesOf } from "./layerKinds";

/** One line of Waves, Peaks or Steps, and how far through the colors it is. */
type TLayer = Pick<ILayerAcross, "line" | "before" | "after" | "share"> &
	Partial<Pick<ILayerAcross, "turn">>;

/** Bands across the box, each from its own line down to the bottom, the nearest last. */
export const layersIn = (options: TPattern, wrap?: IWrap): IPatternMade => {
	const { box, kind, colors, height } = options;
	const random = seededRandom(options.seed);
	const isLines = options.variant === "lines";
	const layers = Math.min(Math.max(Math.round(options.count), 1), isLines ? 60 : 24);
	const width = box.maxX - box.minX;
	const tall = box.maxY - box.minY;
	const bends = Math.min(Math.max(Math.round(width / Math.max(options.size, 4)), 1), MOST_BENDS);
	const name = PATTERN_KINDS.find((one) => one.id === kind)?.name ?? "Layers";
	const group = makeGroup(name);
	const thrown = Array.from({ length: wrap ? 0 : layers }, (_, layer): TLayer => {
		const level = box.minY + (tall * (layer + 0.9)) / (layers + 0.9);
		const swing = (tall / (layers + 1)) * height * 0.95;
		const heights = Array.from({ length: bends + 1 }, () => level + (random() - 0.5) * 2 * swing);
		const xs = Array.from({ length: bends + 1 }, (_, bend) => {
			const isEnd = bend === 0 || bend === bends;
			// Peaks don't stand at even distances.
			const drift = kind === "peaks" && !isEnd ? (random() - 0.5) * 0.7 : 0;

			return box.minX + ((bend + drift) * width) / bends;
		});
		const line: TVec[] =
			kind === "steps"
				? xs.slice(0, -1).flatMap((x, bend): TVec[] => [
						[x, heights[bend]],
						[xs[bend + 1], heights[bend]],
					])
				: xs.map((x, bend): TVec => [x, heights[bend]]);

		return {
			line,
			before: line[0],
			after: line[line.length - 1],
			share: isLines ? (layers === 1 ? 1 : layer / (layers - 1)) : (layer + 1) / layers,
		};
	});
	const floor = wrap ? roomShown(wrap, tall).maxY : box.maxY;
	const lineLengths = new Map<string, number>();
	const shapes = (wrap ? layersAcross(options, wrap) : thrown).map((made, layer) => {
		const { line, before: first, after: last, share, turn } = made;
		// Lines are the top of each band alone; bands go down round the box's bottom corners.
		const points = isLines
			? line.map((at) => makePoint(at))
			: [
					...line.map((at) => makePoint(at)),
					makePoint([wrap ? line[line.length - 1][0] : box.maxX, floor]),
					makePoint([wrap ? line[0][0] : box.minX, floor]),
				];
		const edges = points.slice(0, isLines ? -1 : undefined).map((point, i) => {
			const next = points[(i + 1) % points.length];

			if (kind !== "waves" || i >= line.length - 1) {
				return makeEdge(point.id, next.id);
			}

			// A smooth line through the bends: each handle a third of the way along the line
			// between the bend's neighbours.
			const lean = (at: number): TVec => {
				const before = line[at - 1] ?? first;
				const after = line[at + 1] ?? last;

				return [(after[0] - before[0]) / 6, (after[1] - before[1]) / 6];
			};
			const [out, into] = [lean(i), lean(i + 1)];

			return makeEdge(point.id, next.id, out, [-into[0], -into[1]]);
		});
		// How long it is before it's the same again, for its dashes on a tile that repeats.
		const length = turn && lengthOfEdges({ points, edges: edges.slice(0, turn) });

		if (isLines) {
			const color = rampOf(markColorsOf(colors), share);

			return newShapeOf({
				name: `${name} ${layer + 1}`,
				groupId: group.id,
				points,
				edges,
				origin: middleOf(box),
				fill: null,
				stroke: withWholeDashes(
					patternStrokeOf(options, ownLinePaint(options, { kind: "solid", color })),
					length,
				),
			} as Partial<TShape>);
		}

		const band = newShapeOf({
			name: `${name} ${layer + 1}`,
			groupId: group.id,
			points,
			edges,
			origin: middleOf(box),
			fill: { kind: "solid", color: rampOf(colors, share) },
			stroke: NO_STROKE,
		} as Partial<TShape>);

		if (length) {
			lineLengths.set(band.id, length);
		}

		return band;
	});

	return {
		shapes: [backdropOf({ ...options, colors: [rampOf(colors, 0)] }, group.id, wrap), ...shapes],
		groups: [group],
		lineLengths,
	};
};

/** The outline of a ring of Rings, sized so that the widest covers the box. */
const ringOutline = (shape: TMarkShape, at: TVec, reach: number): TVec[] => {
	switch (shape) {
		case "square":
			return regularOutline(at, reach / Math.cos(Math.PI / 4), 4, Math.PI / 4);
		case "diamond":
			return regularOutline(at, reach / Math.cos(Math.PI / 4), 4, -Math.PI / 2);
		case "hexagon":
			return regularOutline(at, reach / Math.cos(Math.PI / 6), 6, 0);
		case "star":
			return starOutline(at, reach / 0.5, 5, 0.5, -Math.PI / 2);
		default:
			return regularOutline(at, reach, 96, 0);
	}
};

/** Rings round a middle, the widest first, cut off at the box's edges. */
export const ringsIn = (options: TPattern): IPatternMade => {
	const { box, colors, stray } = options;
	const random = seededRandom(options.seed);
	const rings = Math.min(Math.max(Math.round(options.count), 1), 60);
	const middle = atShareOf(box, options.center);
	const far = Math.max(
		...cornersOf(box).map((corner) => Math.hypot(corner[0] - middle[0], corner[1] - middle[1])),
	);
	const group = makeGroup("Rings");
	// Each ring's own width, some wider than others; together they reach the corners.
	const widths = Array.from({ length: rings }, () => 1 + (random() - 0.5) * 1.6 * stray);
	const whole = widths.reduce((sum, width) => sum + width, 0);
	let radius = far;
	const shapes = widths.flatMap((width, ring) => {
		const outline = ringOutline(options.markShape, middle, radius);
		radius -= (far * width) / whole;
		const kept = withinBox(outline, box);
		const color = rampOf(colors, rings === 1 ? 1 : ring / (rings - 1));

		return kept.length >= 3 && areaOf(kept) > 0.5
			? [outlinesShape(`Ring ${ring + 1}`, group.id, [kept], color, box)]
			: [];
	});

	return { shapes, groups: [group] };
};

/**
 * Soft patches of colour that run into one another: each a rectangle over the whole box,
 * filled from a colour at a place in it out to nothing.
 */
export const washIn = (options: TPattern, wrap?: IWrap): IPatternMade => {
	const { box, colors } = options;
	const width = box.maxX - box.minX;
	const height = box.maxY - box.minY;
	const group = makeGroup("Color wash");
	const others = markColorsOf(colors);
	const shapes = washPatchesOf(options).map(({ grown, center: gradientCenter }, patch) => {
		const color = others[patch % others.length];
		const name = `Patch ${patch + 1}`;
		// `size` is a patch's reach, given as a share of the box's longer side.
		const reach = Math.min(
			Math.max((options.size * 4 * grown) / Math.max(width, height), LEAST_WASH),
			1.5,
		);
		const patchIn = (
			[x, y, wide, tall]: [number, number, number, number],
			fill: { gradientCenter: TVec; gradientRadius: number },
		) =>
			rectShape(x, y, wide, tall, {
				name,
				groupId: group.id,
				fill: {
					kind: "radial",
					stops: [
						{ offset: 0, color: `${color.slice(0, 7)}e6` },
						{ offset: 0.5, color: `${color.slice(0, 7)}66` },
						{ offset: 1, color: `${color.slice(0, 7)}00` },
					],
					...fill,
					span: "shape",
				},
				stroke: NO_STROKE,
			} as Partial<TShape>);

		if (!wrap) {
			return [
				patchIn([box.minX, box.minY, width, height], { gradientCenter, gradientRadius: reach }),
			];
		}

		// On a tile that repeats, a square of its own for each copy that shows, and none so wide
		// that it lies over itself again and again, which would leave one flat color.
		const far = Math.min(reach * Math.max(width, height), nearestCopy(wrap) * 0.8);
		const own = { at: atShareOf(box, gradientCenter) };

		return roundsShown(wrap, [own], () => far).map(({ at }) =>
			patchIn([at[0] - far, at[1] - far, far * 2, far * 2], {
				gradientCenter: [0.5, 0.5],
				gradientRadius: 0.5,
			}),
		);
	});

	return { shapes: [backdropOf(options, group.id, wrap), ...shapes.flat()], groups: [group] };
};
