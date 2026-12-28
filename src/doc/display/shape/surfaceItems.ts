import { hashToUnit, type IBounds } from "#/lib/math";

import { polygonPath, type TPath } from "../../geometry/path";
import { pathOfSurface, polygonsOfSurface } from "../../geometry/topology/shapeIndex";
import { facetColorsOf, facetPiecesOf } from "../../look/facets";
import { colorOfGradientAt, isGradient, spanOfPaint } from "../../look/paint/gradients";
import type { TPaint } from "../../schema/paint";
import { hasSharedSides, type outlineOf } from "../outlines";
import type { IPosedShape } from "../posed";
import { unionOf } from "../reach";

import { fillFromEdge } from "./fillFromEdge";
import { fillWith } from "./fillWith";
import { type IShapeDrawing, isOutside } from "./shapeDrawing";
import { spotsOfEdge } from "./spotsOfEdge";

/** The one color a gradient has at a surface's middle, a little off by the surface's own name. */
const colorOfSurface = (
	paint: Parameters<typeof colorOfGradientAt>[0],
	surface: IPosedShape["topology"]["surfaces"][number],
	index: IPosedShape["index"],
	box: IBounds,
) => {
	const [outline] = polygonsOfSurface(surface, index);
	let x = 0;
	let y = 0;

	for (const corner of outline) {
		x += corner[0] / outline.length;
		y += corner[1] / outline.length;
	}

	const stray = (hashToUnit(surface.key) - 0.5) * (paint.perSurface?.variation ?? 0);

	return colorOfGradientAt(paint, box, [x, y], 0, stray);
};

/** Fills the surfaces of a shape: each with a paint of its own, or with the shape's. */
export const addSurfaces = (
	drawing: IShapeDrawing,
	outline: ReturnType<typeof outlineOf>,
	facetLights: IPosedShape["facetLights"],
) => {
	const { items, shape, topology, index, box, reach } = drawing;
	// Looked for only where one is filled.
	const isFilled = shape.fill !== null || Object.values(shape.surfaces).some(Boolean);
	const surfaces = isFilled ? topology.surfaces : [];

	// A hairline under a fill is for surfaces side by side.
	// A shape whose surfaces share no edge needs none, and would only be drawn that much larger by it.
	if (isFilled) {
		outline.sharesSides ??= hasSharedSides(topology);
	}

	const { sharesSides = false } = outline;
	const fill = (paint: TPaint, path: TPath, across: IBounds, hasSeam = sharesSides) =>
		fillWith(drawing, paint, path, across, hasSeam);

	let together: TPath = [];
	const sharesOneBox = shape.fill !== null && spanOfPaint(shape.fill) === "shape";
	// Facets shade the shape's own fill, a plain colour, on each surface by where it lies.
	// A surface with a fill of its own keeps it.
	const facetColors =
		shape.facets.enabled && shape.fill?.kind === "solid"
			? facetColorsOf(shape.fill.color, surfaces, index, box, shape.facets, facetLights)
			: null;
	// With detail, the light is worked out in pieces finer than the surfaces.
	const facetPieces =
		facetColors && shape.fill?.kind === "solid" && shape.facets.detail > 0
			? facetPiecesOf(
					shape.fill.color,
					surfaces.filter((surface) => !(surface.key in shape.surfaces)),
					index,
					box,
					shape.facets,
					facetLights ?? [],
					shape.facets.detail,
				)
			: null;
	// One fill for all of it, whatever its color: the path is the one it had before.
	const isOneFill =
		reach === null &&
		facetColors === null &&
		shape.fill !== null &&
		sharesOneBox &&
		shape.fill.kind !== "edge" &&
		!(isGradient(shape.fill) && shape.fill.perSurface) &&
		Object.keys(shape.surfaces).length === 0;

	if (isOneFill) {
		outline.together ??= surfaces.flatMap((surface) => pathOfSurface(surface, index));
		together = outline.together;
	}

	for (const surface of isOneFill ? [] : surfaces) {
		// A surface's own fill wins, and one kept empty stays empty over the shape's fill.
		const hasOwn = surface.key in shape.surfaces;
		const facetColor = hasOwn ? undefined : facetColors?.get(surface.key);
		const paint: TPaint | null = hasOwn
			? shape.surfaces[surface.key]
			: facetColor !== undefined
				? { kind: "solid", color: facetColor }
				: shape.fill;

		if (!paint) {
			continue;
		}

		if (
			reach &&
			surface.holes.length === 0 &&
			isOutside(
				reach,
				surface.boundary.flatMap((half) => {
					const edge = index.edgeById.get(half.edgeId);

					return edge ? spotsOfEdge(edge, index) : [];
				}),
			)
		) {
			continue;
		}

		if (paint.kind === "edge") {
			fillFromEdge(drawing, paint, surface, sharesSides);
			continue;
		}

		if (isGradient(paint) && paint.perSurface) {
			const color = colorOfSurface(paint, surface, index, box);
			fill({ kind: "solid", color }, pathOfSurface(surface, index), box);
			continue;
		}

		const pieces = hasOwn ? undefined : facetPieces?.get(surface.key);

		if (pieces) {
			for (const piece of pieces) {
				fill({ kind: "solid", color: piece.color }, polygonPath(piece.outline), box, true);
			}

			continue;
		}

		const path = pathOfSurface(surface, index);

		if (!hasOwn && sharesOneBox && facetColor === undefined) {
			together.push(...path);
			continue;
		}

		const across =
			spanOfPaint(paint) === "shape" ? box : unionOf(polygonsOfSurface(surface, index));
		fill(paint, path, across);
	}

	if (together.length > 0 && shape.fill) {
		const first = items.length;
		fill(shape.fill, together, box);
		items.unshift(...items.splice(first));
	}
};
