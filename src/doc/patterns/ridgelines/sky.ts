import { combineShapes } from "#/doc/geometry/boolean";
import { edgeIdsOfSurfaceKey, freshTopologyOf, surfaceKeyOf } from "#/doc/geometry/topology";
import { newShapeOf } from "#/doc/makers";
import type { TPaint } from "#/doc/schema/paint";
import type { TEdge, TPoint, TShape } from "#/doc/schema/shape";
import { mixColors, withAlpha } from "#/lib/color";
import { clamp, hundredths, lerp, mod, smoothstep, TAU, type TVec } from "#/lib/math";

import type { TPattern } from "../patternSchema";
import { patternStrokeOf } from "../shared/marks";
import {
	alikeness,
	backdropOf,
	circlesOf,
	markColorsOf,
	NO_STROKE,
	numberedIds,
	rampOf,
} from "../shared/parts";

import { edgeOf, pointOf } from "./net";
import { type IHole, type IOrb, type TOutline } from "./ridgelineParts";

/** Whether the ground is lit towards the horizon: only one that runs from edge to edge has one. */
export const hasSkyLight = ({ ridgelines: land }: TPattern) =>
	land.skyLight > 0 && land.roomBeside < 0.005 && land.roomAbove > 0;

/** The ground's color at the horizon. */
export const horizonOf = (options: TPattern) => {
	const marks = markColorsOf(options.colors);

	return hasSkyLight(options)
		? mixColors(
				options.colors[0],
				rampOf(marks, options.ridgelines.skyLight * 0.5),
				options.ridgelines.skyLight,
			)
		: options.colors[0];
};

/** The ground, lit up towards the horizon when asked. */
export const skyOf = (options: TPattern, groupId: string): TShape => {
	const { colors, ridgelines: land } = options;
	const backdrop = backdropOf(options, groupId);

	if (!hasSkyLight(options)) {
		return backdrop;
	}

	return {
		...backdrop,
		fill: {
			kind: "linear",
			gradientAngle: 90,
			gradientLine: [
				[0, 0],
				[0, Math.min(land.roomAbove * 1.05, 1)],
			],
			span: "shape",
			perSurface: null,
			stops: [
				{ offset: 0, color: colors[0] },
				{ offset: 0.55, color: mixColors(colors[0], markColorsOf(colors)[0], land.skyLight * 0.6) },
				{ offset: 1, color: horizonOf(options) },
			],
		},
	};
};

/** How far the lit air round an orb reaches, in times the orb's own reach. */
const HALO_REACH = 3.4;

/** The orbs behind the land and the air round each, the farthest first. */
export const orbsOf = (options: TPattern): TShape[] => {
	const { box, colors, ridgelines: land } = options;
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const orbs = land.orbs.map(
		(orb, i): IOrb => ({
			orb,
			at: [box.minX + orb.x * width, box.minY + orb.y * height],
			radius: (orb.size * Math.min(width, height)) / 2,
			color: rampOf(markColorsOf(colors), orb.tone),
			place: i + 1,
		}),
	);
	const shades = shadesOf(orbs);

	return orbs.flatMap((one, i) => {
		const holes = orbs.slice(i + 1).flatMap((nearer) => holeOf(options, one, nearer));
		const shown = { ...one, color: mixColors(one.color, colors[0], shades[i]) };

		return [...haloOf(one), ...layersOf(options, shown, holes)];
	});
};

/**
 * An orb behind others that are partly seen through: once for each strength it shows at, faintest
 * first, each without the holes it shows less in. A fainter one goes on under the stronger, so
 * there's no seam between them, and where two holes meet it shows as in the one that hides more.
 */
const layersOf = (options: TPattern, orb: IOrb, holes: IHole[]): TShape[] => {
	const partly = holes.map(({ shows }) => shows).filter((shows) => shows > 0 && shows < 1);
	const strengths = [...new Set(partly)].sort((a, b) => a - b);

	return [...strengths, 1].map((strength, i, all) =>
		orbOf(
			options,
			orb,
			holes.filter(({ shows }) => shows < strength),
			{ until: strength, from: all[i - 1] ?? 0 },
		),
	);
};

