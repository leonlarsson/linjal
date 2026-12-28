import type { TBlockPose, TPixelFrame, TPlacedBlock } from "./schema";
import { keptRotation } from "./turnedBlock";

/**
 * A block from one frame to the next. It's one block all along: what it is in the first frame, and in
 * each frame it's changed in how it is from there on, until the next it's changed in, as a painted
 * layer holds its drawing. Everything that can be set about a block can differ, where it stands, its
 * size and a 3D one's angle alike; what's painted on it goes with it in all of them.
 */

/** A block as it is in the frames it's changed in, kept, so the same one is the same object. */
const posed = new WeakMap<TBlockPose, { from: TPlacedBlock; placed: TPlacedBlock }>();

const inPose = (from: TPlacedBlock, pose: TBlockPose): TPlacedBlock => {
	const known = posed.get(pose);

	if (known?.from === from) {
		return known.placed;
	}

	const { frameId: _, isBetween: __, ...how } = pose;
	// One that stands straight in a frame doesn't say so, nor one whose light is its own.
	const placed = { ...from, rotation: undefined, light: undefined, isStill: undefined, ...how };
	posed.set(pose, { from, placed });

	return placed;
};

/** A block as it is in a frame; in the first unless given. */
export const blockInFrame = (
	placed: TPlacedBlock,
	frames: readonly TPixelFrame[],
	frameId = frames[0]?.id,
): TPlacedBlock => {
	const poses = placed.inFrames;

	if (!poses || poses.length === 0) {
		return placed;
	}

	for (let i = frames.findIndex(({ id }) => id === frameId); i >= 0; i--) {
		const pose = poses.find((one) => one.frameId === frames[i].id);

		if (pose) {
			return inPose(placed, pose);
		}
	}

	return placed;
};

/** Blocks as they are in a frame; the same list where none of them ever changes. */
export const blocksInFrame = (
	blocks: readonly TPlacedBlock[],
	frames: readonly TPixelFrame[],
	frameId?: string,
): readonly TPlacedBlock[] =>
	blocks.some(({ inFrames = [] }) => inFrames.length > 0)
		? blocks.map((placed) => blockInFrame(placed, frames, frameId))
		: blocks;

/** Every look a block has in one frame or another: what has to be built to draw them all. */
export const looksOfBlock = (placed: TPlacedBlock) => [
	placed,
	...(placed.inFrames ?? []).map((pose) => inPose(placed, pose)),
];

const poseOf = (
	{ x, y, size, isFlipped, rotation, version, seed, sets, light, isStill }: TPlacedBlock,
	frameId: string,
): TBlockPose => ({
	frameId,
	x,
	y,
	size,
	isFlipped,
	...(rotation && { rotation }),
	version,
	seed,
	sets,
	...(light && { light }),
	...(isStill && { isStill }),
});

/** The same change made to another pose: moved as far, and with the same of its settings set. */
const changedAlike = (how: TBlockPose, before: TPlacedBlock, after: TPlacedBlock): TBlockPose => {
	const sets = { ...how.sets };

	for (const id of new Set([...Object.keys(before.sets), ...Object.keys(after.sets)])) {
		if (!(id in after.sets)) {
			delete sets[id];
		} else if (after.sets[id] !== before.sets[id]) {
			sets[id] = after.sets[id];
		}
	}

	return {
		...how,
		x: how.x + after.x - before.x,
		y: how.y + after.y - before.y,
		size: after.size === before.size ? how.size : after.size,
		isFlipped: after.isFlipped === before.isFlipped ? how.isFlipped : after.isFlipped,
		rotation: after.rotation === before.rotation ? how.rotation : after.rotation,
		version: after.version === before.version ? how.version : after.version,
		seed: after.seed === before.seed ? how.seed : after.seed,
		light: after.light === before.light ? how.light : after.light,
		isStill: after.isStill === before.isStill ? how.isStill : after.isStill,
		sets,
	};
};

export interface IPosing {
	frames: readonly TPixelFrame[];
	/** The frame it's changed in. */
	frameId: string;
	/** In every frame alike, and not from this one on. */
	isAll?: boolean;
}

/** A block changed to how `after` has it in a frame; `after` is that block as it was there, changed. */
export const withBlockChanged = (
	placed: TPlacedBlock,
	after: TPlacedBlock,
	{ frames, frameId, isAll = false }: IPosing,
): TPlacedBlock => {
	const { inFrames, ...own } = after;
	const poses = placed.inFrames ?? [];
	const isFirst = frames.length < 2 || frameId === frames[0].id;

	if (isAll && poses.length > 0) {
		const before = blockInFrame(placed, frames, frameId);
		const { frameId: _, ...base } = changedAlike(poseOf(placed, frameId), before, after);

		return {
			...own,
			...base,
			inFrames: poses.map((pose) => changedAlike(pose, before, after)),
		};
	}

	const others = poses.filter((pose) => pose.frameId !== frameId);

	if (isAll || isFirst) {
		return others.length > 0 ? { ...own, inFrames: others } : own;
	}

	const { frameId: _, ...base } = poseOf(placed, frameId);

	return { ...own, ...base, inFrames: inOrder([...others, poseOf(after, frameId)], frames) };
};

