import {
	clamp,
	EMPTY_BOUNDS,
	type IBounds,
	isEmptyBounds,
	type TVec,
	unionBounds,
} from "#/lib/math";

import { docMoves } from "./animation/pose";
import { buildDisplayList } from "./display/buildDisplayList";
import { drawnBoxOf } from "./geometry/drawnBox";
import { membersOf, pathOfGroup } from "./groups";
import { makePattern } from "./patterns/makePattern";
import { isPatternTrack } from "./patterns/motion/patternsAt";
import type { TPattern } from "./patterns/patternSchema";
import { withPatternRemade } from "./patterns/remake";
import { withMotionsScaled } from "./readyMotions";
import { scaleDoc } from "./scaleDoc";
import { type TDoc, type TGroup } from "./schema";
import { type TShape, type TTransform } from "./schema/shape";

/**
 * Changing the artboard: every way of doing it (a size typed, an edge dragged, a fit) is a box
 * on the page as it is now, which becomes the new artboard. The artwork stays where it is, so
 * in a document whose artboard starts at 0, 0 everything moves by the box's corner; or it's
 * scaled with the artboard. A generated pattern that fills the artboard fills the new one.
 */

/** The largest and smallest a side can be, in px (as `DocSchema` has it). */
export const LARGEST_SIDE = 8192;

export interface ISize {
	width: number;
	height: number;
}

/**
 * The place that holds still while the size changes, as shares across and down: [0, 0] is the
 * top left corner, [0.5, 0.5] the middle.
 */
export type TAnchor = [number, number];

const wholeSide = (value: number) => clamp(Math.round(value), 1, LARGEST_SIDE);

/** The box a new size makes of the artboard, held at `anchor`: whole pixels, whatever is asked. */
export const boxAtSize = (from: ISize, to: ISize, [across, down]: TAnchor): IBounds => {
	const width = wholeSide(to.width);
	const height = wholeSide(to.height);
	// `+ 0` keeps a -0 out of the document.
	const minX = Math.round((from.width - width) * across) + 0;
	const minY = Math.round((from.height - height) * down) + 0;

	return { minX, minY, maxX: minX + width, maxY: minY + height };
};

/** A size with one side changed and the other following it, so the proportion stays. */
export const sizeInProportion = (from: ISize, change: Partial<ISize>): ISize => {
	const by =
		change.width !== undefined
			? change.width / from.width
			: (change.height ?? from.height) / from.height;
	const fits = Math.min(by, LARGEST_SIDE / from.width, LARGEST_SIDE / from.height);

	return { width: wholeSide(from.width * fits), height: wholeSide(from.height * fits) };
};

/** A side or a corner of the artboard, as the way it lies from the middle: -1, 0 or 1 each way. */
export type TSide = [-1 | 0 | 1, -1 | 0 | 1];

/** What stays put while a side is dragged: the side across from it, or the middle. */
export const anchorOfSide = ([across, down]: TSide, isFromCenter: boolean): TAnchor =>
	isFromCenter ? [0.5, 0.5] : [(1 - across) / 2, (1 - down) / 2];

/** The box the artboard becomes with a side or corner of it dragged to `at`. */
export const boxWithSideAt = (
	from: ISize,
	side: TSide,
	at: TVec,
	{ keepsProportion = false, isFromCenter = false } = {},
): IBounds => {
	const [across, down] = side;
	const sideFor = (way: -1 | 0 | 1, size: number, spot: number) => {
		if (way === 0) {
			return size;
		}

		const out = isFromCenter ? 2 * way * (spot - size / 2) : way > 0 ? spot : size - spot;

		// Dragged past the side across from it, it stops there: the artboard never turns over.
		return Math.max(out, 1);
	};
	const width = sideFor(across, from.width, at[0]);
	const height = sideFor(down, from.height, at[1]);
	const isWider = width / from.width >= height / from.height;
	const size = !keepsProportion
		? { width, height }
		: sizeInProportion(from, down === 0 || (across !== 0 && isWider) ? { width } : { height });

	return boxAtSize(from, size, anchorOfSide(side, isFromCenter));
};