/** How strong a layer is that brings what's under it, seen at `from`, up to `until`. */
const layerStrength = ({ until, from }: { until: number; from: number }, alpha = 1) =>
	alpha * from >= 1 ? 1 : 1 - (1 - alpha * until) / (1 - alpha * from);

/** How far into each other two of them are, in px: below 0 they're that far apart. */
const overlapOf = (one: IOrb, other: IOrb) =>
	one.radius + other.radius - Math.hypot(one.at[0] - other.at[0], one.at[1] - other.at[1]);

/** How much of the sky's color the farther of two of one color takes on at the most. */
const MOST_SHADE = 0.36;

/**
 * How far towards the sky's color each of them goes, as things do that are far off, so a nearer
 * one of its color is seen in front of it with no line round it. It's one step off the shades of
 * those it stands behind, up or down, not a step past them all: or a row of them, each behind the
 * next, would fade to nothing. It goes by how far they're into each other, so nothing jumps when
 * two that move meet.
 */
const shadesOf = (orbs: IOrb[]): number[] => {
	const shades = orbs.map(() => 0);

	for (let i = orbs.length - 2; i >= 0; i--) {
		const one = orbs[i];
		const before = orbs.flatMap((nearer, k) => {
			const { style, separation, fillOpacity } = nearer.orb;
			// A ring or lines stand on what's behind them only as far as it's seen through them.
			const stands = style === "full" || style === "fading" ? 1 : 1 - fillOpacity;
			const overlap = overlapOf(one, nearer) / Math.min(one.radius, nearer.radius);

			if (k <= i || stands === 0 || overlap <= 0) {
				return [];
			}

			const weight = alikeness(one.color, nearer.color) * smoothstep(0, 0.2, overlap) * stands;

			return [{ shade: shades[k], weight, separation }];
		});
		before.sort((a, b) => a.shade - b.shade);
		shades[i] = before.reduce((shade, { shade: taken, weight, separation }) => {
			const step = separation * MOST_SHADE;
			const isTooLike = 1 - smoothstep(step * 0.5, step * 0.9 + 1e-6, Math.abs(shade - taken));
			// With next to no separation it takes the nearer one's very shade, and they melt together.
			const pull = Math.max(isTooLike, 1 - smoothstep(0, 0.2, separation)) * weight;

			return lerp(shade, Math.min(taken + step, 0.8), pull);
		}, 0);
	}

	return shades;
};

/**
 * How far in under a nearer one's edge what it hides still goes, in px, so no sky shows between:
 * farther under one that fades, whose edge lets the most through where it's drawn small.
 */
const UNDER_EDGE = { full: 0.4, fading: 1.2 };

/**
 * What a nearer orb takes out of one behind it: all it covers, and round a ring or lines, whose
 * edge is none, a gap as well. What's filled hides what's filled behind it by itself.
 */
const holeOf = ({ box, lineWidth }: TPattern, behind: IOrb, nearer: IOrb): IHole[] => {
	const { style, separation, fillOpacity } = nearer.orb;
	const shows = style === "full" ? 0 : 1 - fillOpacity;
	const isBehindLined = behind.orb.style === "ring" || behind.orb.style === "lines";

	if (style === "full" && !isBehindLined) {
		return [];
	}

	const shorter = Math.min(box.maxX - box.minX, box.maxY - box.minY);
	const hair = shorter * 0.007 * alikeness(behind.color, nearer.color);
	const gap = Math.min(Math.max(hair, lineWidth * 1.4), nearer.radius * 0.12);
	const out =
		style === "ring" || style === "lines"
			? gap * separation * 2
			: -Math.min(UNDER_EDGE[style], nearer.radius * 0.04);

	return overlapOf(behind, nearer) + out <= 0 || shows === 1
		? []
		: [{ at: nearer.at, radius: nearer.radius + out, shows }];
};

