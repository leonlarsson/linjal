import { surfaceKeyOf } from "#/doc/geometry/topology/findSurfaces";
import { makeEdge, makeGroup, makePoint, newShape, rectShape } from "#/doc/makers";
import type { IPatternMade } from "#/doc/patterns/shared/patternMade";
import { type TPaint } from "#/doc/schema/paint";
import { type TShape } from "#/doc/schema/shape";
import { mixColors } from "#/lib/color";
import { clamp, TAU, type TVec } from "#/lib/math";

import { type TPattern } from "../patternSchema";
import { ownLinePaint, patternStrokeOf } from "../shared/linePaint";
import { noiseField } from "../shared/noise";
import { smoothLineParts } from "../shared/outlines";
import { backdropOf, NO_STROKE, numberedIds } from "../shared/outlinesShape";
import { markColorsOf, rampOf } from "../shared/shares";

import { APART, bedFor } from "./coralBed";
import { type ICoralStage } from "./coralGrowth";
import { styleOfCoral } from "./coralStyles";

const colorsApart = (middles: TVec[], count: number): number[] => {
	const picked: number[] = [];
	middles.forEach(([x, y], i) => {
		const nearest = Array.from({ length: count }, (_, color) =>
			middles
				.slice(0, i)
				.reduce(
					(least, [ox, oy], j) =>
						picked[j] === color ? Math.min(least, (x - ox) ** 2 + (y - oy) ** 2) : least,
					1e12 - color,
				),
		);
		picked.push(nearest.indexOf(Math.max(...nearest)));
	});

	return picked;
};

