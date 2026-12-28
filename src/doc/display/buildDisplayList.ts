import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { type IBounds, IDENTITY, multiply, type TMatrix } from "#/lib/math";

import { atRest } from "../animation/pose";
import { withFinishes } from "../finishes";
import { atRestOf, goesByRest, type IInkReading, inkReadingOf } from "../finishes/finishInk";
import { grownBox, type IFinishSheet } from "../finishes/finishParts";
import { shadesIn } from "../finishes/finishPixels";
import type { TFinish } from "../finishes/finishSchema";
import { unfinishedMarginOf } from "../finishes/finishSheet";
import { transformPath } from "../geometry/path";
import { groupIdsUnder, membersOf, pathOfGroup } from "../groups";
import { tint } from "../look/paint";
import { newDocOf } from "../makers";
import { makePattern } from "../patterns/makePattern";
import { withPatternsAt } from "../patterns/motion/patternsAt";
import type { TDoc } from "../schema";
import type { TShape } from "../schema/shape";

import { backdropAt } from "./backdrop";
import type { IDisplayList, IDrawGroup, IDrawItem, IDrawLayer } from "./drawList";
import { beamItemsOf, lightReachOf } from "./lights";
import type { IPosedShape } from "./posed";
import { maskPathOf, reachInShape, withinClips } from "./reach";
import { sceneOf } from "./scene";
import { itemsOfShape } from "./shapeItems";
import { sheetOf } from "./sheet";
import { stampsOf } from "./stamps";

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
	settings: TPatternSettings,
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
