import { splitAlpha, withAlpha } from "#/lib/color";
import {
	applyMatrix,
	around,
	boundsOf,
	invert,
	isEmptyBounds,
	multiply,
	rotation,
	scaleOf,
	scaling,
	type TVec,
	translation,
} from "#/lib/math";

import {
	distanceOfShare,
	type ITrailRun,
	isHeadingBack,
	shareAlong,
	trailRuns,
} from "../animation/follow";
import { poseGroup } from "../animation/pose";
import { bakeCorners } from "../geometry/corners";
import { type TPath } from "../geometry/path";
import { indexShape } from "../geometry/topology";
import { pathOfGroup } from "../groups";
import { type TDoc, type TGroup } from "../schema";
import { type TFollow, type TShape, type TTrail } from "../schema/shape";
import { measurePath, outlineAlong, sizedCurves, type TMeasuredPath } from "../text/textOnPath";

import { chainsOf, type IChain } from "./outlines";
import {
	type IPosedShape,
	type IPosedTrail,
	matrixOfShape,
	movePosed,
	symmetryMatrices,
} from "./posed";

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

export const poseFollowers = (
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
export const poseTextsOnLines = (shapes: IPosedShape[], byId: Map<string, IPosedShape>) => {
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
