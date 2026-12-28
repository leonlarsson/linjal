import { surfaceKeyOf } from "#/doc/geometry/topology/findSurfaces";
import { newShapeOf } from "#/doc/makers";
import { type TDotShape } from "#/doc/schema/look";
import { type TEdge, type TPoint, type TShape } from "#/doc/schema/shape";
import { contrastOf } from "#/lib/color";
import { clamp, type TVec } from "#/lib/math";

import { NO_STROKE, numberedIds } from "../shared/outlinesShape";

import { type ILoop } from "./iconLoops";

/** The finest a Poster is laid out, as a share of its shorter side. */
export const FINEST_POSTER = 0.03;

export interface IRect {
	x: number;
	y: number;
	width: number;
	height: number;
}

export type TLevel = 0 | 0.25 | 0.5 | 1 | 2 | 3 | 4;

export const makeSheet = () => {
	const fills = new Map<string, ILoop[]>();
	const lines = new Map<string, { spots: TVec[]; isClosed: boolean }[]>();
	const dots = new Map<string, TVec[]>();
	const addTo = <T>(map: Map<string, T[]>, key: string, items: T[]) => {
		const known = map.get(key);

		if (known) {
			for (const item of items) {
				known.push(item);
			}
		} else {
			map.set(key, [...items]);
		}
	};
	const sizeKey = (size: number) => size.toFixed(2);

	return {
		fill: (level: TLevel, color: string, loops: ILoop[]) =>
			addTo(fills, `${level}|${color}`, loops),
		line: (level: TLevel, color: string, width: number, runs: TVec[][], isClosed = false) =>
			addTo(
				lines,
				`${level}|${color}|${sizeKey(width)}`,
				runs.map((spots) => ({ spots, isClosed })),
			),
		dot: (level: TLevel, color: string, shape: TDotShape, size: number, places: TVec[]) =>
			addTo(dots, `${level}|${color}|${shape}|${sizeKey(size)}`, places),
		shapes: (groupId: string, origin: TVec): TShape[] => {
			const idOf = numberedIds("c");
			const pointOf = ([x, y]: TVec): TPoint => ({
				id: idOf(),
				// Never a minus zero, which a file gives back as another number.
				x: x + 0,
				y: y + 0,
				isDot: false,
				cornerRadius: null,
			});
			const edgeOf = (a: TPoint, b: TPoint, out?: TVec, into?: TVec): TEdge => ({
				id: idOf(),
				a: a.id,
				b: b.id,
				handleA: out ? [out[0] + 0, out[1] + 0] : null,
				handleB: into ? [into[0] + 0, into[1] + 0] : null,
				color: null,
				width: null,
				isHidden: false,
			});
			const made: { level: number; order: number; shape: TShape }[] = [];

			for (const [key, loops] of fills) {
				const [level, color] = key.split("|");
				const points: TPoint[] = [];
				const edges: TEdge[] = [];
				const surfaces: TShape["surfaces"] = {};

				for (const { nodes, isHole } of loops) {
					const corners = nodes.map(({ at }) => pointOf(at));
					const sides = corners.map((point, i) => {
						const next = (i + 1) % corners.length;

						return edgeOf(point, corners[next], nodes[i].out, nodes[next].into);
					});

					for (const point of corners) {
						points.push(point);
					}

					for (const side of sides) {
						edges.push(side);
					}

					if (isHole) {
						surfaces[surfaceKeyOf(sides.map((side) => side.id))] = null;
					}
				}

				made.push({
					level: Number(level),
					order: 0,
					shape: newShapeOf({
						name: Number(level) === 0 || Number(level) === 0.5 ? "Plates" : "Marks",
						groupId,
						points,
						edges,
						surfaces,
						origin,
						fill: { kind: "solid", color },
						stroke: NO_STROKE,
					} as unknown as Partial<TShape>),
				});
			}

			for (const [key, runs] of lines) {
				const [level, color, width] = key.split("|");
				const points: TPoint[] = [];
				const edges: TEdge[] = [];

				for (const { spots, isClosed } of runs) {
					const corners = spots.map(pointOf);
					corners.forEach((point, i) => {
						points.push(point);

						if (i > 0) {
							edges.push(edgeOf(corners[i - 1], point));
						}
					});

					if (isClosed) {
						edges.push(edgeOf(corners[corners.length - 1], corners[0]));
					}
				}

				made.push({
					level: Number(level),
					order: 1,
					shape: newShapeOf({
						name: "Lines",
						groupId,
						points,
						edges,
						origin,
						fill: null,
						stroke: {
							enabled: true,
							width: Number(width),
							cap: "butt",
							join: "miter",
							paint: { kind: "solid", color },
						},
					} as unknown as Partial<TShape>),
				});
			}

			for (const [key, places] of dots) {
				const [level, color, shape, size] = key.split("|");
				made.push({
					level: Number(level),
					order: 2,
					shape: newShapeOf({
						name: "Dots",
						groupId,
						points: places.map(pointOf),
						edges: [],
						origin,
						fill: null,
						stroke: NO_STROKE,
						dots: {
							enabled: true,
							placement: "everyPoint",
							shape,
							size: clamp(Number(size), 0.5, 200),
							color,
						},
					} as unknown as Partial<TShape>),
				});
			}

			return made
				.sort((one, other) => one.level - other.level || one.order - other.order)
				.map(({ shape }) => shape);
		},
	};
};

export type TSheet = ReturnType<typeof makeSheet>;

export const doOverlap = (one: IRect, other: IRect) =>
	one.x < other.x + other.width &&
	other.x < one.x + one.width &&
	one.y < other.y + other.height &&
	other.y < one.y + one.height;

export const inksOn = (ground: string, colors: string[]) => {
	const others = colors.filter((color) => color !== ground);

	if (others.length === 0) {
		return { ink: ground, accents: [ground] };
	}

	const ink = others.reduce((best, color) =>
		contrastOf(color, ground) > contrastOf(best, ground) ? color : best,
	);
	const accents = others.filter((color) => color !== ink && contrastOf(color, ground) > 1.7);

	return { ink, accents: accents.length > 0 ? accents : [ink] };
};

/**
 * One of a list by a share of the way through it, or the next after it that fits.
 * Something that stops fitting then changes only what had it.
 */
export const dealtOf = <T>(list: readonly T[], share: number, fits: (one: T) => boolean) => {
	const first = Math.min(Math.floor(share * list.length), list.length - 1);

	return list.map((_, i) => list[(first + i) % list.length]).find(fits);
};

export const inkAcross = (grounds: string[], colors: string[]) => {
	const worst = (color: string) => Math.min(...grounds.map((one) => contrastOf(color, one)));
	const ink = colors.reduce((best, color) => (worst(color) > worst(best) ? color : best));

	return { ink, worst: worst(ink) };
};

export const inset = ({ x, y, width, height }: IRect, by: number): IRect => ({
	x: x + by,
	y: y + by,
	width: Math.max(width - by * 2, 1),
	height: Math.max(height - by * 2, 1),
});