/** The air round an orb, lit by it. */
const haloOf = ({ orb, at, radius, color, place }: IOrb): TShape[] =>
	orb.halo > 0
		? [
				newShapeOf({
					name: `Halo ${place}`,
					origin: at,
					...circlesOf([{ at, radius: radius * HALO_REACH }]),
					stroke: NO_STROKE,
					fill: {
						kind: "radial",
						gradientCenter: [0.5, 0.5],
						gradientRadius: 0.5,
						span: "shape",
						perSurface: null,
						// Quick to fade at first, then slowly to nothing, as light does in haze.
						stops: Array.from({ length: 9 }, (_, i) => ({
							offset: i / 8,
							color: withAlpha(color, orb.halo * 0.62 * (1 - i / 8) ** 2.2),
						})),
					},
				} as Partial<TShape>),
			]
		: [];

/** An orb in its style, without what nearer ones hide of it, as one of its layers. */
const orbOf = (
	{ lineWidth }: TPattern,
	{ orb, at, radius, color, place }: IOrb,
	holes: IHole[],
	layer: { until: number; from: number },
): TShape => {
	const isWhole = layer.until === 1 && layer.from === 0;
	const paint = {
		kind: "solid",
		color: isWhole ? color : withAlpha(color, layerStrength(layer)),
	} as const;
	const isLined = orb.style === "ring" || orb.style === "lines";
	const outline = {
		full: () => diskOf(at, radius, holes),
		fading: () => diskOf(at, radius, holes),
		ring: () => ringOf(at, radius, holes),
		lines: () => chordsOf(at, radius, orb.angle, lineWidth, holes),
	};
	const drawn = outline[orb.style]();
	const isSeen = drawn.edges.length > 0;

	return newShapeOf({
		name: `Sun or moon ${place}${layer.until < 1 ? " seen through" : ""}`,
		origin: at,
		// One that's all behind nearer ones is kept whole and hidden, so none comes and goes in the
		// list as they move.
		...(isSeen ? drawn : circlesOf([{ at, radius }])),
		isHidden: !isSeen,
		fill: isLined
			? null
			: orb.style === "fading"
				? fadingAway(color, { at, radius, angle: orb.angle, layer }, drawn)
				: paint,
		stroke: isLined
			? patternStrokeOf({ lineWidth: lineWidth * 1.4, lineStyle: "solid" }, paint)
			: NO_STROKE,
	} as Partial<TShape>);
};

/** An angle's cosine and sine, exact where it's level or upright. */
const turnOf = (degrees: number): TVec => {
	const angle = (degrees / 360) * TAU;

	return [Math.round(Math.cos(angle) * 1e9) / 1e9, Math.round(Math.sin(angle) * 1e9) / 1e9];
};

/**
 * A color fading to nothing across an orb, from its top to its bottom or turned from there,
 * however much of it nearer ones hide.
 */
