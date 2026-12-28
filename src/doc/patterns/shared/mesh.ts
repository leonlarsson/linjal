import {
	crossingOfCells,
	edgeIdsOfSurfaceKey,
	freshTopologyOf,
	surfaceKeyOf,
} from "#/doc/geometry/topology";
import { colorOfGradientAt, type TGradientPaint } from "#/doc/look/paint";
import { newShapeOf } from "#/doc/makers";
import { FacetsSchema } from "#/doc/schema/look";
import type { TPaint } from "#/doc/schema/paint";
import type { TShape } from "#/doc/schema/shape";
import { shade } from "#/lib/color";
import { seededRandom, type TVec } from "#/lib/math";

import { patternLineColor } from "../lines";
import type { TPattern } from "../patternSchema";
import type { IMesh } from "../tilings/tilings";

import { patternStrokeOf } from "./marks";
import {
	atShareOf,
	cornersOf,
	middleOf,
	NO_STROKE,
	numberedIds,
	outlinesParts,
	sharesOf,
} from "./parts";
import { colorAcross, withWholeDashes } from "./repeats";
import type { IWrap } from "./wrap";

/** How far each cell of a mesh strays along its gradient, so neighbours differ a little. */
const CELL_VARIATION = 0.16;

/**
 * The gradient a mesh's colours are laid by, as a fill: each colour's stop in the middle of its
 * share of the way (even, unless shares say), along the angle, out from the middle, round it,
 * or round and outward at once.
 */
const gradientOf = (options: TPattern): TPaint => {
	const { box, colors, center } = options;
	const evenly = (list: string[]) =>
		(list.length === 1 ? [list[0], list[0]] : list).map((color, i, all) => ({
			offset: i / (all.length - 1),
			color,
		}));
	const byShares = (list: string[]) => {
		if (list.length === 1) {
			return evenly(list);
		}

		const shares = sharesOf(options);
		const middles = shares.map(
			(share, i) => shares.slice(0, i).reduce((sum, one) => sum + one, 0) + share / 2,
		);
		const [first, last] = [middles[0], middles[middles.length - 1]];

		return list.map((color, i) => ({
			offset: last > first ? (middles[i] - first) / (last - first) : i / (list.length - 1),
			color,
		}));
	};
	const common = { span: "shape", perSurface: { variation: CELL_VARIATION } } as const;
	const width = box.maxX - box.minX;
	const height = box.maxY - box.minY;
	// Out to the farthest corner from the middle, as a share of the longer side.
	const middle = atShareOf(box, center);
	const toCorners =
		Math.max(
			...cornersOf(box).map((corner) => Math.hypot(corner[0] - middle[0], corner[1] - middle[1])),
		) / Math.max(width, height);

	switch (options.gradientShape) {
		case "radial":
			return {
				kind: "radial",
				stops: byShares(colors),
				gradientCenter: center,
				gradientRadius: toCorners,
				...common,
			};
		case "conic":
			return {
				kind: "conic",
				stops: byShares(colors),
				gradientCenter: center,
				gradientAngle: options.angle,
				gradientTurns: 0,
				gradientRadius: toCorners,
				...common,
			};
		case "spiral":
			return {
				kind: "conic",
				// There and back through the colours, so the coil has no seam.
				stops: evenly([...colors, ...colors.slice(0, -1).reverse()]),
				gradientCenter: center,
				gradientAngle: options.angle,
				gradientTurns: 2,
				gradientRadius: toCorners,
				...common,
			};
		default:
			return {
				kind: "linear",
				stops: byShares(colors),
				// Stripes run along the angle, so their colours run across it.
				gradientAngle: options.angle + (options.kind === "stripes" ? 90 : 0),
				...common,
			};
	}
};

/** The stroke that draws the lines between a mesh's cells, or round a pattern's shapes. */
export const lineStrokeOf = (options: TPattern) =>
	patternStrokeOf(options, { kind: "solid", color: patternLineColor(options) });