// ---------------------------------------------------------------- patterns that fill the artboard

/** How far a pattern's box may be off the artboard's and still fill it, in px. */
const NEARLY = 1;

const isAtRest = ({ x, y, rotation, scaleX, scaleY }: TTransform) =>
	x === 0 && y === 0 && rotation === 0 && scaleX === 1 && scaleY === 1;

/** Whether nothing moves a group from where its shapes are, nor cuts it to a shape. */
const isPlain = (doc: TDoc, group: TGroup) =>
	!group.isClipped &&
	group.follow === null &&
	isAtRest(group.transform) &&
	!doc.animation.tracks.some(
		(track) => track.shapeId === group.id && track.property.startsWith("transform."),
	);

/** Two values alike, numbers within a hundredth: what's been moved and saved is a hair off. */
const isAlike = (a: unknown, b: unknown): boolean => {
	if (typeof a === "number" && typeof b === "number") {
		return Math.abs(a - b) <= 0.01;
	}

	if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) {
		return a === b;
	}

	const keys = Object.keys(a);

	return (
		keys.length === Object.keys(b).length &&
		keys.every((key) =>
			isAlike((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]),
		)
	);
};

/**
 * What a shape draws, with its ids out of it (points and edges go by their place) and its move
 * worked into its points, so two made alike in different places compare the same. Left out is
 * what says nothing of how it was made, or is kept when it's made again.
 */
const lookOf = (shape: TShape) => {
	const {
		id: _id,
		name: _name,
		groupId: _groupId,
		isLocked: _isLocked,
		isHidden: _isHidden,
		crossing: _crossing,
		points,
		edges,
		surfaces,
		origin,
		transform,
		facets: { lightIds: _lightIds, lightTint: _lightTint, ...facets },
		...rest
	} = shape;
	const { x, y, ...turned } = transform;
	const placeOf = new Map(points.map((point, i) => [point.id, i]));
	const edgePlaceOf = new Map(edges.map((edge, i) => [edge.id, i]));

	return {
		...rest,
		...turned,
		facets,
		origin: [origin[0] + x, origin[1] + y],
		points: points.map((point) => [point.x + x, point.y + y, point.isDot, point.cornerRadius]),
		edges: edges.map(({ id: _edgeId, a, b, ...edge }) => [placeOf.get(a), placeOf.get(b), edge]),
		surfaces: Object.fromEntries(
			Object.entries(surfaces).map(([key, paint]) => [
				key
					.split("+")
					.map((id) => edgePlaceOf.get(id))
					.sort()
					.join("+"),
				paint,
			]),
		),
	};
};

/** The shapes and groups other things name: what a text runs along, what's stamped, what lights. */
const namedIn = (doc: TDoc, exceptIds: Set<string>) => {
	const named = new Set<string>();

	for (const shape of doc.shapes) {
		if (exceptIds.has(shape.id)) {
			continue;
		}

		for (const id of [
			shape.follow?.lineId,
			shape.text?.onPath?.lineId,
			shape.stamps.sourceId,
			...shape.facets.lightIds,
		]) {
			if (id) {
				named.add(id);
			}
		}
	}

	for (const group of doc.groups) {
		if (group.follow) {
			named.add(group.follow.lineId);
		}
	}

	return named;
};

/** The groups a pattern's own group holds, however deep. */
const groupsWithin = (doc: TDoc, groupId: string) =>
	doc.groups.filter(
		(group) => group.id !== groupId && pathOfGroup(doc, group.id).some((one) => one.id === groupId),
	);

/**
 * Whether a pattern's shapes are still as its settings make them, so making it again loses
 * nothing anyone did to them by hand. (Names, locks and hiding are kept, so they don't count.)
 */
