import { parseColor, splitAlpha, withAlpha } from "#/lib/color";
import { addTo } from "#/lib/maps";
import {
	applyMatrix,
	around,
	boundsOf,
	centerOf,
	degToRad,
	EMPTY_BOUNDS,
	hashToUnit,
	type IBounds,
	IDENTITY,
	invert,
	isEmptyBounds,
	isIdentity,
	lerp,
	multiply,
	normalize,
	rotation,
	scaleOf,
	scaling,
	sub,
	TAU,
	type TMatrix,
	type TVec,
	translation,
} from "#/lib/math";

import { applyEffects, worksOnGroupAsOne } from "./animation/effects";
import {
	distanceOfShare,
	type ITrailRun,
	isHeadingBack,
	shareAlong,
	trailRuns,
} from "./animation/follow";
import { atRest, poseBackground, poseGroup, poseShape, tracksOfShape } from "./animation/pose";
import { withFinishes } from "./finishes";
import type { IGlassPane } from "./finishes/finishGlass";
import {
	atRestOf,
	goesByRest,
	type IInkReading,
	inkReadingOf,
	type TAtRest,
} from "./finishes/finishInk";
import { grownBox, type IFinishSheet, unitOf } from "./finishes/finishParts";
import { shadesIn } from "./finishes/finishPixels";
import { type TFinish, type TFinishSheet } from "./finishes/finishSchema";
import { unfinishedMarginOf } from "./finishes/finishSheet";
import {
	curveLength,
	curveOfEdge,
	curveTimeAtLength,
	flattenCurve,
	isInsidePolygons,
	isStraightCurve,
	partOfCurve,
	reverseCurve,
	type TCurve,
} from "./geometry/bezier";
import { bakeCorners } from "./geometry/corners";
import { curvedOutline } from "./geometry/curvedOutline";
import { polygonPath, rectPath, type TPath, transformPath } from "./geometry/path";
import { isPlainLines, walkPlainLines } from "./geometry/plainLines";
import {
	type IShapeIndex,
	type ITopology,
	indexShape,
	paintOfSurface,
	pathOfSurface,
	polygonsOfSurface,
	topologyOf,
} from "./geometry/topology";
import { plainLinesOutline, profiledOutline } from "./geometry/widthProfile";
import { groupIdsUnder, masksOf, membersOf, pathOfGroup } from "./groups";
import { facetColorsOf, facetPiecesOf, type IFacetLightSpot } from "./look/facets";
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
} from "./look/paint";
import { newDocOf } from "./makers";
import { makePattern } from "./patterns/makePattern";
import { withPatternsAt } from "./patterns/motion";
import { pictureOf, recoloredPicture } from "./pixels/draw";
import { frameAt } from "./pixels/frames";
import { type TBackground, type TDoc, type TGroup } from "./schema";
import { PILL_STRETCH, type TBlend } from "./schema/look";
import { type TPaint } from "./schema/paint";
import {
	type TEdge,
	type TFollow,
	type TPoint,
	type TShape,
	type TTrail,
	type TTransform,
} from "./schema/shape";
import { looseStampSpots, stampMatrix, stampSpots } from "./stamps";
import { characterMark } from "./text/characters";
import { measurePath, outlineAlong, sizedCurves, type TMeasuredPath } from "./text/textOnPath";

/**
 * The display list: a document at one moment, as plain things to draw. This is the only place
 * that decides what a document looks like; the canvas and the SVG writer each just draw the
 * list, so the editor, PNG, GIF and SVG can't disagree.
 */

/**
 * Corners sharper than this are cut off flat instead of pointed: how long the point may be, in
 * widths of the line. Said outright everywhere it's drawn, since a canvas and an SVG each have
 * another of their own.
 */
export const MITER_LIMIT = 10;

export interface IDrawItem {
	path: TPath;
	/** From the path's own space to the document's. */
	matrix: TMatrix;
	/**
	 * Filled with the even-odd rule, or with the nonzero rule where `isNonzero` says so (an
	 * outline that may fold over itself). `hasSeam` asks for a hairline of the same colour,
	 * which hides the gaps between surfaces that share an edge.
	 */
	fill?: { paint: TResolvedPaint; hasSeam: boolean; isNonzero?: boolean };
	stroke?: {
		paint: TResolvedPaint;
		width: number;
		cap: "butt" | "round" | "square";
		join: "miter" | "round" | "bevel";
		dash: [number, number] | null;
		dashOffset: number;
	};
	/** Only what's inside this path (in the same space, even-odd) is drawn. */
	clip?: TPath;
	/** Its edges aren't softened where a file can say so: pixels side by side show no seam. */
	isCrisp?: boolean;
}

/** One shape's items, drawn together: faded, blended and glowing as one thing. */
/** A group that fades or blends as one thing: what's in it is drawn together first, then mixed in. */
export interface IDrawLayer {
	/** The group's id: neighbours in the list with the same one are drawn together. */
	id: string;
	opacity: number;
	blend: TBlend;
	/** How far it's blurred once it's drawn, in the document's px (what a glow's radius is). */
	blur?: number;
	/** Paths (in the document's space, even-odd) all of which it shows inside alone. */
	clips?: TPath[];
	/** Put down this many times in place of once, each blended in by itself (a misprint's inks). */
	prints?: IPrint[];
	/** Seen through a pane of ribbed glass, which also says how far it's blurred. */
	glass?: IGlassPane;
}

/** How a print of what's drawn differs from it: where it lies, and how light its colors come out. */
export interface IPrint {
	/** In the document's space. */
	matrix: TMatrix;
	/**
	 * For red, green and blue, what each value from 0 to 1 becomes: values the same way apart, and
	 * straight from one to the next. What SVG's own filters read, so both draw the same.
	 */
	curves: [number[], number[], number[]];
}

export interface IDrawGroup {
	shapeId: string;
	/** For what isn't a shape itself (a rider's trail): the shape it's drawn with, just above it. */
	drawnWithId?: string;
	/** The groups it's in that are drawn as one, the outermost first. */
	layers?: IDrawLayer[];
	opacity: number;
	blend: TBlend;
	glow: { color: string | null; radius: number; strength: number } | null;
	/**
	 * Masks: the group shows only inside every one of these paths (in the document's space,
	 * even-odd). From the clipped groups the shape is in.
	 */
	clips?: TPath[];
	items: IDrawItem[];
}

export interface IDisplayList {
	width: number;
	height: number;
	/** The background colour and its pattern; empty when the document is see-through. */
	backdrop: IDrawItem[];
	groups: IDrawGroup[];
}

/** A shape at one moment, with what's needed to draw it and to find things in it. */
export interface IPosedShape {
	/** The shape as stored. */
	base: TShape;
	/** The shape at this moment: keyframes and effects applied. */
	shape: TShape;
	/** From the shape's own space to the document's, and back. */
	matrix: TMatrix;
	inverse: TMatrix;
	/** The same for each copy its symmetry draws, the shape itself first. */
	copies: TMatrix[];
	topology: ITopology;
	/** The posed points and edges by id. */
	index: IShapeIndex;
	/** The shapes that mask it: it shows only inside the areas each of them encloses. */
	masks: IPosedShape[];
	/** The groups it's in that fade or blend as one, the outermost first. */
	layers: IDrawLayer[];
	/** Which of its pixel picture's frames shows. */
	pixelFrameId?: string;
	/** Where the lights of its facets are, when they're other shapes: in its own space, with how far each reaches there. */
	facetLights?: IFacetLightSpot[];
}

export interface IScene {
	doc: TDoc;
	time: number;
	shapes: IPosedShape[];
	byId: Map<string, IPosedShape>;
	/** What the riders with a trail draw behind themselves at this moment. */
	trails: IPosedTrail[];
}

/** A rider's trail at one moment: an outline to fill in bands, each with its own colour. */
export interface IPosedTrail {
	/** The shape or group that leaves it. */
	riderId: string;
	/** It's drawn just under this shape: the rider, or the lowest shape of a group that rides. */
	underShapeId: string;
	/** Outlines on the page. */
	bands: { path: TPath; color: string }[];
	opacity: number;
	glowRadius: number;
	blend: TBlend;
}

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
const lightColorOf = ({ fill, stroke }: TShape) =>
	fill?.kind === "solid" ? fill.color : stroke.enabled ? mainColorOf(stroke.paint) : null;

/** How many wedges a beam's soft edge is drawn in, each inside the last. */
const BEAM_STEPS = 6;

/**
 * A spotlight's beam in the air, on the page: wedges from where the cone opens, each fading
 * to nothing where the light's reach ends, the narrower ones inside the wider so that the
 * beam is fullest where the cone's light is and fades over its soft edge.
 */