/** The sides of every copy of a cell together, by the cell's number. */
const sidesOfCopies = (edgesOfCells: string[][], cellOf: number[]) => {
	const sides: string[][] = [];
	edgesOfCells.forEach((ids, i) => {
		sides[cellOf[i]] = [...(sides[cellOf[i]] ?? []), ...ids];
	});

	return sides;
};

/**
 * A colour for each cell, so many colours to deal from, with no two cells that share a side
 * alike where that can be helped: each takes one at random from those its neighbours so far
 * haven't.
 */
const neighbourlyTiles = (
	sidesOfCells: string[][],
	colorCount: number,
	seed: number,
	cellOf?: number[],
) => {
	const random = seededRandom(seed * 7919 + 29);
	// On a tile that repeats, a cell has the neighbours of all its copies.
	const edgesOfCells = cellOf ? sidesOfCopies(sidesOfCells, cellOf) : sidesOfCells;
	const cellsOfEdge = new Map<string, number[]>();
	edgesOfCells.forEach((ids, cell) => {
		for (const id of ids) {
			cellsOfEdge.set(id, [...(cellsOfEdge.get(id) ?? []), cell]);
		}
	});
	const tiles = new Array<number>(edgesOfCells.length).fill(-1);
	edgesOfCells.forEach((ids, cell) => {
		const near = new Set<number>();

		for (const id of ids) {
			for (const other of cellsOfEdge.get(id) ?? []) {
				if (other !== cell && tiles[other] >= 0) {
					near.add(tiles[other]);
				}
			}
		}

		const free = Array.from({ length: colorCount }, (_, k) => k).filter((k) => !near.has(k));
		tiles[cell] =
			free.length > 0
				? free[Math.floor(random() * free.length)]
				: Math.floor(random() * colorCount);
	});

	return cellOf ? cellOf.map((cell) => tiles[cell]) : tiles;
};

/** The first copy of each numbered cell. */
const firstCopiesOf = (cellOf: number[]) => {
	const first: number[] = [];
	cellOf.forEach((cell, i) => {
		first[cell] ??= i;
	});

	return first;
};

/** The middle of a cell's corners. */
const middleOfCell = (cell: TVec[]): TVec => [
	cell.reduce((sum, at) => sum + at[0], 0) / cell.length,
	cell.reduce((sum, at) => sum + at[1], 0) / cell.length,
];

/**
 * The surfaces a mesh's shape really has, each with the cell it's part of: the one it shares the
 * most sides with, for its share of that cell's sides.
 */
const cellsOfSurfaces = (
	shape: TShape,
	edgesOfCells: string[][],
): { key: string; cell: number }[] => {
	const cellsOfEdge = new Map<string, number[]>();
	edgesOfCells.forEach((ids, cell) => {
		for (const id of new Set(ids)) {
			cellsOfEdge.set(id, [...(cellsOfEdge.get(id) ?? []), cell]);
		}
	});

	return freshTopologyOf(shape).surfaces.flatMap(({ key }) => {
		const shared = new Map<number, number>();
		const sides = edgeIdsOfSurfaceKey(key);

		for (const id of sides) {
			for (const cell of cellsOfEdge.get(id) ?? []) {
				shared.set(cell, (shared.get(cell) ?? 0) + 1);
			}
		}

		// Two cells can both have every side of a sliver between them: the smaller one is it.
		const [best] = [...shared].sort(
			([a, sharesA], [b, sharesB]) =>
				sharesB - sharesA || edgesOfCells[a].length - edgesOfCells[b].length,
		);

		return best ? [{ key, cell: best[0] }] : [];
	});
};

/**
 * One shape from a mesh's cells, each cell a surface: coloured by facets, by a gradient fill
 * that's flat on each surface, by colours dealt at random, or by each cell's place in the
 * tiling. A mesh with shades has them drawn into each cell's own fill.
 */
