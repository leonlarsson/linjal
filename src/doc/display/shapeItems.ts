import { addTo } from "#/lib/maps";
import { hashToUnit, type IBounds, IDENTITY, isEmptyBounds, type TVec } from "#/lib/math";

import { curveLength, isInsidePolygons } from "../geometry/bezier";
import { curvedOutline } from "../geometry/curvedOutline";
import { polygonPath, type TPath } from "../geometry/path";
import { isPlainLines } from "../geometry/plainLines";
import { pathOfSurface, polygonsOfSurface } from "../geometry/topology";
import { profiledOutline } from "../geometry/widthProfile";
import { facetColorsOf, facetPiecesOf } from "../look/facets";
import {
	colorOfGradientAt,
	edgePieces,
	isGradient,
	mainColorOf,
	patternOf,
	resolvePaint,
	spanOfPaint,
	spiralPieces,
	type TResolvedPaint,
	tint,
} from "../look/paint";
import { pictureOf, recoloredPicture } from "../pixels/draw";
import { type TBackground } from "../schema";
import { PILL_STRETCH } from "../schema/look";
import { type TPaint } from "../schema/paint";
import { type TEdge } from "../schema/shape";
import { characterMark } from "../text/characters";

import { type IDrawItem } from "./drawList";
import {
	chainPath,
	chainsOf,
	hasSharedSides,
	type IChain,
	outlineOf,
	taperedLinesOf,
	trimChains,
} from "./outlines";
import { type IPosedShape } from "./posed";
import { isPlainBox, localBoundsOf, unionOf } from "./reach";
import { rowsOf } from "./rows";

/** One shape's items, in its own space (every item's matrix is the identity). */
/**
 * A shape's items, in its own space. With `reach` (a box in that space, where a mask lets it
 * show), surfaces, lines and dots wholly outside it are left out before they're built.
 */