const isAsMade = (doc: TDoc, group: TGroup, pattern: TPattern) => {
	const members = membersOf(doc, group.id);
	const inner = groupsWithin(doc, group.id);
	const ids = new Set([...members, ...inner].map((one) => one.id));
	const named = namedIn(doc, ids);

	if (
		doc.animation.tracks.some((track) => ids.has(track.shapeId)) ||
		[...ids].some((id) => named.has(id))
	) {
		return false;
	}

	const made = makePattern(pattern);
	const [, ...madeInner] = made.groups;
	const lookOfGroup = ({ id: _id, name: _name, parentId: _parentId, ...rest }: TGroup) => rest;

	return (
		made.shapes.length === members.length &&
		madeInner.length === inner.length &&
		inner.every((one) =>
			madeInner.some((other) => isAlike(lookOfGroup(one), lookOfGroup(other))),
		) &&
		members.every((member, i) => isAlike(lookOf(member), lookOf(made.shapes[i])))
	);
};

interface IFillingPatterns {
	/** Made again for a new artboard. */
	remadeIds: string[];
	/** Changed by hand since, so left as they are. */
	keptIds: string[];
}

const fillingOf = new WeakMap<TDoc, IFillingPatterns>();

/** The generated patterns that fill the artboard. */
export const patternsFillingArtboard = (doc: TDoc): IFillingPatterns => {
	const known = fillingOf.get(doc);

	if (known) {
		return known;
	}

	const found: IFillingPatterns = { remadeIds: [], keptIds: [] };

	for (const group of doc.groups) {
		const box = group.pattern?.box;

		if (
			!group.pattern ||
			!box ||
			Math.abs(box.minX) > NEARLY ||
			Math.abs(box.minY) > NEARLY ||
			Math.abs(box.maxX - doc.width) > NEARLY ||
			Math.abs(box.maxY - doc.height) > NEARLY ||
			!pathOfGroup(doc, group.id).every((one) => isPlain(doc, one))
		) {
			continue;
		}

		(isAsMade(doc, group, group.pattern) ? found.remadeIds : found.keptIds).push(group.id);
	}

	if (Object.isFrozen(doc)) {
		fillingOf.set(doc, found);
	}

	return found;
};

/** A pattern made again for the whole artboard, its names, locks and hidden shapes as they were. */
const withPatternFilling = (doc: TDoc, groupId: string): TDoc => {
	const group = doc.groups.find((one) => one.id === groupId);

	if (!group?.pattern) {
		return doc;
	}

	const before = membersOf(doc, groupId);
	const next = withPatternRemade(doc, groupId, {
		...group.pattern,
		box: { minX: 0, minY: 0, maxX: doc.width, maxY: doc.height },
	});
	const after = membersOf(next, groupId);
	const placeOf = new Map(after.map((shape, i) => [shape.id, i]));
	const isSameCount = after.length === before.length;
	const isAllLocked = before.every((shape) => shape.isLocked);
	const isAllHidden = before.every((shape) => shape.isHidden);

	return {
		...doc,
		shapes: next.shapes.map((shape) => {
			const place = placeOf.get(shape.id);

			if (place === undefined) {
				return shape;
			}

			const was = isSameCount ? before[place] : undefined;

			return {
				...shape,
				name: was?.name ?? shape.name,
				isLocked: was?.isLocked ?? isAllLocked,
				isHidden: was?.isHidden ?? isAllHidden,
			};
		}),
		groups: next.groups.map((one) => (one.id === groupId ? { ...one, name: group.name } : one)),
	};
};

// ---------------------------------------------------------------- changing it