const beamItemsOf = (posed: IPosedShape, reach: number): IDrawItem[] => {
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
const lightSourceOf = ({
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

/** From a shape's own space to the document's: resized and turned around its origin, then moved. */
export const matrixOfShape = (shape: Pick<TShape, "transform" | "origin">): TMatrix => {
	const { x, y, rotation: degrees, scaleX, scaleY } = shape.transform;

	if (x === 0 && y === 0 && degrees === 0 && scaleX === 1 && scaleY === 1) {
		return IDENTITY;
	}

	return multiply(
		translation(x, y),
		around(shape.origin, multiply(rotation(degToRad(degrees)), scaling(scaleX, scaleY))),
	);
};

/** The copies a shape's symmetry draws, in its own space, itself (the identity) first. */
export const symmetryMatrices = (shape: Pick<TShape, "symmetry" | "origin">): TMatrix[] => {
	const { kind, copyCount, isMirrored } = shape.symmetry;
	const flipX = around(shape.origin, scaling(-1, 1));
	const flipY = around(shape.origin, scaling(1, -1));

	switch (kind) {
		case "none":
			return [IDENTITY];
		case "mirrorX":
			return [IDENTITY, flipX];
		case "mirrorY":
			return [IDENTITY, flipY];
		case "mirrorBoth":
			return [IDENTITY, flipX, flipY, multiply(flipX, flipY)];
		case "radial": {
			const copies: TMatrix[] = [];

			for (let i = 0; i < copyCount; i++) {
				const turn = around(shape.origin, rotation((i * TAU) / copyCount));
				// A kaleidoscope: every other copy is the mirror image of its neighbour.
				copies.push(isMirrored && i % 2 === 1 ? multiply(turn, flipY) : turn);
			}

			return copies;
		}
	}
};

/** The scenes asked for last, the latest first: the document's, and a shape's being drawn on it. */
let lastScenes: IScene[] = [];

/** Every shape of the document at `time`. The last two answers are remembered. */
export const sceneOf = (given: TDoc, time: number): IScene => {
	// Patterns that move are made as they are at this time first (the same document when none do).
	const doc = withPatternsAt(given, time);
	const known = lastScenes.find((scene) => scene.doc === doc && scene.time === time);

	if (known) {
		if (known !== lastScenes[0]) {
			lastScenes = [known, lastScenes[0]];
		}

		return known;
	}

	const shapes = doc.shapes.map((base): IPosedShape => {
		const shape = poseShape(doc, base, time);
		const matrix = matrixOfShape(shape);

		return {
			base,
			shape,
			matrix,
			inverse: invert(matrix),
			copies: symmetryMatrices(shape).map((copy) => multiply(matrix, copy)),
			// Which edges close which surfaces is taken from the shape as stored, so surfaces
			// keep their names (and fills) while animation moves the points about.
			topology: topologyOf(base),
			index: outlineOf(topologyOf(base), shape).index,
			masks: NO_MASKS,
			layers: NO_LAYERS,
			pixelFrameId: base.pixels && frameAt(base.pixels, time, doc.animation.duration),
		};
	});
	poseGroups(doc, time, shapes);
	const byId = new Map(shapes.map((posed) => [posed.base.id, posed]));
	const trails = poseFollowers(doc, time, shapes, byId);
	poseTextsOnLines(shapes, byId);

	for (const posed of shapes) {
		// A light that is a shape shines from where that shape is now, in its colour.
		const { enabled, lightIds, lightReach } = posed.shape.facets;

		if (!enabled || lightIds.length === 0) {
			continue;
		}

		const reach = lightReach / Math.max(scaleOf(posed.matrix), 1e-6);
		posed.facetLights = lightIds.flatMap((lightId): IFacetLightSpot[] => {
			const light = byId.get(lightId);
			const from = light && light !== posed ? lightSourceOf(light) : null;

			if (!light || !from) {
				return [];
			}

			// From the light's own space to the lit shape's.
			const place = (at: TVec) => applyMatrix(posed.inverse, applyMatrix(light.matrix, at));
			const lines = from.lines.map(([a, b]): [TVec, TVec] => [place(a), place(b)]);
			const { opacity } = light.shape;
			const ownReach = light.shape.light.reach;
			const cone = lightConeOf(light);
			const coneFrom = cone ? place(cone.from) : null;
			const coneAhead = cone
				? place([cone.from[0] + cone.towards[0], cone.from[1] + cone.towards[1]])
				: null;

			return [
				{
					...(cone && coneFrom && coneAhead
						? {
								cone: {
									from: coneFrom,
									towards: normalize(sub(coneAhead, coneFrom)),
									halfWidth: cone.halfWidth,
									softness: cone.softness,
								},
							}
						: {}),
					lines,
					areas: from.areas.map((area) => area.map((outline) => outline.map(place))),
					box: boundsOf(lines.flat()),
					reach: ownReach === null ? reach : ownReach / Math.max(scaleOf(posed.matrix), 1e-6),
					// A light that's faded shines that much less.
					strength: light.shape.light.isOff ? 0 : light.shape.light.strength * opacity,
					color: lightColorOf(light.shape),
				},
			];
		});
	}

	if (doc.groups.some((group) => group.isClipped)) {
		for (const posed of shapes) {
			const masks = masksOf(doc, posed.base).flatMap((mask) => byId.get(mask.id) ?? []);

			if (masks.length > 0) {
				posed.masks = masks;
			}
		}
	}

	const scene: IScene = { doc, time, shapes, byId, trails };
	lastScenes = [scene, ...lastScenes.slice(0, 1)];

	return scene;
};

/** The line a shape draws for text to follow: its longest, with its corners as they're drawn. */
export const lineOfShape = (shape: TShape): IChain | null => {
	const baked = structuredClone(shape);
	bakeCorners(baked);
	const [chain] = chainsOf(baked.edges, indexShape(baked)).sort(
		(a, b) => b.curves.length - a.curves.length,
	);

	return chain ?? null;
};

/** A line as it's measured for something to ride, kept for as long as its points are the same. */
const measuredLines = new WeakMap<
	TShape["points"],
	{ edges: TShape["edges"]; path: TMeasuredPath }
>();

const measuredLineOf = (shape: TShape) => {
	const known = measuredLines.get(shape.points);

	if (known && known.edges === shape.edges) {
		return known.path;
	}

	const chain = lineOfShape(shape);

	if (!chain) {
		return null;
	}

	const path = measurePath(chain);
	measuredLines.set(shape.points, { edges: shape.edges, path });

	return path;
};

/** Moves posed shapes by a matrix on the page, after everything else that places them. */
const movePosed = (those: IPosedShape[], by: TMatrix) => {
	for (const posed of those) {
		posed.matrix = multiply(by, posed.matrix);
		posed.inverse = invert(posed.matrix);
		posed.copies = posed.copies.map((copy) => multiply(by, copy));
	}
};

/**
 * Shapes and groups that ride a line are carried to where they are on it now: a shape by its
 * origin, a group by the middle of everything in it. The line is taken as it's drawn at this
 * moment, so moving, reshaping or animating the line takes its riders with it.
 */
/** How many pieces a trail is drawn in at most, and how long each is at least, on the page. */
const TRAIL_PIECE_COUNT = 128;
const TRAIL_PIECE_LENGTH = 2;
/** A trail that fades is filled in this many bands at most, each a step fainter. */
const TRAIL_BAND_COUNT = 24;
/** The round end at the rider is this many straight pieces. */
const TRAIL_CAP_STEPS = 10;

/**
 * A trail's outline on the page: down one side of the line from the trail's far end to the
 * rider and back up the other, round at the rider. One band a run when the colour is the same
 * all along, several when it fades, each a step fainter. `placeAt` gives where a distance along
 * the line is on the page for something going `way` along it (1 forward, -1 back), and which
 * way that's heading.
 */
const trailBands = (
	trail: TTrail,
	runs: ITrailRun[],
	lineScale: number,
	placeAt: (distance: number, way: 1 | -1) => { spot: TVec; heading: number },
): IPosedTrail["bands"] => {
	const half = trail.width / 2;
	const { color, alpha } = splitAlpha(trail.color);
	const bands: IPosedTrail["bands"] = [];

	for (const run of runs) {
		const length = Math.abs(run.to - run.from) * lineScale;

		if (length < 0.25) {
			continue;
		}

		const pieceCount = Math.min(
			// A hair's give, so a trail of one length has as many pieces wherever it is.
			Math.max(Math.ceil(length / TRAIL_PIECE_LENGTH - 1e-6), 4),
			TRAIL_PIECE_COUNT,
		);
		const way = run.to >= run.from ? 1 : -1;
		// Each spot along the run, from its far end to its near one, with the trail's sides there.
		const spots = Array.from({ length: pieceCount + 1 }, (_, i) => {
			const share = run.fromShare + ((run.toShare - run.fromShare) * i) / pieceCount;
			const here = placeAt(run.from + ((run.to - run.from) * i) / pieceCount, way);
			const reach = half * (trail.tapers ? share : 1);
			const across: TVec = [-Math.sin(here.heading) * reach, Math.cos(here.heading) * reach];

			return {
				share,
				left: [here.spot[0] + across[0], here.spot[1] + across[1]] as TVec,
				right: [here.spot[0] - across[0], here.spot[1] - across[1]] as TVec,
				middle: here.spot,
				heading: here.heading,
			};
		});
		const bandCount = trail.fades
			? Math.min(
					Math.max(Math.round(TRAIL_BAND_COUNT * (run.toShare - run.fromShare)), 1),
					pieceCount,
				)
			: 1;

		for (let band = 0; band < bandCount; band++) {
			const from = Math.round((band / bandCount) * pieceCount);
			const to = Math.round(((band + 1) / bandCount) * pieceCount);

			if (to <= from) {
				continue;
			}

			const piece = spots.slice(from, to + 1);
			const outline: TVec[] = piece.map((spot) => spot.left);
			const last = spots[pieceCount];

			if (to === pieceCount && run.toShare >= 1) {
				// Round at the rider: half a circle from one side to the other, ahead of it.
				for (let step = 1; step < TRAIL_CAP_STEPS; step++) {
					const angle = last.heading + Math.PI / 2 - (Math.PI * step) / TRAIL_CAP_STEPS;
					outline.push([
						last.middle[0] + Math.cos(angle) * half,
						last.middle[1] + Math.sin(angle) * half,
					]);
				}
			}

			outline.push(...piece.map((spot) => spot.right).reverse());
			bands.push({
				path: [...outline.map((p, i): TPath[number] => [i === 0 ? "M" : "L", p[0], p[1]]), ["Z"]],
				color: withAlpha(color, trail.fades ? alpha * spots[to].share : alpha),
			});
		}
	}

	return bands;
};

const poseFollowers = (
	doc: TDoc,
	time: number,
	shapes: IPosedShape[],
	byId: Map<string, IPosedShape>,
) => {
	const trails: IPosedTrail[] = [];
	const carry = (riderId: string, follow: TFollow, those: IPosedShape[], anchor: TVec) => {
		const line = byId.get(follow.lineId);

		if (!line || those.includes(line)) {
			return;
		}

		const path = measuredLineOf(line.shape);

		if (!path || path.total <= 0) {
			return;
		}

		const along = distanceOfShare(
			path,
			shareAlong(follow, time, doc.animation.duration),
			follow.pace,
		);
		const here = path.at(along);
		const spot = applyMatrix(line.matrix, here.spot);
		let by = translation(
			spot[0] + follow.offset[0] - anchor[0],
			spot[1] + follow.offset[1] - anchor[1],
		);

		if (follow.turnsWithLine) {
			// The way the line runs on the page, a short step ahead of here.
			const ahead = applyMatrix(line.matrix, [
				here.spot[0] + Math.cos(here.angle),
				here.spot[1] + Math.sin(here.angle),
			]);
			const facing =
				Math.atan2(ahead[1] - spot[1], ahead[0] - spot[0]) +
				(isHeadingBack(follow, time, doc.animation.duration) ? Math.PI : 0);
			by = multiply(around(spot, rotation(facing)), by);
		}

		movePosed(those, by);
		const shown = those.find((posed) => !posed.shape.isHidden);

		if (follow.trail.enabled && shown) {
			const lineScale = scaleOf(line.matrix) || 1;
			const runs = trailRuns(follow, path, time, doc.animation.duration, lineScale);
			const bands = trailBands(follow.trail, runs, lineScale, (distance, way) => {
				const there = path.at(distance);
				const on = applyMatrix(line.matrix, there.spot);
				const ahead = applyMatrix(line.matrix, [
					there.spot[0] + Math.cos(there.angle) * way,
					there.spot[1] + Math.sin(there.angle) * way,
				]);
				const heading = Math.atan2(ahead[1] - on[1], ahead[0] - on[0]);
				// Beside the line by the rider's offset, which turns with the line when the rider does.
				const [x, y] = follow.offset;
				const beside: TVec = follow.turnsWithLine
					? [
							x * Math.cos(heading) - y * Math.sin(heading),
							x * Math.sin(heading) + y * Math.cos(heading),
						]
					: [x, y];

				return { spot: [on[0] + beside[0], on[1] + beside[1]], heading };
			});

			if (bands.length > 0) {
				trails.push({
					riderId,
					underShapeId: shown.base.id,
					bands,
					// A shape's trail fades with it; a group's is in the layer the group fades as.
					opacity: those.length === 1 && riderId === shown.base.id ? shown.shape.opacity : 1,
					glowRadius: follow.trail.glowRadius,
					blend: follow.trail.blend,
				});
			}
		}
	};
	// A group first, then what's in it: a moon rides its own line around a planet that rides another.
	const groups = doc.groups.filter((group) => group.follow !== null);

	if (groups.length > 0) {
		const depthOf = (group: TGroup) => pathOfGroup(doc, group.id).length;

		for (const group of [...groups].sort((a, b) => depthOf(a) - depthOf(b))) {
			const members = shapes.filter((posed) =>
				pathOfGroup(doc, posed.base.groupId).includes(group),
			);
			// How it rides, as its keyframes have it now.
			const { follow } = poseGroup(doc, group, time);
			// Its middle as the document has it, not as it's posed: what moves inside the group
			// (a moon going round) mustn't shake the whole of it on its line.
			const box = boundsOf(
				members.flatMap((posed) => {
					const matrix = matrixOfShape(posed.base);

					return posed.base.points.map((point) => applyMatrix(matrix, [point.x, point.y]));
				}),
			);

			if (follow && !isEmptyBounds(box)) {
				carry(group.id, follow, members, [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2]);
			}
		}
	}

	for (const posed of shapes) {
		if (posed.shape.follow) {
			carry(
				posed.base.id,
				posed.shape.follow,
				[posed],
				applyMatrix(posed.matrix, posed.shape.origin),
			);
		}
	}

	return trails;
};

/**
 * A text that follows a line rides it at every moment: where keyframes or effects have moved
 * the line's points, the letters are put along it as it is now, and wherever the line is
 * moved, turned or resized as a whole (by itself or by its group), the text is too.
 */
const poseTextsOnLines = (shapes: IPosedShape[], byId: Map<string, IPosedShape>) => {
	for (const posed of shapes) {
		const onPath = posed.base.text?.onPath;
		const line = onPath?.lineId ? byId.get(onPath.lineId) : undefined;

		if (!onPath || !line || line === posed) {
			continue;
		}

		// Unmoved lines are the very objects the document holds: nothing to work out for those.
		const now = line.shape.transform;
		const was = line.base.transform;
		const hasMoved =
			line.shape.points !== line.base.points ||
			line.shape.edges !== line.base.edges ||
			now.scaleX !== was.scaleX ||
			now.scaleY !== was.scaleY;
		const chain = hasMoved ? lineOfShape(line.shape) : null;
		// The text is set along the line at the size it has now, and isn't resized itself.
		const curves = chain ? sizedCurves(chain.curves, line.shape) : null;
		const hasNewLine = curves !== null && JSON.stringify(curves) !== JSON.stringify(onPath.curves);
		// Keyframes of where the text starts send it along a line that may itself be still.
		const hasSlid = (posed.shape.text?.onPath?.offset ?? onPath.offset) !== onPath.offset;
		const outline =
			hasNewLine || hasSlid
				? outlineAlong(
						posed.base,
						posed.shape,
						hasNewLine && curves ? curves : onPath.curves,
						hasNewLine && chain ? chain.isClosed : onPath.isClosed,
					)
				: null;

		if (outline) {
			posed.shape = { ...posed.shape, ...outline };
			posed.index = indexShape(posed.shape);
		}

		// Where the line is, turned as it is, without its size.
		const hasSize = now.scaleX !== 1 || now.scaleY !== 1;
		const matrix =
			hasSize && now.scaleX !== 0 && now.scaleY !== 0
				? multiply(line.matrix, around(line.shape.origin, scaling(1 / now.scaleX, 1 / now.scaleY)))
				: line.matrix;

		if (matrix.some((value, i) => Math.abs(value - posed.matrix[i]) > 1e-9)) {
			posed.matrix = matrix;
			posed.inverse = invert(matrix);
			posed.copies = symmetryMatrices(posed.shape).map((copy) => multiply(matrix, copy));
		}
	}
};

const isAtRest = (transform: TTransform) =>
	transform.x === 0 &&
	transform.y === 0 &&
	transform.rotation === 0 &&
	transform.scaleX === 1 &&
	transform.scaleY === 1;

const NO_MASKS: IPosedShape[] = [];
const NO_LAYERS: IDrawLayer[] = [];

/**
 * What groups do to their shapes as one: an effect that moves, turns or grows a group does so
 * around the middle of everything in it, and a group that fades or blends is a layer its
 * shapes are drawn on together. Shapes of groups that do neither are left as they are.
 */
const poseGroups = (doc: TDoc, time: number, shapes: IPosedShape[]) => {
	const lively = doc.groups.filter(
		(group) =>
			group.opacity < 1 ||
			group.blend !== "normal" ||
			!isAtRest(group.transform) ||
			tracksOfShape(doc, group.id).length > 0 ||
			group.effects.some((effect) => effect.enabled && worksOnGroupAsOne(effect.kind)),
	);

	if (lively.length === 0) {
		return;
	}

	const paths = new Map<string | null, TGroup[]>();
	const pathOf = (groupId: string | null) => {
		let path = paths.get(groupId);

		if (!path) {
			path = pathOfGroup(doc, groupId);
			paths.set(groupId, path);
		}

		return path;
	};
	const looks = new Map<string, { matrix: TMatrix | null; layer: IDrawLayer | null }>();

	for (const group of lively) {
		// As its keyframes have it now.
		const now = poseGroup(doc, group, time);
		const asOne = now.effects.filter((effect) => effect.enabled && worksOnGroupAsOne(effect.kind));
		// The middle of everything in it, where its shapes are before any group moves them.
		let middle: TVec = [0, 0];
		const isMoved =
			!isAtRest(group.transform) ||
			// A pattern's own settings make its shapes again, and move the group nowhere.
			tracksOfShape(doc, group.id).some(
				({ property }) => property !== "opacity" && !property.startsWith("pattern."),
			);

		if (asOne.length > 0 || isMoved) {
			const corners: TVec[] = [];

			for (const posed of shapes) {
				if (pathOf(posed.base.groupId).includes(group)) {
					for (const point of posed.shape.points) {
						corners.push(applyMatrix(posed.matrix, [point.x, point.y]));
					}
				}
			}

			const box = boundsOf(corners);
			middle = isEmptyBounds(box) ? [0, 0] : [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2];
		}

		// The effects are worked on a stand-in: a shape at rest around that middle.
		const standIn = { transform: { ...now.transform }, origin: middle, opacity: now.opacity };
		applyEffects(standIn as TShape, time, doc.animation.duration, asOne);
		const matrix = matrixOfShape(standIn);
		looks.set(group.id, {
			matrix: isIdentity(matrix) ? null : matrix,
			layer:
				standIn.opacity < 1 || group.blend !== "normal"
					? { id: group.id, opacity: Math.max(standIn.opacity, 0), blend: group.blend }
					: null,
		});
	}

	for (const posed of shapes) {
		const path = pathOf(posed.base.groupId);

		if (!path.some((group) => looks.has(group.id))) {
			continue;
		}

		// The innermost group moves its shapes first, then the one around it moves the result.
		let outer: TMatrix | null = null;
		const layers: IDrawLayer[] = [];

		for (const group of path) {
			const look = looks.get(group.id);

			if (look?.matrix) {
				outer = outer ? multiply(outer, look.matrix) : look.matrix;
			}

			if (look?.layer) {
				layers.push(look.layer);
			}
		}

		if (outer) {
			posed.matrix = multiply(outer, posed.matrix);
			posed.inverse = invert(posed.matrix);
			const all = outer;
			posed.copies = posed.copies.map((copy) => multiply(all, copy));
		}

		if (layers.length > 0) {
			posed.layers = layers;
		}
	}
};

/**
 * The surfaces that make up the area a shape encloses: its filled ones, or all of them when
 * none is filled (an outline encloses what's inside it).
 */
export const enclosingSurfaces = ({ shape, topology }: IPosedShape) => {
	const filled = topology.surfaces.filter((surface) => paintOfSurface(shape, surface.key));

	return filled.length > 0 ? filled : topology.surfaces;
};

/** The box a path reaches in the document, through a matrix, as [minX, minY, maxX, maxY]. */
export const reachOfPath = (path: TPath, [a, b, c, d, e, f]: TMatrix, pad: number) => {
	let minX = Number.POSITIVE_INFINITY;
	let minY = Number.POSITIVE_INFINITY;
	let maxX = Number.NEGATIVE_INFINITY;
	let maxY = Number.NEGATIVE_INFINITY;
	const include = (px: number, py: number, radius = 0) => {
		const x = a * px + c * py + e;
		const y = b * px + d * py + f;
		const reach = radius * Math.hypot(a, b);
		minX = Math.min(minX, x - reach);
		minY = Math.min(minY, y - reach);
		maxX = Math.max(maxX, x + reach);
		maxY = Math.max(maxY, y + reach);
	};

	for (const segment of path) {
		if (segment[0] === "M" || segment[0] === "L") {
			include(segment[1], segment[2]);
		} else if (segment[0] === "C") {
			include(segment[1], segment[2]);
			include(segment[3], segment[4]);
			include(segment[5], segment[6]);
		} else if (segment[0] === "O") {
			include(segment[1], segment[2], segment[3]);
		} else if (segment[0] === "D") {
			const [, outline, size, spots, height = size] = segment;
			// A square's corners are farther out than its sides, however it's turned.
			const radius = (Math.max(size, height) / 2) * (outline === "square" ? Math.SQRT2 : 1);

			for (let i = 0; i < spots.length; i += 2) {
				include(spots[i], spots[i + 1], radius);
			}
		} else if (segment[0] === "R") {
			const [, rows] = segment;

			for (let i = 0; i < rows.length; i += 3) {
				include(rows[i], rows[i + 2]);
				include(rows[i + 1], rows[i + 2]);
			}
		}
	}

	return [minX - pad, minY - pad, maxX + pad, maxY + pad];
};

/** The box every one of the masks lies in, in the document, as [minX, minY, maxX, maxY]. */
const clipBoxOf = (clips: TPath[]) =>
	clips
		.map((clip) => reachOfPath(clip, IDENTITY, 0))
		.reduce((box, next) => [
			Math.max(box[0], next[0]),
			Math.max(box[1], next[1]),
			Math.min(box[2], next[2]),
			Math.min(box[3], next[3]),
		]);

/** Where in a shape's own space a mask lets anything show: the clips' box, padded, taken back through each copy's matrix. */
const reachInShape = (clips: TPath[], copies: TMatrix[], pad: number): IBounds => {
	const [left, top, right, bottom] = clipBoxOf(clips);

	if (left > right || top > bottom) {
		return EMPTY_BOUNDS;
	}

	return boundsOf(
		copies.flatMap((matrix) => {
			const back = invert(matrix);

			return [
				[left - pad, top - pad],
				[right + pad, top - pad],
				[right + pad, bottom + pad],
				[left - pad, bottom + pad],
			].map((corner) => applyMatrix(back, corner as TVec));
		}),
	);
};

/**
 * What of a masked shape can show at all: the items that reach into the box every mask lies in.
 * A band sweeping over a mesh of thousands of facets then draws only those under it.
 */
const withinClips = (items: IDrawItem[], clips: TPath[], glowRadius: number) => {
	const [left, top, right, bottom] = clipBoxOf(clips);

	if (left > right || top > bottom) {
		return [];
	}

	return items.filter((item) => {
		// A line's width and the glow reach past the path itself.
		const pad =
			(item.stroke?.width ?? 0) * Math.hypot(item.matrix[0], item.matrix[1]) + glowRadius * 2 + 2;
		const [minX, minY, maxX, maxY] = reachOfPath(item.clip ?? item.path, item.matrix, pad);

		return maxX >= left && minX <= right && maxY >= top && minY <= bottom;
	});
};

const maskPaths = new WeakMap<IPosedShape, TPath>();

/** The area a mask lets through, as one path in the document's space (even-odd). */
const maskPathOf = (mask: IPosedShape): TPath => {
	let path = maskPaths.get(mask);

	if (!path) {
		const own = enclosingSurfaces(mask).flatMap((surface) => pathOfSurface(surface, mask.index));
		path = mask.copies.flatMap((matrix) => transformPath(own, matrix));
		maskPaths.set(mask, path);
	}

	return path;
};

/** The box around a shape's points and curve handles, in its own space. */
export const localBoundsOf = (
	shape: Pick<TShape, "points" | "edges">,
	isPlain = false,
): IBounds => {
	const { points, edges } = shape;
	let { minX, minY, maxX, maxY } = EMPTY_BOUNDS;
	const take = (x: number, y: number) => {
		minX = Math.min(minX, x);
		minY = Math.min(minY, y);
		maxX = Math.max(maxX, x);
		maxY = Math.max(maxY, y);
	};

	for (const point of points) {
		take(point.x, point.y);
	}

	const takeHandles = (
		{ handleA, handleB }: TEdge,
		a: TPoint | undefined,
		b: TPoint | undefined,
	) => {
		if (a && handleA) {
			take(a.x + handleA[0] / 1.5, a.y + handleA[1] / 1.5);
		}

		if (b && handleB) {
			take(b.x + handleB[0] / 1.5, b.y + handleB[1] / 1.5);
		}
	};

	if (isPlain) {
		walkPlainLines(shape, (_curve, edge, from) => {
			takeHandles(edges[edge], points[from], points[from + 1]);
		});

		return { minX, minY, maxX, maxY };
	}

	let pointById: Map<string, TPoint> | null = null;

	for (const edge of edges) {
		if (edge.handleA || edge.handleB) {
			pointById ??= new Map(points.map((point) => [point.id, point]));
			takeHandles(edge, pointById.get(edge.a), pointById.get(edge.b));
		}
	}

	return { minX, minY, maxX, maxY };
};

/**
 * What's worked out from a shape's outlines alone, kept while they're the same: a pattern that
 * moves makes most of its shapes from the outlines of the frame before, in other colors at most.
 */
interface IOutline extends Pick<TShape, "points" | "cornerRadius"> {
	topology: ITopology;
	index: IShapeIndex;
	box?: IBounds;
	/** Whether it's plain lines (`isPlainLines()`), gone over without looking its points up. */
	isPlain?: boolean;
	sharesSides?: boolean;
	/** All its surfaces as one path, for a fill that's one across them. */
	together?: TPath;
}

const outlines = new WeakMap<TEdge[], IOutline>();

/** Only for shapes that never change in place, as `topologyOf()`. */
const outlineOf = (topology: ITopology, shape: TShape): IOutline => {
	const { points, edges, cornerRadius } = shape;
	let kept = outlines.get(edges);

	if (kept?.topology !== topology || kept.points !== points || kept.cornerRadius !== cornerRadius) {
		kept = { topology, points, cornerRadius, index: indexShape(shape) };
		outlines.set(edges, kept);
	}

	return kept;
};

/** Whether any two surfaces lie side by side, with an edge between them. */
const hasSharedSides = ({ surfaces }: ITopology) => {
	const sides = new Set<string>();

	return surfaces.some((surface) =>
		surface.boundary.some(({ edgeId }) => sides.size === sides.add(edgeId).size),
	);
};

/** A run of curves, each starting where the last ended; closed when it comes back round. */
export interface IChain {
	curves: TCurve[];
	isClosed: boolean;
	/**
	 * How much of its width it has where each curve starts and, last, where the last one ends: one
	 * more than there are curves. Left out where its points say nothing of it (`widthShare`).
	 */
	shares?: number[];
}

/**
 * Edges strung together into lines, so corners along a line are joined rather than capped. Points
 * and edges go by their numbers in the order they're come to, since a fine pattern's lines have
 * tens of thousands.
 */
export const chainsOf = (edges: TEdge[], index: IShapeIndex): IChain[] => {
	const { corners, pointById } = index;
	const numberOf = new Map<string, number>();
	const points: TPoint[] = [];
	const spots: TVec[] = [];
	const degrees: number[] = [];
	/** The points each edge joins, -1 for one that joins nothing. */
	const ends = new Int32Array(edges.length * 2).fill(-1);
	const numberFor = (point: TPoint) => {
		let number = numberOf.get(point.id);

		if (number === undefined) {
			number = points.length;
			numberOf.set(point.id, number);
			points.push(point);
			spots.push([point.x, point.y]);
			degrees.push(0);
		}

		degrees[number] += 1;

		return number;
	};

	for (let i = 0; i < edges.length; i++) {
		// Most set off from where the one before ended, which needn't be looked up again.
		const isNext = i > 0 && edges[i].a === edges[i - 1].b && ends[i * 2 - 1] >= 0;
		const a = isNext ? points[ends[i * 2 - 1]] : pointById.get(edges[i].a);
		const b = pointById.get(edges[i].b);

		if (a && b) {
			ends[i * 2] = isNext ? ends[i * 2 - 1] : numberFor(a);
			ends[i * 2 + 1] = numberFor(b);
			degrees[ends[i * 2]] += isNext ? 1 : 0;
		}
	}

	// The edges at each point in the order they come, all in one run, a point's from `starts`.
	const starts = new Int32Array(points.length + 1);

	for (let at = 0; at < points.length; at++) {
		starts[at + 1] = starts[at] + degrees[at];
	}

	const around = new Int32Array(starts[points.length]);
	const taken = starts.slice();

	for (let end = 0; end < ends.length; end++) {
		if (ends[end] >= 0) {
			around[taken[ends[end]]++] = end >> 1;
		}
	}

	const isVisited = new Uint8Array(edges.length);
	const chains: IChain[] = [];
	const hasShares = points.some((point) => point.widthShare !== undefined);
	const curveFrom = (i: number, from: number): TCurve => {
		const [a, b] = [ends[i * 2], ends[i * 2 + 1]];
		const curve =
			corners?.curveByEdge.get(edges[i].id) ?? curveOfEdge(edges[i], spots[a], spots[b]);

		return a === from ? curve : reverseCurve(curve);
	};
	/** The round at a point, as walked on from an edge. */
	const cornerAfter = (i: number, at: number): TCurve | null => {
		const corner = corners?.cornerByPoint.get(points[at].id);

		if (!corner) {
			return null;
		}

		return corner.fromEdgeId === edges[i].id ? corner.curve : reverseCurve(corner.curve);
	};
	const walk = (start: number, first: number): IChain => {
		const curves: TCurve[] = [];
		const shares: number[] = [];
		const add = (curve: TCurve, at: number) => {
			curves.push(curve);

			if (hasShares) {
				shares.push(points[at].widthShare ?? 1);
			}
		};
		let here = start;
		const asChain = (isClosed: boolean): IChain => {
			if (hasShares) {
				shares.push(points[here].widthShare ?? 1);
			}

			return shares.every((share) => share === 1)
				? { curves, isClosed }
				: { curves, isClosed, shares };
		};
		const startCorner = corners?.cornerByPoint.get(points[start].id);

		if (startCorner && degrees[start] !== 2 && startCorner.toEdgeId === edges[first].id) {
			// A line that starts at a rounded corner whose other edge is drawn apart (its own
			// colour, or hidden) takes the round with it.
			add(startCorner.curve, start);
		}

		let edge = first;

		while (isVisited[edge] === 0) {
			isVisited[edge] = 1;
			add(curveFrom(edge, here), here);
			here = ends[edge * 2] === here ? ends[edge * 2 + 1] : ends[edge * 2];

			if (degrees[here] !== 2) {
				return asChain(false);
			}

			const round = cornerAfter(edge, here);

			if (round) {
				add(round, here);
			}

			const [one, other] = [around[starts[here]], around[starts[here] + 1]];
			edge = isVisited[one] === 0 ? one : other;
		}

		return asChain(here === start && curves.length > 1);
	};

	// Lines first, from their loose ends and from the places where several meet …
	for (let at = 0; at < points.length; at++) {
		if (degrees[at] !== 2) {
			for (let place = starts[at]; place < starts[at + 1]; place++) {
				if (isVisited[around[place]] === 0) {
					chains.push(walk(at, around[place]));
				}
			}
		}
	}

	// … then what's left is closed rings.
	for (let i = 0; i < edges.length; i++) {
		if (isVisited[i] === 0 && ends[i * 2] >= 0) {
			chains.push(walk(ends[i * 2], i));
		}
	}

	return chains;
};

const chainPath = (chains: IChain[]): TPath => {
	const path: TPath = [];

	for (const { curves, isClosed } of chains) {
		let end: TVec | null = null;

		for (const curve of curves) {
			if (!end || end[0] !== curve[0][0] || end[1] !== curve[0][1]) {
				path.push(["M", curve[0][0], curve[0][1]]);
			}

			if (isStraightCurve(curve)) {
				path.push(["L", curve[3][0], curve[3][1]]);
			} else {
				path.push([
					"C",
					curve[1][0],
					curve[1][1],
					curve[2][0],
					curve[2][1],
					curve[3][0],
					curve[3][1],
				]);
			}

			end = curve[3];
		}

		if (isClosed) {
			path.push(["Z"]);
		}
	}

	return path;
};

/** Keeps only the part of the chains between two shares of their whole length. */
/**
 * The part of a shape's lines its stroke's trim leaves drawn, as curves in the shape's own
 * space; null when nothing is trimmed away. For finding what's under the pointer: the part
 * that isn't drawn isn't there to be clicked.
 */
export const drawnCurvesOf = (shape: TShape, index: IShapeIndex): TCurve[] | null => {
	const { trimStart, trimEnd } = shape.stroke;

	if (trimStart <= 0 && trimEnd >= 1) {
		return null;
	}

	if (trimEnd <= trimStart) {
		return [];
	}

	const chains = chainsOf(
		shape.edges.filter((edge) => !edge.isHidden),
		index,
	);

	return trimChains(chains, trimStart, trimEnd).flatMap((chain) => chain.curves);
};

const trimChains = (chains: IChain[], start: number, end: number): IChain[] => {
	const lengths = chains.map((chain) => chain.curves.map(curveLength));
	const total = lengths.flat().reduce((sum, value) => sum + value, 0);
	const from = start * total;
	const to = end * total;
	const trimmed: IChain[] = [];
	let travelled = 0;
	chains.forEach((chain, chainIndex) => {
		const kept: TCurve[] = [];
		const shares: number[] = [];
		let whole = true;
		chain.curves.forEach((curve, curveIndex) => {
			const size = lengths[chainIndex][curveIndex];
			const curveStart = travelled;
			travelled += size;

			if (travelled <= from || curveStart >= to || size === 0) {
				whole = false;

				return;
			}

			const a = Math.max(from - curveStart, 0) / size;
			const b = Math.min(to - curveStart, size) / size;

			if (a > 0 || b < 1) {
				whole = false;
				kept.push(partOfCurve(curve, curveTimeAtLength(curve, a), curveTimeAtLength(curve, b)));
			} else {
				kept.push(curve);
			}

			if (chain.shares) {
				const [own, next] = chain.shares.slice(curveIndex, curveIndex + 2);
				shares.splice(kept.length - 1, 2, lerp(own, next, a), lerp(own, next, b));
			}
		});

		if (kept.length > 0) {
			const isClosed = chain.isClosed && whole;
			trimmed.push(chain.shares ? { curves: kept, isClosed, shares } : { curves: kept, isClosed });
		}
	});

	return trimmed;
};

const unionOf = (polygons: TVec[][]) => boundsOf(polygons.flat());

/**
 * The box a paint is laid across, in the shape's own space: one surface's own fill
 * (`surfaceKey`), or the shape's fill (null), which spans the whole shape or, fitted to each
 * surface, is shown on the first surface it fills. Null when there's nothing there to fill.
 */
export const paintBoxOf = (
	{ shape, topology, index }: IPosedShape,
	surfaceKey: string | null,
): IBounds | null => {
	const paint = surfaceKey === null ? shape.fill : shape.surfaces[surfaceKey];
	const shapeBox = localBoundsOf(shape);

	if (!paint || isEmptyBounds(shapeBox)) {
		return null;
	}

	if (spanOfPaint(paint) === "shape") {
		return shapeBox;
	}

	const surface =
		surfaceKey === null
			? topology.surfaces.find((one) => !(one.key in shape.surfaces))
			: topology.surfaces.find((one) => one.key === surfaceKey);

	return surface ? unionOf(polygonsOfSurface(surface, index)) : shapeBox;
};

/** Whether a shape is the box of its points and nothing else: a rectangle lying straight, no corner rounded. */
const isPlainBox = ({ points, edges }: TShape, { corners }: IShapeIndex, box: IBounds) =>
	!corners &&
	points.length === 4 &&
	edges.length === 4 &&
	edges.every(({ handleA, handleB }) => !handleA && !handleB) &&
	points.every(
		({ x, y }) => (x === box.minX || x === box.maxX) && (y === box.minY || y === box.maxY),
	);

/** One shape's items, in its own space (every item's matrix is the identity). */
/**
 * A shape's items, in its own space. With `reach` (a box in that space, where a mask lets it
 * show), surfaces, lines and dots wholly outside it are left out before they're built.
 */
const itemsOfShape = (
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
const patternPath = (background: TBackground, width: number, height: number): TPath => {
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

/** `reach` is how far past the artboard, each way, it's asked to go on. */
const backdropOf = (
	background: TBackground,
	{ width, height }: { width: number; height: number },
	reach: number,
): IDrawItem[] => {
	if (background.isTransparent) {
		return [];
	}

	// Taken from 0, since -0 is another number to whatever compares two lists.
	const corner = 0 - reach;
	const frame = rectPath(corner, corner, width + reach * 2, height + reach * 2);
	const items: IDrawItem[] = [
		{
			path: frame,
			matrix: IDENTITY,
			fill: { paint: { kind: "solid", color: background.color }, hasSeam: false },
		},
	];
	// Past the artboard it starts a whole number of its own steps earlier, so within it nothing moves.
	const step = Math.max(background.patternSize, 2);
	const isSquare = background.pattern === "grid" || background.pattern === "dots";
	const [stepX, stepY] = [step, isSquare ? step : step * Math.sqrt(3)];
	const [left, up] = [Math.ceil(reach / stepX) * stepX, Math.ceil(reach / stepY) * stepY];
	const whole = patternPath(background, width + left + reach, height + up + reach);
	const path = reach > 0 ? transformPath(whole, [1, 0, 0, 1, -left, -up]) : whole;

	if (path.length > 0) {
		const paint: TResolvedPaint = { kind: "solid", color: background.patternColor };
		items.push(
			background.pattern === "dots"
				? { path, matrix: IDENTITY, clip: frame, fill: { paint, hasSeam: false } }
				: {
						path,
						matrix: IDENTITY,
						clip: frame,
						stroke: {
							paint,
							width: background.patternLineWidth,
							cap: "butt",
							join: "miter",
							dash: null,
							dashOffset: 0,
						},
					},
		);
	}

	return items;
};

let lastBackdrop: {
	doc: TDoc;
	background: TBackground;
	reach: number;
	items: IDrawItem[];
} | null = null;

/** The backdrop, which only changes with the background, as its keyframes have it now, or the artboard's size. */
const backdropAt = (doc: TDoc, time: number, reach: number): IDrawItem[] => {
	const background = poseBackground(doc, time);

	if (
		!lastBackdrop ||
		lastBackdrop.background !== background ||
		lastBackdrop.doc.width !== doc.width ||
		lastBackdrop.doc.height !== doc.height ||
		lastBackdrop.reach !== reach
	) {
		lastBackdrop = { doc, background, reach, items: backdropOf(background, doc, reach) };
	}

	return lastBackdrop.items;
};

/** A shape's stamps at one moment: the shapes stamped, and where each stamp puts them on the page. */
export interface IStamped {
	/** The stamped shape, or every shape of the stamped group, as posed at this moment. */
	members: IPosedShape[];
	/** For each stamp: from where the stamped shapes are on the page to where that stamp is. */
	placements: TMatrix[];
}

const stampedOf = new WeakMap<IPosedShape, IStamped | null>();

/**
 * The shapes a stamp copies and the point of the page that goes onto the line: their middle, as
 * the document has them, carried as they're posed now, so their own motion shows in every stamp
 * but where they travel to doesn't. Null when there's nothing to copy.
 */
export const stampSourceOf = (
	scene: IScene,
	sourceId: string,
): { members: IPosedShape[]; anchor: TVec } | null => {
	const { doc } = scene;
	const bases =
		sourceId === ""
			? []
			: doc.groups.some((group) => group.id === sourceId)
				? membersOf(doc, sourceId)
				: doc.shapes.filter((shape) => shape.id === sourceId);
	const members = bases.flatMap((base) => scene.byId.get(base.id) ?? []);
	const corners = members.flatMap((member) => {
		const box = localBoundsOf(member.base);

		if (isEmptyBounds(box)) {
			return [];
		}

		const matrix = matrixOfShape(member.base);
		const around: TVec[] = [
			[box.minX, box.minY],
			[box.maxX, box.minY],
			[box.maxX, box.maxY],
			[box.minX, box.maxY],
		];

		return around.map((corner) => applyMatrix(matrix, corner));
	});

	if (corners.length === 0) {
		return null;
	}

	const box = boundsOf(corners);
	const middle: TVec = [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2];
	// A shape is carried as it's posed; a group as one, by what moves it as a whole (its
	// transform, its own effects, the line it rides), so one of its shapes moving inside it
	// doesn't drag the rest along.
	const [first] = members;
	const carry =
		members.length === 1
			? multiply(first.matrix, invert(matrixOfShape(first.base)))
			: multiply(first.matrix, invert(matrixOfShape(first.shape)));

	return { members, anchor: applyMatrix(carry, middle) };
};

/**
 * Where a shape's stamps are at this moment (`doc/stamps.ts`), or null when it has none to
 * draw: stamps off, nothing chosen, or what's chosen is gone or holds the shape itself. Hidden
 * stamped shapes still stamp: hiding the one drawn apart is how it's kept out of view.
 */
export const stampsOf = (scene: IScene, posed: IPosedShape): IStamped | null => {
	const known = stampedOf.get(posed);

	if (known !== undefined) {
		return known;
	}

	const { doc, time } = scene;
	const { stamps } = posed.shape;
	let answer: IStamped | null = null;
	const sourceId = stamps.enabled ? stamps.sourceId : "";
	const source = sourceId === "" ? null : stampSourceOf(scene, sourceId);

	if (source && !source.members.some((member) => member.base.id === posed.base.id)) {
		const { members } = source;
		const toOrigin = translation(-source.anchor[0], -source.anchor[1]);
		const chains = chainsOf(
			posed.shape.edges.filter((edge) => !edge.isHidden),
			posed.index,
		);
		const onLines = new Set(posed.shape.edges.flatMap((edge) => [edge.a, edge.b]));
		const loose = posed.shape.points
			.filter((point) => !onLines.has(point.id))
			.map((point): TVec => [point.x, point.y]);
		const spots = [
			...stampSpots(stamps, chains, time, doc.animation.duration, {
				start: posed.shape.stroke.trimStart,
				end: posed.shape.stroke.trimEnd,
			}),
			...looseStampSpots(loose),
		];
		const placements = posed.copies.flatMap((copy) =>
			spots.map((spot) => multiply(copy, multiply(stampMatrix(stamps, spot), toOrigin))),
		);
		answer = { members, placements };
	}

	stampedOf.set(posed, answer);

	return answer;
};

/** Fewer lines than this are drawn as any others are. */
const FEWEST_ROWS = 24;
/** This many are worth packing though none lies right under another. */
const MANY_ROWS = 400;

/**
 * Kept by the lines they're of: a moving picture hands on those that stay as they are, and what's
 * the very same path is traced once.
 */
const keptRows = new WeakMap<
	TEdge[],
	{ points: TShape["points"]; width: number; path: TPath | null }
>();

const rowsAt = (points: TShape["points"], edges: TEdge[], width: number): TPath | null => {
	const rows = new Float32Array(edges.length * 3);
	let meets = false;

	for (let i = 0; i < edges.length; i++) {
		const edge = edges[i];
		const [a, b] = [points[i * 2], points[i * 2 + 1]];

		if (
			edge.a !== a.id ||
			edge.b !== b.id ||
			a.y !== b.y ||
			edge.handleA ||
			edge.handleB ||
			edge.isHidden ||
			edge.color !== null ||
			edge.width !== null
		) {
			return null;
		}

		meets ||= i > 0 && Math.abs(a.y - rows[i * 3 - 1] - width) < 1e-3;
		rows[i * 3] = a.x;
		rows[i * 3 + 1] = b.x;
		rows[i * 3 + 2] = a.y;
	}

	return meets || edges.length >= MANY_ROWS ? [["R", rows, meets]] : null;
};

/**
 * A shape that's nothing but level lines, each with two points of its own, some right under others
 * as pixel art's rows are, or very many of them: where each starts, ends and lies, in one array, or null for any other
 * shape. A moving picture keeps every frame it has made, and tens of thousands of lines weigh a
 * tenth as much so.
 */
const rowsOf = ({ points, edges, stroke }: TShape): TPath | null => {
	if (
		edges.length < FEWEST_ROWS ||
		points.length !== edges.length * 2 ||
		!stroke.enabled ||
		stroke.width <= 0 ||
		stroke.cap !== "butt" ||
		stroke.trimStart > 0 ||
		stroke.trimEnd < 1 ||
		stroke.dashLength > 0 ||
		stroke.widthProfile.length > 0
	) {
		return null;
	}

	const known = keptRows.get(edges);

	if (known && known.points === points && known.width === stroke.width) {
		return known.path;
	}

	const path = rowsAt(points, edges, stroke.width);
	keptRows.set(edges, { points, width: stroke.width, path });

	return path;
};

/** The outline of plain lines whose points say how wide they are, drawn whole and all alike, or null. */
const taperedLinesOf = (shape: TShape): TPath | null => {
	const { edges, stroke } = shape;

	return stroke.enabled &&
		stroke.width > 0 &&
		stroke.trimStart <= 0 &&
		stroke.trimEnd >= 1 &&
		stroke.dashLength <= 0 &&
		stroke.widthProfile.length === 0 &&
		!stroke.hasCurvedOutline &&
		edges.every(({ isHidden, color, width }) => !isHidden && color === null && width === null)
		? plainLinesOutline(shape, stroke)
		: null;
};

/** A finishing sheet where it is now: its box, and what its finishes have to know of the picture. */
const sheetOf = (
	posed: Pick<IPosedShape, "shape" | "copies" | "layers" | "masks">,
	{ colors }: TFinishSheet,
	backdrop: IDrawItem[],
): IFinishSheet => {
	const { shape } = posed;
	const [xs, ys] = [shape.points.map((point) => point.x), shape.points.map((point) => point.y)];
	const box = {
		minX: Math.min(...xs),
		minY: Math.min(...ys),
		maxX: Math.max(...xs),
		maxY: Math.max(...ys),
	};
	const under = backdrop.at(0)?.fill?.paint;

	return {
		id: shape.id,
		box,
		unit: unitOf(box),
		matrix: posed.copies[0] ?? IDENTITY,
		colors,
		ground: under?.kind === "solid" && parseColor(under.color).a === 1 ? under.color : null,
		layers: posed.layers,
		clips: posed.masks.length > 0 ? posed.masks.map(maskPathOf) : undefined,
	};
};

/** The last few patterns judged as they are at rest, by their settings and the box they fill. */
const patternsRead = new Map<string, IInkReading>();
const MOST_PATTERNS_READ = 12;
/** And what's under a document's sheets, where it's something else that moves; null where nothing does. */
const docsRead = new WeakMap<TDoc, Map<string, IInkReading | null>>();

/** What the finishes that go by a picture at rest have to know of it. */
const readingOf = (
	groups: IDrawGroup[],
	sheet: IFinishSheet,
	finishes: TFinish[],
): IInkReading => ({
	...(finishes.some(({ kind }) => kind === "ink")
		? inkReadingOf(groups, sheet)
		: { colors: [], bare: 0 }),
	...(finishes.some(({ kind }) => kind === "pixels") && { shades: shadesIn(groups, sheet) }),
});

const patternAtRest = (
	settings: TAtRest,
	box: IBounds,
	sheet: IFinishSheet,
	finishes: TFinish[],
): IInkReading => {
	const kinds = finishes.filter(goesByRest).map(({ kind }) => kind);
	const key = JSON.stringify([settings, box, kinds]);
	const known = patternsRead.get(key);

	if (known) {
		return known;
	}

	const { shapes, groups } = makePattern({ ...settings, box });
	const drawn = buildDisplayList(newDocOf({ shapes, groups }), 0).groups;
	const read = readingOf(drawn, { ...sheet, matrix: IDENTITY }, finishes);
	patternsRead.set(key, read);

	if (patternsRead.size > MOST_PATTERNS_READ) {
		patternsRead.delete([...patternsRead.keys()][0]);
	}

	return read;
};

const docAtRest = (doc: TDoc, sheet: TShape): IInkReading | null => {
	const moves =
		doc.animation.tracks.length > 0 ||
		[...doc.shapes, ...doc.groups].some(({ effects }) => effects.length > 0);
	const still = moves ? atRest(doc) : null;
	const posed = still && sceneOf(still, 0).byId.get(sheet.id);

	if (!still || !posed || !sheet.finish) {
		return null;
	}

	const lowest = sheet.groupId ? membersOf(still, sheet.groupId).at(0) : undefined;
	const from = lowest ? still.shapes.indexOf(lowest) : 0;
	const to = still.shapes.findIndex(({ id }) => id === sheet.id);
	const under = { ...still, shapes: still.shapes.slice(from, to) };
	const { finishes } = sheet.finish;

	return readingOf(buildDisplayList(under, 0).groups, sheetOf(posed, sheet.finish, []), finishes);
};

/**
 * What a picture's one ink and the colors of its pixels are chosen by when it moves: how it is at
 * rest, however it is just now. A pattern whose settings move takes those along (`withRestKept()`); anything else
 * under the sheet is seen without its keyframes and effects. Null for a picture that's still.
 */
const pictureAtRest = (doc: TDoc, sheet: TShape, own: IFinishSheet): IInkReading | null => {
	const finishes = sheet.finish?.finishes ?? [];

	if (!finishes.some(goesByRest)) {
		return null;
	}

	const settings = atRestOf(finishes);

	if (settings) {
		const box = doc.groups.find(({ id }) => id === sheet.groupId)?.pattern?.box;

		return patternAtRest(
			settings,
			box ?? grownBox(own.box, unfinishedMarginOf(settings)),
			own,
			finishes,
		);
	}

	const known = docsRead.get(doc) ?? new Map<string, IInkReading | null>();
	docsRead.set(doc, known);

	if (!known.has(sheet.id)) {
		known.set(sheet.id, docAtRest(doc, sheet));
	}

	return known.get(sheet.id) ?? null;
};

/** A list with what a sheet at rest over all of it does to it: what `buildDisplayList()` makes of both. */
export const finishedList = (list: IDisplayList, shape: TShape): IDisplayList => {
	if (!shape.finish) {
		return list;
	}

	const { finishes } = shape.finish;
	const sheet = sheetOf(
		{ shape, copies: [IDENTITY], layers: [], masks: [] },
		shape.finish,
		list.backdrop,
	);
	const settings = atRestOf(finishes);
	const box = { minX: 0, minY: 0, maxX: list.width, maxY: list.height };

	return {
		...list,
		groups: withFinishes(
			list.groups,
			finishes,
			settings ? { ...sheet, atRest: patternAtRest(settings, box, sheet, finishes) } : sheet,
		),
	};
};

/**
 * A pattern inside an outline is cut off by it whole. Were each of its shapes cut by itself, the
 * pixels the outline goes through would show a little of what's behind the top one, its ground
 * mostly, as a hairline all along it: seen where two patterns meet, and most where they're the same
 * color there. One that blends is left as it is, since it blends with what's behind the pattern too.
 */
const cutsAsOne = (doc: TDoc) => {
	const patterns = doc.groups.filter(({ pattern, isClipped }) => pattern && isClipped);
	const cuts = new Map(
		patterns.flatMap((group) => {
			const inside = groupIdsUnder(doc, group.id);
			const blends =
				membersOf(doc, group.id).some(({ blend }) => blend !== "normal") ||
				doc.groups.some(({ id, blend }) => id !== group.id && inside.has(id) && blend !== "normal");

			return blends ? [] : [[group.id, membersOf(doc, group.id)[0]?.id] as const];
		}),
	);
	const made = new Map<string, IDrawLayer>();
	const cutters = new Set(cuts.values());

	return (posed: IPosedShape) => {
		const { base, layers, masks, shape } = posed;
		// What's cut off lies on the outline's own fill, where it has one: that's cut off with it.
		const isUnder = cutters.has(base.id) && !shape.stroke.enabled && !shape.glow.enabled;

		if (cuts.size === 0 || (masks.length === 0 && !isUnder)) {
			return null;
		}

		const path = pathOfGroup(doc, base.groupId);
		const at = path.findIndex(({ id }) => cuts.has(id));
		const group = path[at];
		const mask =
			group &&
			(isUnder && cuts.get(group.id) === base.id
				? posed
				: masks.find((one) => one.base.id === cuts.get(group.id)));

		if (!mask) {
			return null;
		}

		const layer = made.get(group.id) ?? {
			id: `${group.id}:cut`,
			opacity: 1,
			blend: "normal" as const,
			clips: [maskPathOf(mask)],
		};
		made.set(group.id, layer);
		// Inside whatever fades the pattern as a whole, round what fades in it.
		const outer = path.slice(0, at + 1).map(({ id }) => id);
		const from = layers.filter(({ id }) => outer.includes(id)).length;

		return { mask, layers: [...layers.slice(0, from), layer, ...layers.slice(from)] };
	};
};

/**
 * Everything to draw for the document at `time`, bottom first. The background ends at the artboard
 * unless it's asked to go on past it by `reach` px, for paper that's cut there; shapes always do.
 */
export const buildDisplayList = (given: TDoc, time: number, reach = 0): IDisplayList => {
	const doc = withPatternsAt(given, time);
	const scene = sceneOf(doc, time);
	const backdrop = backdropAt(doc, time, reach);
	const groups: IDrawGroup[] = [];
	// A shape's own items, made once even when stamps draw it again elsewhere.
	const ownItems = new Map<string, IDrawItem[]>();
	const itemsOf = (posed: IPosedShape, reach: IBounds | null = null) => {
		const known = reach ? undefined : ownItems.get(posed.base.id);

		if (known) {
			return known;
		}

		const own = itemsOfShape(posed, reach);

		if (!reach) {
			ownItems.set(posed.base.id, own);
		}

		return own;
	};
	const glowOf = (shape: TShape): IDrawGroup["glow"] =>
		shape.glow.enabled && shape.glow.radius > 0 && shape.glow.strength > 0
			? {
					color: shape.glow.color ? tint(shape.glow.color, shape.hueShift) : null,
					radius: shape.glow.radius,
					strength: shape.glow.strength,
				}
			: null;
	const cutAsOneOf = cutsAsOne(doc);
	// Where each shape's drawing begins, for the finishes that take everything from one on.
	const startOf = new Map<string, number>();

	for (const posed of scene.shapes) {
		const { shape } = posed;
		startOf.set(shape.id, groups.length);

		if (shape.finish) {
			if (!shape.isHidden && shape.finish.finishes.length > 0) {
				const lowest = shape.groupId ? membersOf(doc, shape.groupId).at(0) : undefined;
				const from = lowest ? (startOf.get(lowest.id) ?? 0) : 0;
				const under = groups.splice(from);
				const sheet = sheetOf(posed, shape.finish, backdrop);
				const still = pictureAtRest(given, shape, sheet);
				groups.push(
					...withFinishes(
						under,
						shape.finish.finishes,
						still ? { ...sheet, atRest: still } : sheet,
					),
				);
			}

			continue;
		}

		// A rider's trail lies just under it.
		for (const trail of scene.trails) {
			if (trail.underShapeId === shape.id && trail.opacity > 0) {
				groups.push({
					shapeId: `${trail.riderId}:trail`,
					drawnWithId: shape.id,
					opacity: trail.opacity,
					blend: trail.blend,
					glow:
						trail.glowRadius > 0 ? { color: null, radius: trail.glowRadius, strength: 1.2 } : null,
					layers: posed.layers.length > 0 ? posed.layers : undefined,
					clips: posed.masks.length > 0 ? posed.masks.map(maskPathOf) : undefined,
					items: trail.bands.map((band) => ({
						path: band.path,
						matrix: IDENTITY,
						fill: {
							paint: { kind: "solid", color: band.color },
							hasSeam: trail.bands.length > 1,
							isNonzero: true,
						},
					})),
				});
			}
		}

		if (shape.isHidden || shape.opacity <= 0 || posed.layers.some((layer) => layer.opacity <= 0)) {
			continue;
		}

		const cut = cutAsOneOf(posed);
		const layers = cut ? cut.layers : posed.layers.length > 0 ? posed.layers : undefined;
		const masks = cut ? posed.masks.filter((mask) => mask !== cut.mask) : posed.masks;
		const clips = masks.length > 0 ? masks.map(maskPathOf) : undefined;
		// A spotlight's beam in the air lies just under it, and fades with it.
		const beam = shape.light.cone.enabled ? beamItemsOf(posed, lightReachOf(doc, shape)) : [];

		if (beam.length > 0) {
			groups.push({
				shapeId: `${shape.id}:beam`,
				drawnWithId: shape.id,
				opacity: shape.opacity,
				blend: "screen",
				glow: null,
				layers,
				clips,
				items: beam,
			});
		}

		const stamped = stampsOf(scene, posed);
		// Stamps of a shape that's gone would leave the line invisible: it shows its stroke.
		const isOrphan =
			shape.stamps.enabled && shape.stamps.sourceId !== "" && !stamped && !shape.stroke.enabled;
		// A masked shape builds only what its masks can let show (its glow reaches past them).
		const allClips = posed.masks.length > 0 ? posed.masks.map(maskPathOf) : undefined;
		const reach = allClips
			? reachInShape(allClips, posed.copies, (shape.glow.enabled ? shape.glow.radius * 2 : 0) + 2)
			: null;
		const own = isOrphan
			? itemsOfShape(
					{ ...posed, shape: { ...shape, stroke: { ...shape.stroke, enabled: true } } },
					reach,
				)
			: itemsOf(posed, reach);

		if (own.length > 0) {
			const glow = glowOf(shape);
			const items = posed.copies.flatMap((matrix) => own.map((item) => ({ ...item, matrix })));
			groups.push({
				shapeId: shape.id,
				opacity: shape.opacity,
				blend: shape.blend,
				glow,
				layers,
				clips,
				items: allClips ? withinClips(items, allClips, glow?.radius ?? 0) : items,
			});
		}

		// Its stamps lie over its own line, each stamped shape as it looks, in the line's
		// opacity, groups and masks and in the stamped group's own; one draw group per stamped
		// shape holds all its stamps, or one per stamp where a mask of its own clips it there.
		if (stamped && stamped.placements.length > 0) {
			for (const member of stamped.members) {
				const theirs = itemsOf(member);

				if (theirs.length === 0 || member.shape.opacity <= 0) {
					continue;
				}

				const itemsAt = (placement: TMatrix) =>
					member.copies.flatMap((copy) => {
						const matrix = multiply(placement, copy);

						return theirs.map((item) => ({ ...item, matrix }));
					});
				const base: Omit<IDrawGroup, "items" | "clips"> = {
					shapeId: `${shape.id}:stamps:${member.base.id}`,
					drawnWithId: shape.id,
					opacity: shape.opacity * member.shape.opacity,
					blend: member.shape.blend !== "normal" ? member.shape.blend : shape.blend,
					glow: glowOf(member.shape) ?? glowOf(shape),
					layers: member.layers.length > 0 ? [...(layers ?? []), ...member.layers] : layers,
				};

				if (member.masks.length === 0) {
					groups.push({ ...base, clips, items: stamped.placements.flatMap(itemsAt) });
					continue;
				}

				const masks = member.masks.map(maskPathOf);
				stamped.placements.forEach((placement, index) => {
					groups.push({
						...base,
						shapeId: `${base.shapeId}:${index}`,
						clips: [...(clips ?? []), ...masks.map((mask) => transformPath(mask, placement))],
						items: itemsAt(placement),
					});
				});
			}
		}
	}

	return { width: doc.width, height: doc.height, backdrop, groups };
};
