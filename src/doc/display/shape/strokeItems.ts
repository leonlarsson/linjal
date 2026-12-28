import type { IChain } from "#/doc/geometry/chain";
import { addTo } from "#/lib/maps";
import { IDENTITY } from "#/lib/math";

import { curveLength } from "../../geometry/bezier";
import { curvedOutline } from "../../geometry/curvedOutline";
import type { TPath } from "../../geometry/path";
import { profiledOutline } from "../../geometry/widthProfile";
import { resolvePaint } from "../../look/paint/resolvePaint";
import { tint } from "../../look/paint/stops";
import type { TEdge } from "../../schema/shape";
import { chainPath, chainsOf, type outlineOf, taperedLinesOf, trimChains } from "../outlines";
import { rowsOf } from "../rows";

import { type IShapeDrawing, isOutside } from "./shapeDrawing";
import { spotsOfEdge } from "./spotsOfEdge";

/**
 * Trims lines along the whole shape, one after another.
 * Each group of edges keeps the part of the visible stretch that falls on its own lines.
 */
const trimAcross = (groups: { chains: IChain[] }[], start: number, end: number) => {
	const lengthOf = (chains: IChain[]) =>
		chains.reduce(
			(sum, chain) => sum + chain.curves.reduce((part, curve) => part + curveLength(curve), 0),
			0,
		);
	const lengths = groups.map((group) => lengthOf(group.chains));
	const total = lengths.reduce((sum, value) => sum + value, 0);
	let travelled = 0;
	groups.forEach((group, i) => {
		const from = start * total - travelled;
		const to = end * total - travelled;
		group.chains =
			lengths[i] > 0 && to > 0 && from < lengths[i]
				? trimChains(
						group.chains,
						Math.max(from, 0) / lengths[i],
						Math.min(to, lengths[i]) / lengths[i],
					)
				: [];
		travelled += lengths[i];
	});
};

/** Draws a shape's lines. */
export const addStroke = (
	{ items, shape, index, box, reach }: IShapeDrawing,
	outline: ReturnType<typeof outlineOf>,
) => {
	const hue = shape.hueShift;
	const stroke = shape.stroke;
	const rows = rowsOf(shape);
	const fillLines = (path: TPath, color: string | null = null) => {
		if (path.length === 0) {
			return;
		}

		items.push({
			path,
			matrix: IDENTITY,
			fill: {
				paint: color
					? { kind: "solid", color: tint(color, hue) }
					: resolvePaint(stroke.paint, box, hue),
				hasSeam: false,
				isNonzero: true,
			},
		});
	};
	const isPlain = !rows && outline.isPlain && !reach && !index.corners;
	const lines = isPlain ? taperedLinesOf(shape) : null;

	if (lines) {
		fillLines(lines);
	} else if (rows) {
		items.push({
			path: rows,
			matrix: IDENTITY,
			stroke: {
				paint: resolvePaint(stroke.paint, box, hue),
				width: stroke.width,
				cap: stroke.cap,
				join: stroke.join,
				dash: null,
				dashOffset: 0,
			},
		});
	} else if (stroke.enabled && stroke.trimEnd > stroke.trimStart) {
		const styles = new Map<string, TEdge[]>();
		// Lines outside the reach can be left out only where nothing measures along the whole line.
		const cullsLines =
			reach !== null &&
			stroke.trimStart <= 0 &&
			stroke.trimEnd >= 1 &&
			stroke.dashLength <= 0 &&
			stroke.widthProfile.length === 0;

		for (const edge of shape.edges) {
			if (edge.isHidden) {
				continue;
			}

			if (
				cullsLines &&
				isOutside(reach, spotsOfEdge(edge, index), (edge.width ?? stroke.width) / 2)
			) {
				continue;
			}

			const key = `${edge.color ?? ""}|${edge.width ?? ""}`;
			addTo(styles, key, edge);
		}

		const groups = [...styles.values()].map((edges) => ({ edges, chains: chainsOf(edges, index) }));
		const isTrimmed = stroke.trimStart > 0 || stroke.trimEnd < 1;

		if (isTrimmed) {
			trimAcross(groups, stroke.trimStart, stroke.trimEnd);
		}

		const dashGap = stroke.dashGap || stroke.dashLength;

		for (const { edges, chains } of groups) {
			const width = edges[0].width ?? stroke.width;

			if (width <= 0 || chains.length === 0) {
				continue;
			}

			const ownColor = edges[0].color;
			const hasProfile = stroke.widthProfile.length > 0;
			const tapering = hasProfile ? chains : chains.filter(({ shares }) => shares);
			const even = hasProfile ? [] : chains.filter(({ shares }) => !shares);

			if (tapering.length > 0) {
				// A width that changes along the line can't be stroked: its outline is filled.
				const isInCurves = stroke.hasCurvedOutline && !hasProfile && stroke.dashLength <= 0;
				const path = isInCurves
					? curvedOutline(tapering, width, stroke.cap)
					: profiledOutline(
							tapering,
							{ width, stops: stroke.widthProfile, cap: stroke.cap, join: stroke.join },
							stroke.dashLength > 0
								? { length: stroke.dashLength, gap: dashGap, offset: stroke.dashOffset }
								: null,
						);
				fillLines(path, ownColor);
			}

			if (even.length === 0) {
				continue;
			}

			items.push({
				path: chainPath(even),
				matrix: IDENTITY,
				stroke: {
					paint: ownColor
						? { kind: "solid", color: tint(ownColor, hue) }
						: resolvePaint(stroke.paint, box, hue),
					width,
					cap: stroke.cap,
					join: stroke.join,
					dash: stroke.dashLength > 0 ? [stroke.dashLength, dashGap] : null,
					dashOffset: stroke.dashOffset,
				},
			});
		}
	}
};