export const itemsOfShape = (
	{ shape, topology, index, facetLights, pixelFrameId }: IPosedShape,
	reach: IBounds | null = null,
): IDrawItem[] => {
	const items: IDrawItem[] = [];
	const hue = shape.hueShift;
	const outline = outlineOf(topology, shape);
	outline.isPlain ??= isPlainLines(shape);
	outline.box ??= localBoundsOf(shape, outline.isPlain);
	const shapeBox = outline.box;

	if (isEmptyBounds(shapeBox)) {
		return items;
	}

	/** Whether the box around these points (and an edge's handles) misses `reach`. */
	const isOutside = (spots: Iterable<TVec>, pad = 0) => {
		if (!reach) {
			return false;
		}

		let minX = Number.POSITIVE_INFINITY;
		let minY = Number.POSITIVE_INFINITY;
		let maxX = Number.NEGATIVE_INFINITY;
		let maxY = Number.NEGATIVE_INFINITY;

		for (const [x, y] of spots) {
			minX = Math.min(minX, x);
			minY = Math.min(minY, y);
			maxX = Math.max(maxX, x);
			maxY = Math.max(maxY, y);
		}

		return (
			maxX + pad < reach.minX ||
			minX - pad > reach.maxX ||
			maxY + pad < reach.minY ||
			minY - pad > reach.maxY
		);
	};
	const spotsOfEdge = (edge: TEdge): TVec[] => {
		const spots: TVec[] = [];
		const a = index.pointById.get(edge.a);
		const b = index.pointById.get(edge.b);

		if (a) {
			spots.push([a.x, a.y]);

			if (edge.handleA) {
				spots.push([a.x + edge.handleA[0], a.y + edge.handleA[1]]);
			}
		}

		if (b) {
			spots.push([b.x, b.y]);

			if (edge.handleB) {
				spots.push([b.x + edge.handleB[0], b.y + edge.handleB[1]]);
			}
		}

		return spots;
	};
	const isEdgeOutside = (edge: TEdge, pad = 0) => isOutside(spotsOfEdge(edge), pad);

	// Looked for only where one is filled.
	const isFilled = shape.fill !== null || Object.values(shape.surfaces).some(Boolean);
	const surfaces = isFilled ? topology.surfaces : [];

	// A hairline under a fill is for surfaces side by side; a shape whose surfaces share no
	// edge needs none, and would only be drawn that much larger by it.
	if (isFilled) {
		outline.sharesSides ??= hasSharedSides(topology);
	}

	const { sharesSides = false } = outline;
	const fillWith = (paint: TPaint, path: TPath, box: IBounds, hasSeam = sharesSides) => {
		if (paint.kind === "conic" && paint.gradientTurns !== 0) {
			// A spiral: wedges, each clipped to what's filled.
			for (const piece of spiralPieces(paint, box, hue)) {
				items.push({
					path: piece.path,
					matrix: IDENTITY,
					clip: path,
					fill: { paint: piece.paint, hasSeam: false },
				});
			}

			return;
		}

		const pattern = patternOf(paint, box, hue);

		if (!pattern) {
			items.push({
				path,
				matrix: IDENTITY,
				fill: { paint: resolvePaint(paint, box, hue), hasSeam },
			});

			return;
		}

		if (pattern.backgroundColor) {
			items.push({
				path,
				matrix: IDENTITY,
				fill: { paint: { kind: "solid", color: pattern.backgroundColor }, hasSeam },
			});
		}

		const color: TResolvedPaint = { kind: "solid", color: pattern.color };
		items.push(
			pattern.lineWidth === null
				? {
						path: pattern.path,
						matrix: IDENTITY,
						clip: path,
						fill: { paint: color, hasSeam: false },
					}
				: {
						path: pattern.path,
						matrix: IDENTITY,
						clip: path,
						stroke: {
							paint: color,
							width: pattern.lineWidth,
							cap: "butt",
							join: "miter",
							dash: null,
							dashOffset: 0,
						},
					},
		);
	};

	// Surfaces. Those that share the shape's own fill are drawn as one when the fill doesn't
	// depend on which surface it's in: one path instead of hundreds, and no seams between them.
	let together: TPath = [];
	const sharesOneBox = shape.fill !== null && spanOfPaint(shape.fill) === "shape";
	// Facets shade the shape's own fill, a plain colour, on each surface by where it lies; a
	// surface with a fill of its own keeps it.
	const facetColors =
		shape.facets.enabled && shape.fill?.kind === "solid"
			? facetColorsOf(shape.fill.color, surfaces, index, shapeBox, shape.facets, facetLights)
			: null;
	// With detail, the light is worked out in pieces finer than the surfaces.
	const facetPieces =
		facetColors && shape.fill?.kind === "solid" && shape.facets.detail > 0
			? facetPiecesOf(
					shape.fill.color,
					surfaces.filter((surface) => !(surface.key in shape.surfaces)),
					index,
					shapeBox,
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
				surface.boundary.flatMap((half) => {
					const edge = index.edgeById.get(half.edgeId);

					return edge ? spotsOfEdge(edge) : [];
				}),
			)
		) {
			continue;
		}

		if (paint.kind === "edge") {
			// The last colour, then a piece for each side running in from it, all clipped to the surface.
			const polygons = polygonsOfSurface(surface, index);
			const path = pathOfSurface(surface, index);
			const { base, basePath, pieces } = edgePieces(
				paint,
				polygons,
				(point) => isInsidePolygons(polygons, point),
				hue,
			);

			if (basePath) {
				items.push({
					path: basePath,
					matrix: IDENTITY,
					clip: path,
					fill: { paint: { kind: "solid", color: base }, hasSeam: false },
				});
			} else {
				fillWith({ kind: "solid", color: base }, path, shapeBox);
			}

			for (const piece of pieces) {
				items.push({
					path: piece.path,
					matrix: IDENTITY,
					clip: path,
					fill: { paint: piece.paint, hasSeam: false },
				});
			}

			continue;
		}

		if (isGradient(paint) && paint.perSurface) {
			// One colour for the whole surface: the gradient's, across the shape, at its middle.
			const [outline] = polygonsOfSurface(surface, index);
			let x = 0;
			let y = 0;

			for (const corner of outline) {
				x += corner[0] / outline.length;
				y += corner[1] / outline.length;
			}

			const stray = (hashToUnit(surface.key) - 0.5) * paint.perSurface.variation;
			fillWith(
				{ kind: "solid", color: colorOfGradientAt(paint, shapeBox, [x, y], 0, stray) },
				pathOfSurface(surface, index),
				shapeBox,
			);
			continue;
		}

		const pieces = hasOwn ? undefined : facetPieces?.get(surface.key);

		if (pieces) {
			for (const piece of pieces) {
				// The pieces of one surface lie side by side whatever the shape's surfaces do.
				fillWith({ kind: "solid", color: piece.color }, polygonPath(piece.outline), shapeBox, true);
			}

			continue;
		}

		const path = pathOfSurface(surface, index);

		if (!hasOwn && sharesOneBox && facetColor === undefined) {
			together.push(...path);
			continue;
		}

		const box =
			spanOfPaint(paint) === "shape" ? shapeBox : unionOf(polygonsOfSurface(surface, index));
		fillWith(paint, path, box);
	}

	if (together.length > 0 && shape.fill) {
		// Under the surfaces with fills of their own, as the shape's fill is the base coat.
		const first = items.length;
		fillWith(shape.fill, together, shapeBox);
		items.unshift(...items.splice(first));
	}

	// A pixel picture, over the fill (which shows where nothing's painted) and under the lines.
	if (shape.pixels) {
		const picture = pictureOf(shape.pixels, pixelFrameId);
		items.push({
			path: topology.surfaces.flatMap((surface) => pathOfSurface(surface, index)),
			matrix: IDENTITY,
			fill: {
				paint: {
					kind: "pixels",
					picture:
						hue === 0 ? picture : recoloredPicture(picture, hue, (color) => tint(color, hue)),
					x: shapeBox.minX,
					y: shapeBox.minY,
					width: shapeBox.maxX - shapeBox.minX,
					height: shapeBox.maxY - shapeBox.minY,
					isWhole: isPlainBox(shape, index, shapeBox),
				},
				hasSeam: false,
			},
		});
	}

	// Strokes: the shape's own, then edges with a colour or width of their own.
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
					: resolvePaint(stroke.paint, shapeBox, hue),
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
				paint: resolvePaint(stroke.paint, shapeBox, hue),
				width: stroke.width,
				cap: stroke.cap,
				join: stroke.join,
				dash: null,
				dashOffset: 0,
			},
		});
	} else if (stroke.enabled && stroke.trimEnd > stroke.trimStart) {
		const styles = new Map<string, TEdge[]>();
		// Lines outside the reach can be left out only where nothing measures along the whole
		// line (a trim, dashes, a width that changes).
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

			if (cullsLines && isEdgeOutside(edge, (edge.width ?? stroke.width) / 2)) {
				continue;
			}

			const key = `${edge.color ?? ""}|${edge.width ?? ""}`;
			addTo(styles, key, edge);
		}

		const groups = [...styles.values()].map((edges) => ({ edges, chains: chainsOf(edges, index) }));
		const isTrimmed = stroke.trimStart > 0 || stroke.trimEnd < 1;

		if (isTrimmed) {
			// The trim runs along the whole shape, one line after another: each group of edges
			// keeps the part of the visible stretch that falls on its own lines.
			const lengthOf = (chains: IChain[]) =>
				chains.reduce(
					(sum, chain) => sum + chain.curves.reduce((part, curve) => part + curveLength(curve), 0),
					0,
				);
			const lengths = groups.map((group) => lengthOf(group.chains));
			const total = lengths.reduce((sum, value) => sum + value, 0);
			let travelled = 0;
			groups.forEach((group, i) => {
				const from = stroke.trimStart * total - travelled;
				const to = stroke.trimEnd * total - travelled;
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
						: resolvePaint(stroke.paint, shapeBox, hue),
					width,
					cap: stroke.cap,
					join: stroke.join,
					dash: stroke.dashLength > 0 ? [stroke.dashLength, dashGap] : null,
					dashOffset: stroke.dashOffset,
				},
			});
		}
	}

	// Dots on points.
	const dots = shape.dots;

	if (dots.enabled && dots.size > 0) {
		const degree = new Map<string, number>();

		for (const edge of shape.edges) {
			degree.set(edge.a, (degree.get(edge.a) ?? 0) + 1);
			degree.set(edge.b, (degree.get(edge.b) ?? 0) + 1);
		}

		const spots: number[] = [];
		const stretch =
			dots.shape === "pill"
				? (dots.stretch ?? PILL_STRETCH)
				: dots.shape === "square"
					? dots.stretch
					: undefined;
		const height = dots.size * (stretch ?? 1);

		for (const point of shape.points) {
			const shows =
				dots.placement === "everyPoint" ||
				(dots.placement === "markedPoints" && point.isDot) ||
				(dots.placement === "lineEnds" && (degree.get(point.id) ?? 0) <= 1);

			if (shows && !isOutside([[point.x, point.y]], Math.max(dots.size, height))) {
				spots.push(point.x, point.y);
			}
		}

		if (spots.length > 0) {
			const outline =
				dots.shape === "ring"
					? "circle"
					: dots.shape === "character"
						? characterMark(dots.character ?? "*", dots.isBold, dots.face)
						: dots.shape;
			const places = Float64Array.from(spots);
			const path: TPath = [
				stretch !== undefined
					? ["D", outline, dots.size, places, height]
					: ["D", outline, dots.size, places],
			];
			const paint: TResolvedPaint = {
				kind: "solid",
				color: tint(dots.color ?? mainColorOf(stroke.paint), hue),
			};
			const outlined = dots.shape === "ring" || dots.shape === "cross";
			items.push(
				outlined
					? {
							path,
							matrix: IDENTITY,
							stroke: {
								paint,
								width: Math.max(dots.size * 0.22, 0.5),
								cap: "round",
								join: "round",
								dash: null,
								dashOffset: 0,
							},
						}
					: { path, matrix: IDENTITY, fill: { paint, hasSeam: false, isNonzero: true } },
			);
		}
	}

	return items;
};

