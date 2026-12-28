import { makeGroup, newShape, rectShape } from "#/doc/makers";
import type { IPatternMade } from "#/doc/patterns/shared/patternMade";
import { type TEdge, type TPoint, type TShape } from "#/doc/schema/shape";
import { lightnessOf } from "#/lib/color";
import { clamp, lerp, TAU } from "#/lib/math";

import { type TPattern } from "../patternSchema";
import { ownLinePaint, patternStrokeOf } from "../shared/linePaint";
import { backdropOf } from "../shared/outlinesShape";
import { markColorsOf, throwOfId } from "../shared/shares";

import { sidesOf, type TSplitKind, woundOf } from "./splitFigures";
import { angular, linesAcross, linesRound, meshOf } from "./splitLines";
import { figuresIn, finenessOf, newSplitFigure } from "./splitLook";
import { closestOf, loosened, seenOf, sightOf, slid, viewOf } from "./splitView";

const drawnFigures = (options: TPattern, lag = 0) => {
	const { seed, size, split, variant } = options;

	return figuresIn(options).map((figure) => {
		const view = viewOf(figure, options, lag);
		const own = Math.imul(seed + 7, 0x9e3779b1) ^ Math.floor(throwOfId(figure.id) * 0x7fffffff);
		const spacing = Math.max(
			(size * figure.lineScale * finenessOf(figure.figure)) / view.size,
			closestOf(figure),
		);
		const wound = woundOf(figure);
		const lines = wound
			? linesRound(wound, options, spacing, own)
			: sidesOf(figure).flatMap((side, i) =>
					view.isSeen(side)
						? variant === "mesh"
							? meshOf(side, options, spacing * 1.8)
							: linesAcross(side, options, spacing, own + i * 101)
						: [],
				);
		const angled = angular(lines, split);
		const sight = wound && !split.showsFarSide ? sightOf(wound, view) : null;
		const sighted = sight
			? angled.map((line) => ({ ...line, sight: (line.onFigure ?? line.places).map(sight) }))
			: angled;
		const drawn = seenOf(loosened(sighted, view, options, spacing, own));

		return { view, lines: slid(drawn, view, options, own) };
	});
};

/** Whether colors mix as light here: on a dark ground, unless somebody has said. */
export const mixesAsLight = ({ split, colors }: Pick<TPattern, "split" | "colors">) =>
	split.mixing === "auto" ? lightnessOf(colors[0]) < 0.55 : split.mixing === "light";

const NO_HANDLES = {
	handleA: null,
	handleB: null,
	color: null,
	width: null,
	isHidden: false,
} as const;

export const splitColor = (options: TPattern): IPatternMade => {
	const { box, colors, split } = options;
	const group = makeGroup("Split color");
	const inside = makeGroup("Colors", { parentId: group.id, isClipped: true });
	const lights = markColorsOf(colors);
	const together = split.turnLag === 0 ? drawnFigures(options) : null;
	const shorter = Math.min(box.maxX - box.minX, box.maxY - box.minY);
	const way = (split.angle / 360) * TAU;
	const between = lights.length > 1 ? (split.distance * shorter) / (lights.length - 1) : 0;
	const isLight = mixesAsLight(options);
	const isAlone = lights.length === 1 && !isLight && lightnessOf(colors[0]) > 0.999;
	const shapes = lights.map((color, k): TShape => {
		const off = k - (lights.length - 1) / 2;
		const figures = together ?? drawnFigures(options, off * split.turnLag);
		const turn = (off * split.twist * TAU) / 360;
		const [c, s] = [Math.cos(turn), Math.sin(turn)];
		const [stepX, stepY] = [Math.cos(way) * between * off, Math.sin(way) * between * off];
		const points: TPoint[] = [];
		const edges: TEdge[] = [];

		for (const { view, lines } of figures) {
			const [mx, my] = view.middle;

			for (const { spots, isClosed } of lines) {
				const first = points.length;

				for (const [x, y] of spots) {
					const [px, py] = [x - mx, y - my];
					const share = clamp((px * Math.cos(way) + py * Math.sin(way)) / view.size + 0.5, 0, 1.4);
					const apart = lerp(1, share * 2, split.fan);
					points.push({
						id: `p${points.length.toString(36)}`,
						x: mx + px * c - py * s + stepX * apart,
						y: my + px * s + py * c + stepY * apart,
						isDot: false,
						cornerRadius: null,
					});
				}

				const count = spots.length;

				for (let i = 0; i < (isClosed ? count : count - 1); i++) {
					edges.push({
						id: `e${edges.length.toString(36)}`,
						a: points[first + i].id,
						b: points[first + ((i + 1) % count)].id,
						...NO_HANDLES,
					});
				}
			}
		}

		return {
			...newShape({
				name: `Color ${k + 1}`,
				groupId: inside.id,
				fill: null,
				blend: isAlone ? "normal" : isLight ? "add" : "multiply",
				stroke: patternStrokeOf(options, ownLinePaint(options, { kind: "solid", color })),
			}),
			points,
			edges,
		};
	});
	const edge = rectShape(box.minX, box.minY, box.maxX - box.minX, box.maxY - box.minY, {
		name: "Edge",
		groupId: inside.id,
		fill: null,
		stroke: { enabled: false },
	} as unknown as Partial<TShape>);

	return { shapes: [backdropOf(options, group.id), edge, ...shapes], groups: [group, inside] };
};

/** A figure as it stands, small and in few lines, for a row of the panel: a path about 1 tall. */
export const sketchOfFigure = (options: TPattern, figure: TSplitKind) => {
	const small = {
		...options,
		box: { minX: -0.5, minY: -0.5, maxX: 0.5, maxY: 0.5 },
		size: 0.13,
		variant: "scribble",
		flowShift: 0,
		split: {
			...options.split,
			dealsFigures: false,
			figures: [{ ...newSplitFigure("f1", figure), size: 1 }],
			looseShare: 0,
			lineBend: 0,
			crowding: 0,
			angularity: 0,
			wring: 0,
			rippleDepth: 0,
			slipDistance: 0,
		},
	};

	return drawnFigures(small)
		.flatMap(({ lines }) => lines)
		.map(
			({ spots }) => `M${spots.map((at) => at.map((one) => one.toFixed(3)).join(" ")).join("L")}`,
		)
		.join("");
};