/** Everything in the document moved, its keyframes, guides and patterns too. */
const movedBy = (doc: TDoc, [dx, dy]: TVec): TDoc => {
	if (dx === 0 && dy === 0) {
		return doc;
	}

	const shapeIds = new Set(doc.shapes.map((shape) => shape.id));
	const byProperty: Record<string, number> = { "transform.x": dx, "transform.y": dy };

	return {
		...doc,
		shapes: doc.shapes.map((shape) => ({
			...shape,
			transform: { ...shape.transform, x: shape.transform.x + dx, y: shape.transform.y + dy },
		})),
		// A group's own move is from where its shapes are, so it goes along with them.
		groups: doc.groups.map((group) => {
			if (!group.pattern) {
				return group;
			}

			const { minX, minY, maxX, maxY } = group.pattern.box;
			const box = { minX: minX + dx, minY: minY + dy, maxX: maxX + dx, maxY: maxY + dy };

			return { ...group, pattern: { ...group.pattern, box } };
		}),
		guides: doc.guides.map((guide) => ({
			...guide,
			position: guide.position + (guide.axis === "vertical" ? dx : dy),
		})),
		animation: {
			...doc.animation,
			tracks: doc.animation.tracks.map((track) => {
				const by = shapeIds.has(track.shapeId) ? byProperty[track.property] : undefined;

				return by === undefined
					? track
					: {
							...track,
							keys: track.keys.map((key) => ({
								...key,
								value: typeof key.value === "number" ? key.value + by : key.value,
							})),
						};
			}),
		},
	};
};

export interface IArtboardOptions {
	/** The artwork is made larger or smaller with the artboard, instead of staying as it is. */
	scalesArtwork?: boolean;
	/** Which side of a scaled artwork the room left over goes to, when the proportions differ. */
	anchor?: TAnchor;
}

export interface IArtboardChange {
	doc: TDoc;
	/** Settings that couldn't be scaled as far as asked (`scaleDoc()`). */
	limited: Set<string>;
	/** Patterns that filled the artboard and were left as they are, since they'd been changed by hand. */
	keptPatternIds: string[];
}

/** How much to scale the artwork by to fit a new size, and where in it the artwork then starts. */
const fitInto = (from: ISize, to: ISize, [across, down]: TAnchor) => {
	const byWidth = to.width / from.width;
	const byHeight = to.height / from.height;
	const larger = Math.max(byWidth, byHeight);

	// The same proportion but for the rounding to whole pixels: the artwork covers all of it, a
	// part of a pixel over, rather than leave a hairline along a side.
	if (from.width * larger - to.width < 1 && from.height * larger - to.height < 1) {
		return { by: larger, at: [0, 0] as TVec };
	}

	const by = Math.min(byWidth, byHeight);
	const at: TVec = [
		Math.round((to.width - from.width * by) * across),
		Math.round((to.height - from.height * by) * down),
	];

	return { by, at };
};

/** The document with a box on its page as the artboard. The very same document when that's what it is. */
export const withArtboard = (
	doc: TDoc,
	box: IBounds,
	{ scalesArtwork = false, anchor = [0.5, 0.5] }: IArtboardOptions = {},
): IArtboardChange => {
	const width = wholeSide(box.maxX - box.minX);
	const height = wholeSide(box.maxY - box.minY);
	const isSameSize = width === doc.width && height === doc.height;

	if (isSameSize && (scalesArtwork || (box.minX === 0 && box.minY === 0))) {
		return { doc, limited: new Set(), keptPatternIds: [] };
	}

	const filling = patternsFillingArtboard(doc);
	const fit = scalesArtwork ? fitInto(doc, { width, height }, anchor) : null;
	const { doc: scaled, limited } = fit
		? scaleDoc(doc, fit.by)
		: { doc, limited: new Set<string>() };
	const moved = movedBy(scaled, fit ? fit.at : [-box.minX, -box.minY]);
	const next = filling.remadeIds.reduce(withPatternFilling, { ...moved, width, height });
	const isFilled = ({ pattern }: TGroup) =>
		pattern !== null &&
		pattern.box.minX <= NEARLY &&
		pattern.box.minY <= NEARLY &&
		pattern.box.maxX >= width - NEARLY &&
		pattern.box.maxY >= height - NEARLY;

	return {
		doc: fit ? withMotionsScaled(doc, next) : next,
		limited,
		// One that still covers the artboard has nothing to be told about.
		keptPatternIds: filling.keptIds.filter(
			(id) => !next.groups.some((group) => group.id === id && isFilled(group)),
		),
	};
};