export const meshShape = (name: string, mesh: IMesh, options: TPattern, wrap?: IWrap): TShape => {
	const { box, colors, coloring, hasLines } = options;
	// Ids the same every time these settings are made, since a surface is named by its edges'
	// ids and Facets strays each surface by its name: thrown ids shaded the same pattern anew
	// each time it was made (a link opened twice, a slider stepped back and forth). The seed is
	// in them so another throw strays its cells otherwise too.
	const { points, edges, edgesOfCells, touchesItself } = outlinesParts(
		mesh.cells,
		numberedIds(`${options.seed.toString(36)}_`),
	);
	const crossing = mesh.canFold ? crossingOfCells(edges, mesh.cells, edgesOfCells) : undefined;
	const shape = newShapeOf({
		name,
		points,
		edges,
		origin: middleOf(box),
		fill: { kind: "solid", color: colors[0] },
		stroke: hasLines ? withWholeDashes(lineStrokeOf(options), mesh.lineLength) : NO_STROKE,
		// A very irregular mesh can fold a cell over the next: both are still drawn.
		...(crossing && { crossing }),
	} as Partial<TShape>);

	if (coloring === "facets" && !wrap) {
		shape.facets = FacetsSchema.parse({ enabled: true, lightAngle: -60, contrast: 0.5 });

		return shape;
	}

	// A cell's surface is named by its edges. Where an outline touches itself that name can be of
	// no surface, and the cell would be left the shape's own fill (a ray of Vortex, for a frame).
	const surfaces =
		touchesItself && !crossing
			? cellsOfSurfaces(shape, edgesOfCells)
			: edgesOfCells.map((ids, cell) => ({ key: surfaceKeyOf(ids), cell }));
	const { cellOf } = mesh;
	const colorCells = (colorOf: (cell: number) => string | null) => {
		// Copies of one cell take its color, dealt once each in the order of the tile's own cells.
		const own = cellOf && firstCopiesOf(cellOf).map((cell) => colorOf(cell));
		const cellColors = mesh.cells.map((_, cell) => (own ? own[cellOf[cell]] : colorOf(cell)));

		for (const { key, cell } of surfaces) {
			const color = cellColors[cell];

			if (color) {
				shape.surfaces[key] = { kind: "solid", color };
			}
		}
	};
	// How much lighter or darker a cell is drawn, by its tiling's shades and the strength chosen.
	const shaded = (color: string, cell: number) => {
		const amount = (mesh.shades?.[cell] ?? 0) * options.shadeStrength;

		return amount === 0 ? color : shade(color, amount);
	};

	if (wrap && cellOf && (coloring === "gradient" || coloring === "facets")) {
		// Colors that come round with the tile, which no one fill does: each cell has its own.
		const gradient = gradientOf({ ...options, gradientShape: "linear" }) as TGradientPaint;
		const colorOf = colorAcross(options, wrap, gradient.stops, CELL_VARIATION);
		colorCells((cell) =>
			shaded(
				colorOf(cellOf[cell], mesh.middles?.[cellOf[cell]] ?? middleOfCell(mesh.cells[cell])),
				cell,
			),
		);

		return shape;
	}

	if (coloring === "gradient") {
		// The shape's own fill, flat on each surface: it stays a gradient to change afterwards.
		shape.fill = gradientOf(options);

		if (mesh.shades) {
			const fill = shape.fill as TGradientPaint;
			colorCells((cell) =>
				mesh.shades?.[cell]
					? shaded(colorOfGradientAt(fill, box, middleOfCell(mesh.cells[cell])), cell)
					: null,
			);
		}

		return shape;
	}

	if (coloring === "tiled") {
		const tiles =
			mesh.tilesOf?.(colors.length) ??
			neighbourlyTiles(edgesOfCells, colors.length, options.seed, cellOf);
		colorCells((cell) => colors[tiles[cell] % colors.length]);

		return shape;
	}

	// Mixed: each cell is dealt one of the colours, each as often as its share says.
	const random = seededRandom(options.seed * 7919 + 13);
	const shares = sharesOf(options);
	const dealt = () => {
		let left = random();
		const found = shares.findIndex((share) => {
			left -= share;

			return left < 0;
		});

		// Past the end only by rounding: the last colour that has a share.
		return found >= 0
			? found
			: shares.length - 1 - [...shares].reverse().findIndex((one) => one > 0);
	};
	colorCells((cell) => shaded(colors[dealt()], cell));

	return shape;
};
