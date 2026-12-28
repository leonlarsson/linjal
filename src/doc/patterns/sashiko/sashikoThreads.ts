import { type TEdge, type TShape } from "#/doc/schema/shape";
import { lightnessOf, shade, withAlpha } from "#/lib/color";
import { smooth } from "#/lib/math";

import { type TPattern } from "../patternSchema";
import { patternStrokeOf } from "../shared/linePaint";

import { linesShape } from "./clothLines";
import { type ISewing, type IThread } from "./sashikoSewing";

/** A stitch without its bow, where that's less than would be seen: dashes along a curve take long to draw. */
const unbent = (edge: TEdge, least: number): TEdge => {
	const { handleA: a, handleB: b } = edge;

	return a && b && Math.hypot(a[0] + b[0], a[1] + b[1]) / 2 < least
		? { ...edge, handleA: null, handleB: null }
		: edge;
};

export const threadShapes = (
	threads: IThread[],
	{ thread: usual }: ISewing,
	options: TPattern,
	groupId: string,
): TShape[] => {
	const { box, lineOpacity, sashiko } = options;
	const strokeOf = (color: string, thread: number) =>
		patternStrokeOf(
			{ ...options, lineStyle: "solid", lineWidth: thread, lineDashOffset: 0 },
			{ kind: "solid", color },
		);
	const shadowOf = (thread: number): TShape[] => {
		const above = threads.filter((one) => one.thread === thread);
		const shadow = {
			points: above.flatMap(({ lines }) =>
				lines.points.map((at) => ({
					...at,
					x: Math.min(at.x + thread * 0.16, box.maxX),
					y: Math.min(at.y + thread * 0.34, box.maxY),
				})),
			),
			edges: above.flatMap(({ lines }) => lines.edges),
		};

		return sashiko.relief > 0 && shadow.edges.length > 0
			? [
					linesShape("Thread shadow", groupId, shadow, box, {
						...strokeOf(withAlpha("#000000", 0.42 * sashiko.relief), thread),
						width: thread * 1.15,
					}),
				]
			: [];
	};
	// The turns of the thread, as fine ribs across it, where it's thick enough for them to show.
	const twistOf = (thread: number) => sashiko.relief * lineOpacity * smooth((thread - 1.4) / 0.8);
	const nameOf = (what: string, { place, thread }: IThread) =>
		`${thread < usual ? "Fine " : ""}${thread < usual ? what.toLowerCase() : what} ${Math.round((place + 1) * 100) / 100}`;
	const thicknesses = [...new Set(threads.map((one) => one.thread))].sort((a, b) => b - a);

	return [
		...thicknesses.flatMap(shadowOf),
		...threads.map((one) =>
			linesShape(nameOf("Thread", one), groupId, one.lines, box, strokeOf(one.color, one.thread)),
		),
		...threads.flatMap((one) => {
			const { color, thread } = one;
			const { points, edges } = one.lines;
			const twist = twistOf(thread);

			if (twist <= 0) {
				return [];
			}

			const strength = (lightnessOf(color) > 0.8 ? 0.5 : 0.75) * twist;
			const ribbed = edges.filter((edge) => edge.width === null);
			const lines = { points, edges: ribbed.map((edge) => unbent(edge, thread * 0.1)) };

			return [
				linesShape(nameOf("Twist", one), groupId, lines, box, {
					...strokeOf(withAlpha(shade(color, -0.3), strength), thread),
					width: thread * 0.84,
					cap: "butt",
					dashLength: thread * 0.14,
					dashGap: thread * 0.4,
				}),
			];
		}),
	];
};