// ---------------------------------------------------------------- fitting it to what's drawn

/** How many moments of the loop are looked at first, before looking closer around the farthest. */
const LOOKS = 48;

/** The moments of a loop an export would show, at the document's frame rate. */
const framesOf = ({ animation: { duration, framesPerSecond } }: TDoc) =>
	Math.max(Math.round(duration * framesPerSecond), 1);

/**
 * The box around what's drawn, through the whole loop when it moves: of the shapes named, or of
 * everything but the patterns that fill the artboard, which follow it. In whole pixels, and
 * empty (`null`) when none of it shows.
 */
export const artworkBox = (doc: TDoc, shapeIds: string[] | null = null): IBounds | null => {
	const filling = patternsFillingArtboard(doc).remadeIds;
	const leftOut = new Set(filling.flatMap((id) => membersOf(doc, id).map((shape) => shape.id)));
	const wanted = shapeIds && new Set(shapeIds);
	// What fills the artboard is left out, so it needn't be made again at every moment.
	const looked: TDoc = {
		...doc,
		animation: {
			...doc.animation,
			tracks: doc.animation.tracks.filter(
				(track) => !(filling.includes(track.shapeId) && isPatternTrack(track.property)),
			),
		},
	};
	const seen = new Map<number, IBounds>();
	const frameCount = framesOf(doc);
	const boxAt = (frame: number) => {
		let box = seen.get(frame);

		if (!box) {
			box = buildDisplayList(looked, frame / doc.animation.framesPerSecond)
				.groups.filter((group) => {
					const id = group.drawnWithId ?? group.shapeId;

					return !leftOut.has(id) && (!wanted || wanted.has(id));
				})
				.map(drawnBoxOf)
				.reduce(unionBounds, EMPTY_BOUNDS);
			seen.set(frame, box);
		}

		return box;
	};

	if (docMoves(doc)) {
		const step = Math.max(frameCount / LOOKS, 1);
		const looks = Array.from({ length: Math.ceil(frameCount / step) }, (_, i) =>
			Math.floor(i * step),
		);

		for (const frame of looks) {
			boxAt(frame);
		}

		if (step > 1) {
			// The farthest it gets each way is between two looks: every frame there is looked at.
			for (const reachOf of [
				(box: IBounds) => -box.minX,
				(box: IBounds) => -box.minY,
				(box: IBounds) => box.maxX,
				(box: IBounds) => box.maxY,
			]) {
				const farthest = looks.reduce((best, frame) =>
					reachOf(boxAt(frame)) > reachOf(boxAt(best)) ? frame : best,
				);
				const reach = Math.ceil(step);

				for (let near = farthest - reach; near <= farthest + reach; near++) {
					boxAt((near + frameCount) % frameCount);
				}
			}
		}
	} else {
		boxAt(0);
	}

	const box = [...seen.values()].reduce(unionBounds, EMPTY_BOUNDS);

	if (isEmptyBounds(box)) {
		return null;
	}

	// A hair over a pixel's edge (a rounding's worth) doesn't take the next pixel.
	const hair = 1e-3;
	const minX = Math.floor(box.minX + hair) + 0;
	const minY = Math.floor(box.minY + hair) + 0;

	return {
		minX,
		minY,
		maxX: Math.max(Math.ceil(box.maxX - hair), minX + 1),
		maxY: Math.max(Math.ceil(box.maxY - hair), minY + 1),
	};
};