export const coralDrawn = (options: TPattern): IPatternMade => {
	const { box, colors, coral: own, seed } = options;
	const style = styleOfCoral(options.variant);
	const group = makeGroup("Coral");
	const { life, loops, apart, unit, middle, middles, isPastSides, isOpening } = bedFor(options);
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const marks = markColorsOf(colors);
	const colorOf = colorsApart(middles, marks.length);
	const time = options.flowShift - Math.floor(options.flowShift);
	const fold = apart / APART;
	const [whereTo, howFar] = [8, 9].map((by) => noiseField(seed + by, unit * 0.6, 0.15));
	const isLine = own.drawnAs === "lines";
	const isBeads = own.drawnAs === "dots" || (style.isBeads && own.drawnAs === "filled");
	const fatness = clamp(own.fatness + (style.fatness ?? 0), -1, 1);

	const linesAt = (stage: ICoralStage) =>
		stage.starts.slice(0, -1).map((first, loop) => {
			const count = stage.starts[loop + 1] - first;
			const { owner, isHole } = loops[loop];
			const from = middles[owner];
			const spots: TVec[] = [];
			const normals: TVec[] = [];
			let area = 0;

			for (let k = 0; k < count; k++) {
				const [i, j] = [first + k, first + ((k + 1) % count)];
				area += stage.xs[i] * stage.ys[j] - stage.xs[j] * stage.ys[i];
			}

			const side = (area > 0 ? 1 : -1) * (isHole ? -1 : 1);

			for (let k = 0; k < count; k++) {
				const [x, y] = [stage.xs[first + k], stage.ys[first + k]];
				const [i, j] = [first + ((k + count - 1) % count), first + ((k + 1) % count)];
				const [dx, dy] = [stage.xs[j] - stage.xs[i], stage.ys[j] - stage.ys[i]];
				const long = Math.hypot(dx, dy) || 1;
				const out: TVec = [(dy / long) * side, (-dx / long) * side];
				const run = Math.hypot(x - from[0], y - from[1]) / (own.rippleLength * unit * 0.5);
				const wave = Math.sin((run - time) * TAU) * own.ripple;
				const by = (fatness * 0.26 + wave * 0.12 * (1 - Math.abs(fatness) * 0.6)) * apart;
				const angle = (whereTo(x, y) * 3 + time) * TAU;
				const far = own.sway * howFar(x, y) * apart * 0.5;
				spots.push([
					x + out[0] * by + Math.cos(angle) * far,
					y + out[1] * by + Math.sin(angle) * far,
				]);
				normals.push(out);
			}

			return { spots, normals, owner, isHole };
		});
	type TLine = ReturnType<typeof linesAt>[number];

	const [isSides, isEnds] = [
		own.mirror === "sides" || own.mirror === "four",
		own.mirror === "ends" || own.mirror === "four",
	];
	const shapes: TShape[] = [];
	const groups = [group];
	/** Each part of the picture, when it's folded over; the whole of it otherwise. */
	const panes = (isSides ? [false, true] : [false]).flatMap((flipX) =>
		(isEnds ? [false, true] : [false]).map((flipY) => ({ flipX, flipY })),
	);
	const isClipped = isPastSides || panes.length > 1;

	panes.forEach(({ flipX, flipY }, pane) => {
		const shown = ([x, y]: TVec): TVec => [
			flipX ? box.minX + box.maxX - x : x,
			flipY ? box.minY + box.maxY - y : y,
		];
		let into = group.id;

		if (isClipped) {
			const inside = makeGroup(panes.length > 1 ? `Part ${pane + 1}` : "Inside", {
				parentId: group.id,
				isClipped: true,
			});
			const [w, h] = [isSides ? width / 2 : width, isEnds ? height / 2 : height];
			const mask = rectShape(box.minX + (flipX ? w : 0), box.minY + (flipY ? h : 0), w, h, {
				name: "Edge",
				groupId: inside.id,
			});
			groups.push(inside);
			shapes.push({ ...mask, fill: null, stroke: { ...mask.stroke, enabled: false } });
			into = inside.id;
		}

		const add = (name: string, lines: TLine[], paint: TPaint, isInk = true, shift = 0) => {
			const points: TShape["points"] = [];
			const edges: TShape["edges"] = [];
			const surfaces: Record<string, TPaint | null> = {};
			const [pointId, edgeId] = [numberedIds("p"), numberedIds("e")];

			if (isOpening) {
				const corners: TVec[] = [
					[box.minX, box.minY],
					[box.maxX, box.minY],
					[box.maxX, box.maxY],
					[box.minX, box.maxY],
				];
				const round = corners.map((at) => ({ ...makePoint(at), id: pointId() }));
				points.push(...round);
				round.forEach((point, i) => {
					edges.push({
						...makeEdge(point.id, round[(i + 1) % 4].id),
						id: edgeId(),
						isHidden: true,
					});
				});
			}

			for (const { spots, isHole } of lines) {
				const part = smoothLineParts(
					spots.map(([x, y]) => shown([x + shift * 0.7, y + shift])),
					true,
				);

				for (const point of part.points) {
					point.id = pointId();
				}

				part.edges.forEach((edge, i) => {
					edge.id = edgeId();
					edge.a = part.points[i].id;
					edge.b = part.points[(i + 1) % spots.length].id;
				});
				points.push(...part.points);
				edges.push(...part.edges);

				if (isHole) {
					surfaces[surfaceKeyOf(part.edges.map(({ id }) => id))] = null;
				}
			}

			const isStroked = isLine && isInk;
			shapes.push(
				newShape({
					name,
					groupId: into,
					points,
					edges,
					surfaces,
					origin: middle,
					fill: isStroked ? null : paint,
					stroke: isStroked
						? patternStrokeOf(options, ownLinePaint(options, paint as never))
						: options.hasLines && isInk
							? patternStrokeOf(
									options,
									ownLinePaint(options, {
										kind: "solid",
										color: mixColors(marks[0], "#000000", 0.45),
									}),
								)
							: NO_STROKE,
				} as Partial<TShape>),
			);
		};
		const beads = (name: string, lines: TLine[], color: string) => {
			const spots = lines.flatMap((line) => line.spots.filter((_, i) => i % 2 === 0));
			shapes.push(
				newShape({
					name,
					groupId: into,
					points: spots.map((spot) => makePoint(shown(spot))),
					edges: [],
					origin: middle,
					fill: null,
					stroke: NO_STROKE,
					dots: {
						enabled: true,
						placement: "everyPoint",
						shape: "circle",
						size: Math.max(apart * (0.5 + fatness * 0.3), 0.5),
						color,
					},
				} as unknown as Partial<TShape>),
			);
		};
		const bristles = (lines: TLine[], color: string) => {
			const long = Math.max(own.bristleLength, style.bristles ?? 0) * fold;
			const points: TShape["points"] = [];
			const edges: TShape["edges"] = [];
			// Each only as long as there's room before the next fold.
			const cells = new Map<number, number[]>();
			const cellAt = (x: number, y: number) =>
				Math.floor((x - box.minX) / apart + 500) * 10_000 +
				Math.floor((y - box.minY) / apart + 500);
			const [allX, allY, wheres]: [number[], number[], number[]] = [[], [], []];

			for (const [line, { spots }] of lines.entries()) {
				for (const [i, [x, y]] of spots.entries()) {
					const cell = cellAt(x, y);
					const inIt = cells.get(cell);

					if (inIt) {
						inIt.push(allX.length);
					} else {
						cells.set(cell, [allX.length]);
					}

					allX.push(x);
					allY.push(y);
					wheres.push(line * 100_000 + i);
				}
			}

			const isFree = (x: number, y: number, where: number) => {
				for (const dx of [-1, 0, 1]) {
					for (const dy of [-1, 0, 1]) {
						for (const j of cells.get(cellAt(x + dx * apart, y + dy * apart)) ?? []) {
							const gap = (allX[j] - x) ** 2 + (allY[j] - y) ** 2;

							if (gap < apart * apart * 0.05 && Math.abs(wheres[j] - where) > 2) {
								return false;
							}
						}
					}
				}

				return true;
			};

			for (const [line, { spots, normals }] of lines.entries()) {
				spots.forEach((spot, i) => {
					if (i % Math.round(own.bristleSpacing) !== 0) {
						return;
					}

					const lean = Math.sin((whereTo(spot[0], spot[1]) * 2 - time) * TAU) * 0.3;
					const [cos, sin] = [Math.cos(lean), Math.sin(lean)];
					const [nx, ny] = normals[i];
					const way: TVec = [nx * cos - ny * sin, nx * sin + ny * cos];
					let reached = 0;

					while (
						reached < 6 &&
						isFree(
							spot[0] + (way[0] * long * (reached + 1)) / 6,
							spot[1] + (way[1] * long * (reached + 1)) / 6,
							line * 100_000 + i,
						)
					) {
						reached++;
					}

					// Never none at all, so the same hairs are there all through a loop.
					const far = Math.max(reached / 6, 0.04) * long;
					const tip: TVec = [spot[0] + way[0] * far, spot[1] + way[1] * far];
					const [a, b] = [makePoint(shown(spot)), makePoint(shown(tip))];
					points.push(a, b);
					edges.push(makeEdge(a.id, b.id));
				});
			}

			shapes.push(
				newShape({
					name: "Bristles",
					groupId: into,
					points,
					edges,
					origin: middle,
					fill: null,
					stroke: {
						enabled: true,
						paint: { kind: "solid", color },
						width: Math.min(Math.max(own.bristleWidth * fold, 0.2), 200),
						cap: "round",
					},
				} as Partial<TShape>),
			);
		};

		const layers = own.layerCount || style.layers || 1;
		const coloring = own.coloring === "auto" ? (style.coloring ?? "across") : own.coloring;

		for (let k = 0; k < layers; k++) {
			const age = own.grown * (1 - k * Math.min(own.layerGap, 0.95 / layers));
			const lines = linesAt(life.at(age));
			const name = layers === 1 ? "Coral" : `Age ${layers - k}`;

			if (own.relief > 0 && !isLine && !isBeads) {
				const under = k === 0 ? colors[0] : rampOf(marks, (k - 1) / layers);
				const shadow = mixColors(mixColors(under, marks[0], 0.35), "#000000", 0.4);
				add("Shadow", lines, { kind: "solid", color: shadow }, false, own.relief * apart * 0.5);
			}

			const tint = rampOf(marks, layers === 1 ? 0 : k / (layers - 1));

			if (isBeads) {
				marks.forEach((color, m) => {
					beads(
						`${name}, color ${m + 2}`,
						lines.filter(({ owner }) => (colorOf[owner] + k) % marks.length === m),
						color,
					);
				});
			} else if (layers > 1 || marks.length === 1 || coloring === "one") {
				add(name, lines, { kind: "solid", color: layers > 1 ? tint : marks[0] });
			} else if (coloring === "each") {
				marks.forEach((color, m) => {
					add(
						`${name}, color ${m + 2}`,
						lines.filter(({ owner }) => colorOf[owner] === m),
						{ kind: "solid", color },
					);
				});
			} else {
				add(name, lines, paintOf(coloring, options));
			}

			if ((own.bristleLength || style.bristles) && k === 0) {
				bristles(lines, marks[marks.length - 1]);
			}
		}
	});

	return { shapes: [backdropOf(options, group.id), ...shapes], groups };
};

const paintOf = (coloring: string, { box, colors, angle }: TPattern): TPaint => {
	const marks = markColorsOf(colors);
	const stops = marks.map((color, i) => ({ offset: i / (marks.length - 1), color }));

	if (coloring === "outward") {
		return {
			kind: "radial",
			span: "shape",
			stops,
			gradientCenter: [0.5, 0.5],
			gradientRadius: 0.5,
		};
	}

	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const way = (angle / 360) * TAU;
	const [cos, sin] = [Math.cos(way), Math.sin(way)];
	const long = Math.abs(cos) * width + Math.abs(sin) * height;
	// Rounded, since a cosine's last digit isn't the same in every browser.
	const endAt = (by: number): TVec => [
		Math.round((0.5 + (cos * by * long) / width) * 1e6) / 1e6,
		Math.round((0.5 + (sin * by * long) / height) * 1e6) / 1e6,
	];

	return {
		kind: "linear",
		span: "shape",
		stops,
		gradientAngle: angle,
		gradientLine: [endAt(-0.5), endAt(0.5)],
	};
};