/** The background's pattern as lines or dots across the whole artboard. */
export const patternPath = (background: TBackground, width: number, height: number): TPath => {
	const size = Math.max(background.patternSize, 2);
	const path: TPath = [];

	switch (background.pattern) {
		case "none":
			break;
		case "grid":
			for (let x = 0; x <= width; x += size) {
				path.push(["M", x, 0], ["L", x, height]);
			}

			for (let y = 0; y <= height; y += size) {
				path.push(["M", 0, y], ["L", width, y]);
			}

			break;
		case "dots":
			for (let x = size / 2; x <= width; x += size) {
				for (let y = size / 2; y <= height; y += size) {
					path.push(["O", x, y, Math.max(background.patternLineWidth, 0.3)]);
				}
			}

			break;
		case "hexagons": {
			// Pointy-top hexagons, `size` across their flats; each draws three of its six sides
			// and its neighbours draw the rest.
			const radius = size / Math.sqrt(3);
			const rowHeight = radius * 1.5;

			for (let row = -1; row * rowHeight <= height + radius; row++) {
				const shift = row % 2 === 0 ? 0 : size / 2;

				for (let x = -size + shift; x <= width + size; x += size) {
					const y = row * rowHeight;
					path.push(
						["M", x - size / 2, y + radius / 2],
						["L", x - size / 2, y - radius / 2],
						["L", x, y - radius],
						["L", x + size / 2, y - radius / 2],
					);
				}
			}

			break;
		}
		case "triangles": {
			const rowHeight = (size * Math.sqrt(3)) / 2;

			for (let y = 0; y <= height; y += rowHeight) {
				path.push(["M", 0, y], ["L", width, y]);
			}

			const slant = height / Math.sqrt(3);

			for (let x = -slant - size; x <= width + slant + size; x += size) {
				path.push(["M", x, 0], ["L", x + slant, height]);
				path.push(["M", x, 0], ["L", x - slant, height]);
			}

			break;
		}
	}

	return path;
};
