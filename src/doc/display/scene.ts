import {
	applyMatrix,
	boundsOf,
	invert,
	isEmptyBounds,
	isIdentity,
	multiply,
	normalize,
	scaleOf,
	sub,
	type TMatrix,
	type TVec,
} from "#/lib/math";

import { applyEffects, worksOnGroupAsOne } from "../animation/effects";
import { poseGroup, poseShape, tracksOfShape } from "../animation/pose";
import { topologyOf } from "../geometry/topology";
import { masksOf, pathOfGroup } from "../groups";
import { type IFacetLightSpot } from "../look/facets";
import { withPatternsAt } from "../patterns/motion/patternsAt";
import { frameAt } from "../pixels/frames";
import { type TDoc, type TGroup } from "../schema";
import { type TShape } from "../schema/shape";

import { type IDrawLayer } from "./drawList";
import { poseFollowers, poseTextsOnLines } from "./followers";
import { lightColorOf, lightConeOf, lightSourceOf } from "./lights";
import { outlineOf } from "./outlines";
import { type IPosedShape, type IScene, isAtRest, matrixOfShape, symmetryMatrices } from "./posed";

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
