import { mixColors, shade } from "#/lib/color";
import { centerOf, degToRad, hashToUnit, type IBounds, type TVec } from "#/lib/math";

import { type IShapeIndex, type ISurface, polygonsOfSurface } from "../geometry/topology";
import type { TFacets } from "../schema/look";

/**
 * Facets: a shape's surfaces shaded as the faces of one lit solid. Nothing is solid here, so
 * it's a trick of place: a surface on the side of the shape the light comes from is lighter,
 * one on the far side darker, and each strays a little from its neighbours (by its own key,
 * so it's the same every frame). A shape with `facets.enabled` is shaded so whenever it's
 * drawn (the display list), which is what lets the light be keyframed; `shadeFacets()` in
 * `doc/operations.ts` writes the same shades into the surfaces as fills that stay.
 */

/**
 * A light that is a shape, as the lit shape has it: what it shines from, in the lit shape's
 * own space (a place is a line of no length), how far it reaches there, and its colour.
 */
export interface IFacetLightSpot {
	/** The lines it shines from. */
	lines: [TVec, TVec][];
	/** What it shines from all over: each an outline, then the holes in it. */
	areas: TVec[][][];
	/** The box around all of that. */
	box: IBounds;
	reach: number;
	color: string | null;
	/** How much of its light it gives, from 0 to 1. All of it when left out. */
	strength?: number;
	/** A spotlight's cone: where it opens from, which way (a unit vector), half its width in radians, and how much of it fades. */
	cone?: { from: TVec; towards: TVec; halfWidth: number; softness: number };
}

/** How much of a spotlight's light reaches a place: all of it well inside the cone, none outside. */
const shareInCone = ([x, y]: TVec, cone: NonNullable<IFacetLightSpot["cone"]>) => {
	const [dx, dy] = [x - cone.from[0], y - cone.from[1]];
	const length = Math.hypot(dx, dy);

	if (length < 1e-6) {
		return 1;
	}

	const cos = (dx * cone.towards[0] + dy * cone.towards[1]) / length;
	const off = Math.acos(Math.min(Math.max(cos, -1), 1));

	if (off >= cone.halfWidth) {
		return 0;
	}

	const fadeFrom = cone.halfWidth * (1 - cone.softness);

	if (off <= fadeFrom) {
		return 1;
	}

	// Smooth from full to nothing across the soft edge.
	const t = (cone.halfWidth - off) / (cone.halfWidth - fadeFrom);

	return t * t * (3 - 2 * t);
};

/** A light that shines from one place. */
export const lightAt = (
	at: TVec,
	reach: number,
	color: string | null = null,
	strength = 1,
): IFacetLightSpot => ({
	lines: [[at, at]],
	areas: [],
	box: { minX: at[0], minY: at[1], maxX: at[0], maxY: at[1] },
	reach,
	color,
	strength,
});

const isInside = ([x, y]: TVec, polygon: TVec[]) => {
	let inside = false;

	for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
		const [ax, ay] = polygon[i];
		const [bx, by] = polygon[j];

		if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) {
			inside = !inside;
		}
	}

	return inside;
};

/** How far a place is from a light: nothing when it's on one of its areas. */
const distanceToLight = (at: TVec, spot: IFacetLightSpot) => {
	const [x, y] = at;
	// Out of reach of the box is out of reach of everything in it.
	const { box, reach } = spot;
	const outside = Math.hypot(
		Math.max(box.minX - x, 0, x - box.maxX),
		Math.max(box.minY - y, 0, y - box.maxY),
	);

	if (outside >= reach) {
		return reach;
	}

	for (const [outline, ...holes] of spot.areas) {
		if (isInside(at, outline) && !holes.some((hole) => isInside(at, hole))) {
			return 0;
		}
	}

	let nearest = reach * reach;

	for (const [[ax, ay], [bx, by]] of spot.lines) {
		const [dx, dy] = [bx - ax, by - ay];
		const length = dx * dx + dy * dy;
		const along =
			length > 0 ? Math.min(Math.max(((x - ax) * dx + (y - ay) * dy) / length, 0), 1) : 0;
		const [px, py] = [ax + dx * along - x, ay + dy * along - y];
		nearest = Math.min(nearest, px * px + py * py);
	}

	return Math.sqrt(nearest);
};

type TFacetLight = Pick<TFacets, "lightAngle" | "contrast" | "variation"> &
	Partial<Pick<TFacets, "focus" | "lightTint">>;