const fadingAway = (
	color: string,
	{
		at,
		radius,
		angle,
		layer,
	}: { at: TVec; radius: number; angle: number; layer: { until: number; from: number } },
	{ points, edges }: Pick<TShape, "points" | "edges">,
): TPaint => {
	const placeOf = new Map(points.map(({ id, x, y }): [string, TVec] => [id, [x, y]]));
	/** Where the box the paint is laid across begins and ends each way, as the display list has it. */
	const [across, down] = [0, 1].map((way) => {
		const ends = edges.flatMap(({ a, b, handleA, handleB }) => {
			const [from, to] = [placeOf.get(a)?.[way] ?? 0, placeOf.get(b)?.[way] ?? 0];

			return [from, to, from + (handleA?.[way] ?? 0) / 1.5, to + (handleB?.[way] ?? 0) / 1.5];
		});
		const [start, end] = [Math.min(...ends), Math.max(...ends)];

		return { start, end, shareOf: (place: number) => (place - start) / (end - start || 1) };
	});
	const [cos, sin] = turnOf(angle);
	const isWhole =
		cos === 1 &&
		Math.abs(down.start - at[1] + radius) < 0.01 &&
		Math.abs(down.end - at[1] - radius) < 0.01;
	/** An end of the way it fades, as shares of that box. */
	const endOf = (out: number): TVec =>
		cos === 1
			? [0, down.shareOf(at[1] + out)]
			: [across.shareOf(at[0] - sin * out), down.shareOf(at[1] + cos * out)];

	return {
		kind: "linear",
		gradientAngle: 90,
		...(!isWhole && {
			gradientLine: [endOf(-radius), endOf(radius)],
		}),
		span: "shape",
		perSurface: null,
		stops:
			layer.from === 0
				? [
						{ offset: 0.1, color: withAlpha(color, layer.until) },
						{ offset: 1, color: withAlpha(color, 0) },
					]
				: // Over a fainter layer that fades too, its strength bends on the way down.
					Array.from({ length: 13 }, (_, i) => ({
						offset: 0.1 + (0.9 * i) / 12,
						color: withAlpha(color, layerStrength(layer, 1 - i / 12)),
					})),
	};
};

/** A filled circle with its holes cut out, which is empty when they leave nothing of it. */
const diskOf = (at: TVec, radius: number, holes: IHole[]): TOutline => {
	const circle = (one: Omit<IHole, "shows">) => ({
		...circlesOf([one]),
		surfaces: {},
		fill: { kind: "solid", color: "#000000" } as const,
	});

	if (holes.length === 0) {
		return { ...circlesOf([{ at, radius }]), surfaces: {} };
	}

	const cut = combineShapes([circle({ at, radius }), ...holes.map(circle)], "subtract");

	if (!cut) {
		return { points: [], edges: [], surfaces: {} };
	}

	// Numbered, so a hole's name is the same each time the same settings are made.
	const idOf = numberedIds("o");
	const ids = new Map([...cut.points, ...cut.edges].map(({ id }) => [id, idOf()]));
	const numbered = (id: string) => ids.get(id) ?? id;
	const points = cut.points.map((point) => ({ ...point, id: numbered(point.id) }));
	const edges = cut.edges.map((edge) => ({
		...edge,
		id: numbered(edge.id),
		a: numbered(edge.a),
		b: numbered(edge.b),
	}));
	const filled = new Set(
		cut.filledKeys.map((key) => surfaceKeyOf(edgeIdsOfSurfaceKey(key).map(numbered))),
	);
	const surfaces = freshTopologyOf({ points, edges }).surfaces;

	return {
		points,
		edges,
		surfaces: Object.fromEntries(
			surfaces.filter(({ key }) => !filled.has(key)).map(({ key }) => [key, null]),
		),
	};
};

/** The parts of a way from 0 to `whole` that none of these stretches of it takes. */
const leftOf = (whole: number, taken: [number, number][]): [number, number][] => {
	const left: [number, number][] = [];
	let from = 0;

	for (const [start, end] of [...taken].sort((a, b) => a[0] - b[0])) {
		if (start > from) {
			left.push([from, Math.min(start, whole)]);
		}

		from = Math.max(from, end);
	}

	if (from < whole) {
		left.push([from, whole]);
	}

	return left.filter(([start, end]) => end - start > 1e-6);
};

