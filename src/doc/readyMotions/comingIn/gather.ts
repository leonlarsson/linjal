import { symmetryMatrices } from "#/doc/display/posed";
import { localBoundsOf } from "#/doc/display/reach";
import {
	curveLength,
	curveOfEdge,
	isInsidePolygons,
	pointOnCurve,
	signedArea,
} from "#/doc/geometry/bezier";
import { topologyOf } from "#/doc/geometry/topology/findSurfaces";
import { indexShape, polygonsOfSurface } from "#/doc/geometry/topology/shapeIndex";
import { paintOfSurface } from "#/doc/geometry/topology/surfaceFills";
import { mainColorOf } from "#/doc/look/paint/paintToCss";
import { makePoint, newShape } from "#/doc/makers";
import { type TEaseCurve } from "#/doc/schema/animation";
import { type TShape } from "#/doc/schema/shape";
import { type TVec } from "#/lib/math";

import { bareCopyOf, paintsOf } from "../paints";
import { sizeOnPage } from "../stage";
import { EASE } from "../timing";
import { type IReadyMotion } from "../types";

export const GATHER: IReadyMotion = {
	id: "gather",
	name: "Gather",
	family: "in",
	hint: "Loose dots swirl together into the drawing, and it scatters into dots again.",
	length: 2.2,
	turnShare: 0.75,
	order: null,
	cutsWords: false,
	make: (stage) => {
		const shapes = stage.parts.flatMap((part) => part.shapes.map((shape) => ({ part, shape })));
		const spots = shapes.map(({ shape }) => spotsOn(shape));
		const all =
			spots.reduce((sum, one, i) => sum + one.area * symmetryMatrices(shapes[i].shape).length, 0) ||
			1;
		const apart = Math.sqrt(all / MOST_DOTS);
		shapes.forEach(({ part, shape }, i) => {
			const scale = sizeOnPage(shape);
			const own = Math.min(apart, Math.sqrt(spots[i].area / 5)) / scale;
			// Thin lines are close to nothing by area, and would take a dot for every pixel.
			const most = Math.max((MOST_DOTS * 1.5 * spots[i].area) / all, 1200 / shapes.length, 4);
			const points = own > 0 ? spots[i].lie(own, most) : [];
			const size = Math.min(Math.max(spots[i].width ?? own * 0.74, 0.5), 200);
			const { at, span } = stage.comesIn(part);
			const out = stage.goesOutAt(part);
			const [slot] = paintsOf(shape);

			if (points.length === 0 || !slot) {
				return;
			}

			const swirl = `${stage.nextId()}s`;
			const far = (stage.size * 0.34 * stage.amount) / scale;
			const dots = stage.addShape(
				stage.namedAfter(
					newShape({
						name: `${shape.name} dots`,
						points: points.map((spot) => makePoint(spot, true)),
						groupId: shape.groupId,
						transform: shape.transform,
						origin: shape.origin,
						symmetry: shape.symmetry,
						follow: bareCopyOf(shape).follow,
						fill: null,
						opacity: 0,
						stroke: { ...newShape().stroke, enabled: false },
						dots: { ...newShape().dots, enabled: true, size, color: mainColorOf(slot.paint) },
						effects: [
							{
								id: swirl,
								kind: "wiggle",
								enabled: true,
								amount: 0,
								cycleCount: 1,
								phase: 0,
								angle: 90,
								waveLength: 120,
							},
						],
					}),
					swirl,
				),
				shape,
			);
			const shown = shape.opacity;
			stage.setting(dots.id, "opacity", [
				{ at, value: 0, ease: "easeOut" },
				{ at: at + span * 0.2, value: shown, ease: "linear" },
				{ at: at + span * 0.72, value: shown, ease: EASE.swing },
				{ at: at + span, value: 0 },
				...(stage.goesOut
					? [
							{ at: out.at, value: 0, ease: "easeOut" as const },
							{ at: out.at + out.span * 0.2, value: shown, ease: "linear" as const },
							{ at: out.at + out.span * 0.55, value: shown, ease: "easeInOut" as const },
							{ at: out.at + out.span, value: 0 },
						]
					: []),
			]);
			stage.setting(dots.id, `effects.${swirl}.amount`, [
				{ at, value: far, ease: [0.2, 0.7, 0.2, 1] },
				{ at: at + span * 0.68, value: 0, ease: "linear" },
				...(stage.goesOut
					? [
							{ at: out.at + out.span * 0.15, value: 0, ease: [0.6, 0, 0.8, 0.5] as TEaseCurve },
							{ at: out.at + out.span, value: far * 0.8 },
						]
					: []),
			]);
			stage.setting(shape.id, "opacity", [
				{ at: at + span * 0.52, value: 0, ease: EASE.swing },
				{ at: at + span * 0.86, value: shown },
				...(stage.goesOut
					? [
							{ at: out.at, value: shown, ease: EASE.swing },
							{ at: out.at + out.span * 0.3, value: 0 },
						]
					: []),
			]);
		});
	},
};

const MOST_DOTS = 900;

/** Where dots lie on what a shape shows, so far apart: in even rows over its filled surfaces, or along its lines. */
const spotsOn = (
	shape: TShape,
): { area: number; width?: number; lie: (apart: number, most: number) => TVec[] } => {
	const index = indexShape(shape);
	const filled = topologyOf(shape).surfaces.filter((surface) => paintOfSurface(shape, surface.key));
	const areas = filled.map((surface) => polygonsOfSurface(surface, index));
	const scale = sizeOnPage(shape) ** 2;

	if (areas.length > 0) {
		const { minX, minY, maxX, maxY } = localBoundsOf(shape);
		const area = areas.reduce(
			(sum, [outer, ...holes]) =>
				sum +
				Math.abs(signedArea(outer)) -
				holes.reduce((all, hole) => all + Math.abs(signedArea(hole)), 0),
			0,
		);

		return {
			area: Math.max(area, 0) * scale,
			lie: (apart) => {
				const spots: TVec[] = [];
				const [across, down] = [apart * 1.075, apart * 0.93];

				for (let row = 0; minY + (row + 0.5) * down < maxY; row++) {
					for (let x = minX + across * (row % 2 === 0 ? 0.25 : 0.75); x < maxX; x += across) {
						const spot: TVec = [x, minY + (row + 0.5) * down];

						if (areas.some((polygons) => isInsidePolygons(polygons, spot))) {
							spots.push(spot);
						}
					}
				}

				return spots;
			},
		};
	}

	const curves = shape.edges.flatMap((edge) => {
		const [a, b] = [index.pointById.get(edge.a), index.pointById.get(edge.b)];

		return a && b ? [curveOfEdge(edge, [a.x, a.y], [b.x, b.y])] : [];
	});
	const total = curves.reduce((sum, curve) => sum + curveLength(curve), 0);

	return {
		area: total * shape.stroke.width * scale,
		width: shape.stroke.width,
		lie: (_, most) => {
			const step = Math.max(shape.stroke.width * 1.15, total / most);

			return curves.flatMap((curve) => {
				const count = Math.max(Math.round(curveLength(curve) / step), 1);

				return Array.from({ length: count }, (_, i) => pointOnCurve(curve, (i + 0.5) / count));
			});
		},
	};
};