/**
 * What shades a piece of a shape: given the piece's outline, and the key of the surface it's
 * of, its colour: `color` lighter or darker by how lit the piece is. With `spots` the lights
 * are those shapes and fade with the distance from them, each adding to the others and, by
 * `lightTint`, colouring what it lights; without, the light comes from `lightAngle`.
 */
const shaderOf = (color: string, box: IBounds, light: TFacetLight, spots: IFacetLightSpot[]) => {
	const middle = centerOf(box);
	const reach = Math.max(box.maxX - box.minX, box.maxY - box.minY) / 2 || 1;
	const towards: TVec = [
		Math.cos(degToRad(light.lightAngle)),
		Math.sin(degToRad(light.lightAngle)),
	];
	// Focus bends the grade from dark to light, so less of the shape is on its light side.
	const bend = 1 + (light.focus ?? 0) * 7;
	const tint = light.lightTint ?? 0;

	return (polygon: TVec[], key: string) => {
		let x = 0;
		let y = 0;

		for (const point of polygon) {
			x += point[0] / polygon.length;
			y += point[1] / polygon.length;
		}

		// A cone's edge cuts across surfaces, so its share is taken at several places on the
		// piece (its middle and halfway to each corner): one on the edge is partly lit, and
		// the cone keeps a clean edge on a coarse mesh.
		const places: TVec[] = [
			[x, y],
			...(polygon.length <= 8
				? polygon.map((corner): TVec => [(x + corner[0]) / 2, (y + corner[1]) / 2])
				: []),
		];
		const coneShare = (cone: NonNullable<IFacetLightSpot["cone"]>) =>
			places.reduce((sum, place) => sum + shareInCone(place, cone), 0) / places.length;
		// How lit it is by each light, from 0 (the darkest) to 1.
		const byLight = spots.map((spot) => {
			const share = (spot.strength ?? 1) * (spot.cone ? coneShare(spot.cone) : 1);

			// Outside its cone there's no need to measure how far off it is.
			return share <= 0
				? 0
				: share *
						(1 - Math.min(distanceToLight([x, y], spot) / Math.max(spot.reach, 1e-6), 1)) ** bend;
		});
		const facing = ((x - middle[0]) * towards[0] + (y - middle[1]) * towards[1]) / reach;
		// Lights add up as light does: two half-lit make three quarters, never more than all.
		const lit =
			spots.length > 0
				? 1 - byLight.reduce((dark, one) => dark * (1 - one), 1)
				: ((Math.min(Math.max(facing, -1), 1) + 1) / 2) ** bend;
		// A surface strays as one, so it still reads as one face however finely it's shaded.
		const stray = (hashToUnit(key) - 0.5) * light.variation;
		let shaded = shade(color, (lit - 0.5 + stray) * light.contrast);
		spots.forEach((spot, i) => {
			if (spot.color && tint > 0 && byLight[i] > 0) {
				shaded = mixColors(shaded, spot.color, byLight[i] * tint);
			}
		});

		return shaded;
	};
};

/** The colour of each surface, by its key (see `shaderOf`). */
export const facetColorsOf = (
	color: string,
	surfaces: ISurface[],
	index: IShapeIndex,
	box: IBounds,
	light: TFacetLight,
	spots: IFacetLightSpot[] = [],
) => {
	const shadeOf = shaderOf(color, box, light, spots);
	const colors = new Map<string, string>();

	for (const surface of surfaces) {
		colors.set(surface.key, shadeOf(polygonsOfSurface(surface, index)[0] ?? [], surface.key));
	}

	return colors;
};