const inOrder = (poses: TBlockPose[], frames: readonly TPixelFrame[]) => {
	const placeOf = new Map(frames.map(({ id }, i) => [id, i]));

	return poses.sort((a, b) => (placeOf.get(a.frameId) ?? 0) - (placeOf.get(b.frameId) ?? 0));
};

/** The same block in every frame, as it is in this one. */
export const heldStill = (
	placed: TPlacedBlock,
	frames: readonly TPixelFrame[],
	frameId: string,
): TPlacedBlock => {
	const { inFrames: _, ...still } = blockInFrame(placed, frames, frameId);

	return still;
};

/** The frames a block is changed in, by their places, the first among them; not the steps between them. */
export const changesOf = (placed: TPlacedBlock, frames: readonly TPixelFrame[]) => {
	const ids = new Set(
		(placed.inFrames ?? []).flatMap(({ frameId, isBetween }) => (isBetween ? [] : [frameId])),
	);

	return frames.flatMap(({ id }, i) => (i === 0 || ids.has(id) ? [i] : []));
};

/** The last change before a frame, if there are frames between the two to fill; else null. */
export const gapBefore = (
	placed: TPlacedBlock,
	frames: readonly TPixelFrame[],
	frameId: string,
) => {
	const to = frames.findIndex(({ id }) => id === frameId);
	const changes = changesOf(placed, frames);
	const from = changes.filter((i) => i < to).at(-1);

	return from !== undefined && changes.includes(to) && to - from > 1 ? { from, to } : null;
};

/** A setting that's a number, and how it goes from one to another. */
export interface INumberSet {
	id: string;
	step: number;
	valueIn: (placed: TPlacedBlock) => number;
}

/**
 * The frames between a change and the one before it, each a step of the way: where it stands, its size
 * and every setting that's a number, as the numbers read: from 0 to 355 is nearly the whole way round.
 * What isn't a number changes when it's there. Steps worked out before are worked out again.
 */
export const withGapFilled = (
	placed: TPlacedBlock,
	frames: readonly TPixelFrame[],
	frameId: string,
	numbers: readonly INumberSet[],
): TPlacedBlock => {
	const gap = gapBefore(placed, frames, frameId);

	if (!gap) {
		return placed;
	}

	const [first, last] = [gap.from, gap.to].map((i) => blockInFrame(placed, frames, frames[i].id));
	const filled = new Set(frames.slice(gap.from + 1, gap.to).map(({ id }) => id));
	const poses = (placed.inFrames ?? []).filter((pose) => !filled.has(pose.frameId));

	for (let i = gap.from + 1; i < gap.to; i++) {
		const share = (i - gap.from) / (gap.to - gap.from);
		const between = (a: number, b: number) => a + (b - a) * share;
		const sets = { ...first.sets };

		for (const { id, step, valueIn } of numbers) {
			const [a, b] = [valueIn(first), valueIn(last)];

			if (a !== b) {
				sets[id] = Number((Math.round(between(a, b) / step) * step).toFixed(4));
			}
		}

		poses.push({
			...poseOf(first, frames[i].id),
			x: Math.round(between(first.x, last.x)),
			y: Math.round(between(first.y, last.y)),
			size: Math.round(between(first.size, last.size) * 20) / 20,
			rotation: keptRotation(between(first.rotation ?? 0, last.rotation ?? 0)),
			sets,
			isBetween: true,
		});
	}

	return { ...placed, inFrames: inOrder(poses, frames) };
};

/** Once round over all the frames, from how it stands in the first, so it goes on without a jump. */
export const withFullTurn = (
	placed: TPlacedBlock,
	frames: readonly TPixelFrame[],
	{ id, valueIn }: INumberSet,
): TPlacedBlock => {
	const start = valueIn(placed);
	const inFrames = frames.slice(1).map((frame, i): TBlockPose => {
		const here = blockInFrame(placed, frames, frame.id);
		const turn = Math.round(start + (360 * (i + 1)) / frames.length) % 360;
		const pose = poseOf({ ...here, sets: { ...here.sets, [id]: turn } }, frame.id);

		return i < frames.length - 2 ? { ...pose, isBetween: true } : pose;
	});

	return { ...placed, inFrames };
};

const isSameLook = (a: TPlacedBlock, b: TPlacedBlock) =>
	JSON.stringify(poseOf(a, "")) === JSON.stringify(poseOf(b, ""));

/** A block whose picture gets other frames, or the same in another order: each shows it as it did. */
export const withOtherFrames = (
	placed: TPlacedBlock,
	before: readonly TPixelFrame[],
	after: readonly TPixelFrame[],
): TPlacedBlock => {
	if (!placed.inFrames || placed.inFrames.length === 0) {
		return placed;
	}

	const known = new Set(before.map(({ id }) => id));
	const own = new Map(placed.inFrames.map((pose) => [pose.frameId, pose]));
	let shown = blockInFrame(placed, before, after.find(({ id }) => known.has(id))?.id);
	const { inFrames: _, ...start } = shown;
	const poses: TBlockPose[] = [];

	for (const { id } of after.slice(1)) {
		const was = known.has(id) ? blockInFrame(placed, before, id) : shown;

		if (own.has(id) || !isSameLook(was, shown)) {
			poses.push({ ...poseOf(was, id), ...(own.get(id)?.isBetween && { isBetween: true }) });
			shown = was;
		}
	}

	return poses.length > 0 ? { ...start, inFrames: poses } : start;
};
