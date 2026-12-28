import { splitAlpha, withAlpha } from "#/lib/color";
import { applyMatrix, centerOf, degToRad, IDENTITY, isEmptyBounds, type TVec } from "#/lib/math";

import { curveOfEdge, flattenCurve } from "../geometry/bezier";
import { polygonPath } from "../geometry/path";
import { polygonsOfSurface } from "../geometry/topology";
import { mainColorOf, tint } from "../look/paint";
import type { TDoc } from "../schema";
import type { TShape } from "../schema/shape";

import type { IDrawItem } from "./drawList";
import type { IPosedShape } from "./posed";
import { localBoundsOf } from "./reach";

/**
 * A spotlight's cone in the light's own space: where it opens from (the point it shines
 * from, else the middle of its box), which way, half its width in radians. Null when the
 * light shines all round.
 */
export const lightConeOf = ({
	shape,
	index,
}: Pick<IPosedShape, "shape" | "index">): {
	from: TVec;
	towards: TVec;
	halfWidth: number;
	softness: number;
} | null => {
	const { cone, source, pointId } = shape.light;
	const box = localBoundsOf(shape);

	if (!cone.enabled || isEmptyBounds(box)) {
		return null;
	}

	const point = source === "point" && pointId ? index.pointById.get(pointId) : undefined;
	const turn = degToRad(cone.angle);

	return {
		from: point ? [point.x, point.y] : centerOf(box),
		towards: [Math.cos(turn), Math.sin(turn)],
		halfWidth: degToRad(cone.width) / 2,
		softness: cone.softness,
	};
};

/** How far a light reaches when neither it nor anything it lights says. */
const DEFAULT_REACH = 200;

/**
 * How far a light's cone is drawn, on the page: its own reach, else the farthest that
 * anything it lights lets it reach.
 */
export const lightReachOf = (doc: TDoc, shape: TShape) =>
	shape.light.reach ?? litReachesOf(doc.shapes).get(shape.id) ?? DEFAULT_REACH;

/** By each light's id, the farthest that anything it lights lets it reach. */
const litReaches = new WeakMap<TShape[], Map<string, number>>();

const litReachesOf = (shapes: TShape[]) => {
	const known = litReaches.get(shapes);

	if (known) {
		return known;
	}

	const reaches = new Map<string, number>();

	for (const other of shapes) {
		for (const id of other.facets.lightIds) {
			reaches.set(
				id,
				Math.max(reaches.get(id) ?? Number.NEGATIVE_INFINITY, other.facets.lightReach),
			);
		}
	}

	litReaches.set(shapes, reaches);

	return reaches;
};

/** A light's colour: its fill when that's one colour, else its line's; null when it has neither. */
export const lightColorOf = ({ fill, stroke }: TShape) =>
	fill?.kind === "solid" ? fill.color : stroke.enabled ? mainColorOf(stroke.paint) : null;

/** How many wedges a beam's soft edge is drawn in, each inside the last. */
const BEAM_STEPS = 6;

/**
 * A spotlight's beam in the air, on the page: wedges from where the cone opens, each fading
 * to nothing where the light's reach ends, the narrower ones inside the wider so that the
 * beam is fullest where the cone's light is and fades over its soft edge.
 */
export const beamItemsOf = (posed: IPosedShape, reach: number): IDrawItem[] => {
	const cone = lightConeOf(posed);
	const { isOff, strength } = posed.shape.light;
	const share = isOff ? 0 : posed.shape.light.cone.beam * strength;

	if (!cone || share <= 0 || reach <= 0) {
		return [];
	}

	const from = applyMatrix(posed.matrix, cone.from);
	const ahead = applyMatrix(posed.matrix, [
		cone.from[0] + cone.towards[0],
		cone.from[1] + cone.towards[1],
	]);
	const turn = Math.atan2(ahead[1] - from[1], ahead[0] - from[0]);
	const color = tint(lightColorOf(posed.shape) ?? "#ffffff", posed.shape.hueShift);
	const { color: plain, alpha } = splitAlpha(color);
	const steps = cone.softness > 0 ? BEAM_STEPS : 1;
	// Each wedge lets this much through, so that all of them together come to the beam's share.
	const each = 1 - (1 - share) ** (1 / steps);
	const stops = [
		{ offset: 0, color: withAlpha(plain, alpha * each) },
		{ offset: 0.5, color: withAlpha(plain, alpha * each * 0.3) },
		{ offset: 1, color: withAlpha(plain, 0) },
	];

	return Array.from({ length: steps }, (_, step): IDrawItem => {
		const half = cone.halfWidth * (1 - (cone.softness * step) / Math.max(steps - 1, 1));
		// The far side as an arc, in pieces of a few degrees.
		const pieces = Math.max(Math.ceil(half / degToRad(4)), 1);
		const arc = Array.from({ length: pieces * 2 + 1 }, (_, i): TVec => {
			const angle = turn - half + (half * i) / pieces;

			return [from[0] + Math.cos(angle) * reach, from[1] + Math.sin(angle) * reach];
		});

		return {
			// A cone that's open all round has no sides.
			path: polygonPath(half >= Math.PI ? arc : [from, ...arc]),
			matrix: IDENTITY,
			fill: {
				paint: { kind: "radial", cx: from[0], cy: from[1], r: reach, stops },
				hasSeam: false,
			},
		};
	});
};

/**
 * What a shape shines from when it's a light, in its own space: its lines (curves in short
 * straight pieces, a point on no line as a line of no length) and, for `area`, what they
 * enclose. Null when there's nothing of it.
 */
export const lightSourceOf = ({
	shape,
	topology,
	index,
}: IPosedShape): { lines: [TVec, TVec][]; areas: TVec[][][] } | null => {
	const box = localBoundsOf(shape);

	if (isEmptyBounds(box)) {
		return null;
	}

	const { source, pointId } = shape.light;
	const point = source === "point" && pointId ? index.pointById.get(pointId) : undefined;

	if (source === "middle" || source === "point") {
		const at: TVec = point ? [point.x, point.y] : centerOf(box);

		return { lines: [[at, at]], areas: [] };
	}

	const lines: [TVec, TVec][] = [];
	const onLine = new Set<string>();

	for (const edge of shape.edges) {
		const a = index.pointById.get(edge.a);
		const b = index.pointById.get(edge.b);

		if (!a || !b) {
			continue;
		}

		onLine.add(a.id).add(b.id);
		const flat = flattenCurve(curveOfEdge(edge, [a.x, a.y], [b.x, b.y]));

		for (let i = 1; i < flat.length; i++) {
			lines.push([flat[i - 1], flat[i]]);
		}
	}

	for (const loose of shape.points) {
		if (!onLine.has(loose.id)) {
			lines.push([
				[loose.x, loose.y],
				[loose.x, loose.y],
			]);
		}
	}

	// A surface kept empty (a letter's hole, a cut-out) is no part of the light.
	const areas =
		source === "area"
			? topology.surfaces
					.filter((surface) => shape.surfaces[surface.key] !== null)
					.map((surface) => polygonsOfSurface(surface, index))
			: [];

	return { lines, areas };
};