/** Twice the area of a triangle, positive when its corners go one way round, negative the other. */
const turnOf = (a: TVec, b: TVec, c: TVec) =>
	(b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

/**
 * An outline cut into triangles, by taking off one corner at a time where the cut lies
 * inside the outline (so one that bends inwards comes out right). Empty for what isn't an
 * outline.
 */
const trianglesOf = (outline: TVec[]): TVec[][] => {
	if (outline.length < 3) {
		return [];
	}

	if (outline.length === 3) {
		return [outline];
	}

	let area = 0;

	for (let i = 0; i < outline.length; i++) {
		const [a, b] = [outline[i], outline[(i + 1) % outline.length]];
		area += a[0] * b[1] - b[0] * a[1];
	}

	const way = Math.sign(area) || 1;
	const left = [...outline];
	const triangles: TVec[][] = [];

	while (left.length > 3) {
		const corner = left.findIndex((b, i) => {
			const a = left[(i + left.length - 1) % left.length];
			const c = left[(i + 1) % left.length];

			if (turnOf(a, b, c) * way <= 0) {
				return false;
			}

			// No other corner inside the triangle that would be cut off.
			return !left.some(
				(other) =>
					other !== a &&
					other !== b &&
					other !== c &&
					turnOf(a, b, other) * way > 0 &&
					turnOf(b, c, other) * way > 0 &&
					turnOf(c, a, other) * way > 0,
			);
		});
		// An outline that folds over itself has no such corner: what's left is taken as it is.
		const at = corner === -1 ? 0 : corner;
		triangles.push([
			left[(at + left.length - 1) % left.length],
			left[at],
			left[(at + 1) % left.length],
		]);
		left.splice(at, 1);
	}

	triangles.push(left);

	return triangles;
};

/** A triangle as four: one at each corner and one between the middles of its sides. */
const quartersOf = ([a, b, c]: TVec[]): TVec[][] => {
	const ab: TVec = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
	const bc: TVec = [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2];
	const ca: TVec = [(c[0] + a[0]) / 2, (c[1] + a[1]) / 2];

	return [
		[a, ab, ca],
		[ab, b, bc],
		[ca, bc, c],
		[ab, bc, ca],
	];
};

/**
 * Whether a light can reach anything within `radius` of `middle`: not when that's all
 * further off than its reach, or all outside its cone.
 */
const canLight = (spot: IFacetLightSpot, middle: TVec, radius: number) => {
	const { box, reach, cone } = spot;
	const dx = Math.max(box.minX - middle[0], 0, middle[0] - box.maxX);
	const dy = Math.max(box.minY - middle[1], 0, middle[1] - box.maxY);

	if (Math.hypot(dx, dy) > reach + radius) {
		return false;
	}

	if (!cone) {
		return true;
	}

	const [cx, cy] = [middle[0] - cone.from[0], middle[1] - cone.from[1]];
	const far = Math.hypot(cx, cy);

	if (far <= radius) {
		return true;
	}

	const cos = (cx * cone.towards[0] + cy * cone.towards[1]) / far;
	const off = Math.acos(Math.min(Math.max(cos, -1), 1));

	return off < cone.halfWidth + Math.asin(radius / far);
};

/** A surface with more corners than this is shaded as one piece: it's a curve, not a facet. */
const MOST_CORNERS = 24;

/**
 * Each surface in pieces, each piece with its own colour, by the surface's key: the light
 * worked out `detail` steps finer than the surfaces, every step four times the pieces. A
 * surface with a hole, with too many corners to be a facet, or out of every light's reach,
 * isn't in it and is shaded as one (`facetColorsOf`).
 */
export const facetPiecesOf = (
	color: string,
	surfaces: ISurface[],
	index: IShapeIndex,
	box: IBounds,
	light: TFacetLight,
	spots: IFacetLightSpot[],
	detail: number,
) => {
	const shadeOf = shaderOf(color, box, light, spots);
	const pieces = new Map<string, { outline: TVec[]; color: string }[]>();

	for (const surface of surfaces) {
		const [outline, ...holes] = polygonsOfSurface(surface, index);

		if (!outline || holes.length > 0 || outline.length > MOST_CORNERS) {
			continue;
		}

		// A surface no light can reach is one colour all over: it stays one piece, which is
		// most of a large mesh under a few lights, and what keeps detail from costing too much.
		if (spots.length > 0) {
			const middle: TVec = [0, 0];

			for (const corner of outline) {
				middle[0] += corner[0] / outline.length;
				middle[1] += corner[1] / outline.length;
			}

			const radius = Math.max(
				...outline.map((corner) => Math.hypot(corner[0] - middle[0], corner[1] - middle[1])),
			);

			if (!spots.some((spot) => canLight(spot, middle, radius))) {
				continue;
			}
		}

		let triangles = trianglesOf(outline);

		for (let step = 0; step < detail; step++) {
			triangles = triangles.flatMap(quartersOf);
		}

		pieces.set(
			surface.key,
			triangles.map((triangle) => ({ outline: triangle, color: shadeOf(triangle, surface.key) })),
		);
	}

	return pieces;
};