/** A circle's line, but where the holes are. */
const ringOf = (at: TVec, radius: number, holes: IHole[]): TOutline => {
	const taken = holes.flatMap((hole): [number, number][] => {
		const [dx, dy] = [hole.at[0] - at[0], hole.at[1] - at[1]];
		const apart = Math.hypot(dx, dy);

		if (apart + hole.radius <= radius) {
			// It's inside, and doesn't reach the line.
			return [];
		}

		if (apart + radius <= hole.radius) {
			return [[0, TAU]];
		}

		const wide = Math.acos(
			clamp((radius ** 2 + apart ** 2 - hole.radius ** 2) / (2 * radius * apart), -1, 1),
		);
		const start = mod(Math.atan2(dy, dx) - wide, TAU);
		const end = start + wide * 2;

		return end > TAU
			? [
					[start, TAU],
					[0, end - TAU],
				]
			: [[start, end]];
	});
	const arcs = leftOf(TAU, taken);

	if (arcs.length === 1 && arcs[0][0] === 0 && arcs[0][1] === TAU) {
		return { ...circlesOf([{ at, radius }]), surfaces: {} };
	}

	const idOf = numberedIds("o");
	const points: TPoint[] = [];
	const edges: TEdge[] = [];

	for (const [from, to] of arcs) {
		// No more than a quarter of the circle to a curve.
		const many = Math.max(Math.ceil((to - from) / (TAU / 4) - 1e-9), 1);
		const reach = (4 / 3) * Math.tan((to - from) / many / 4) * radius;
		const spots = Array.from({ length: many + 1 }, (_, i) => {
			const angle = lerp(from, to, i / many);
			const point = pointOf(
				idOf(),
				at[0] + Math.cos(angle) * radius,
				at[1] + Math.sin(angle) * radius,
			);
			points.push(point);

			return { point, along: [-Math.sin(angle) * reach, Math.cos(angle) * reach] };
		});

		for (let i = 0; i < many; i++) {
			const [a, b] = [spots[i], spots[i + 1]];
			edges.push(
				edgeOf(idOf(), a.point.id, b.point.id, {
					handleA: [hundredths(a.along[0]), hundredths(a.along[1])],
					handleB: [hundredths(-b.along[0]), hundredths(-b.along[1])],
				}),
			);
		}
	}

	return { points, edges, surfaces: {} };
};

/** Lines across a circle, level at 0 degrees, evenly down it, cut off where the holes are. */
const chordsOf = (
	at: TVec,
	radius: number,
	angle: number,
	lineWidth: number,
	allHoles: IHole[],
): TOutline => {
	const [cos, sin] = turnOf(angle);
	// They're laid level with the holes turned back round its middle, then turned with them.
	const turned = ([x, y]: TVec, way: 1 | -1): TVec => {
		const [dx, dy] = [x - at[0], y - at[1]];

		return [at[0] + dx * cos - dy * sin * way, at[1] + dx * sin * way + dy * cos];
	};
	const holes =
		cos === 1 ? allHoles : allHoles.map((hole) => ({ ...hole, at: turned(hole.at, -1) }));
	const idOf = numberedIds("d");
	const many = clamp(Math.round((radius * 2) / Math.max(lineWidth * 3.6, radius / 13)), 3, 60);
	const points: TPoint[] = [];
	const edges: TEdge[] = [];

	for (let i = 0; i < many; i++) {
		const down = ((i + 0.5) / many) * 2 - 1;
		const y = at[1] + down * radius;
		const reach = Math.sqrt(1 - down * down) * radius;
		const left = at[0] - reach;
		const taken = holes.flatMap((hole): [number, number][] => {
			const off = Math.abs(hole.at[1] - y);
			const half = Math.sqrt(Math.max(hole.radius ** 2 - off ** 2, 0));

			return half > 0 ? [[hole.at[0] - half - left, hole.at[0] + half - left]] : [];
		});

		for (const [from, to] of leftOf(reach * 2, taken)) {
			const [a, b] = [idOf(), idOf()];
			const ends = [left + from, left + to].map(
				(x): TVec => (cos === 1 ? [x, y] : turned([x, y], 1)),
			);
			points.push(pointOf(a, ...ends[0]), pointOf(b, ...ends[1]));
			edges.push(edgeOf(idOf(), a, b));
		}
	}

	return { points, edges, surfaces: {} };
};
