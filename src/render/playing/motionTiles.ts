import { buildDisplayList } from "#/doc/display/buildDisplayList";
import {
	boxOfOwners,
	whyMotionIsOff,
	withoutReadyMotions,
	withReadyMotions,
} from "#/doc/readyMotions";
import { type TDoc } from "#/doc/schema";
import { type TReadyMotion } from "#/doc/schema/animation";
import type { TMatrix } from "#/lib/math";

import { drawDisplayList } from "../canvas/drawCanvas";

/**
 * A drawing moving in many ways at once, each in a small picture: which frames are drawn, and
 * when. It runs in a worker (`motionTilesWorker.ts`), so however heavy the drawing is, the page
 * goes on; or in the page where there's none. Only the pictures in view are drawn, in turn, and
 * the next round waits until the page has shown the last, so a slow computer sees fewer frames
 * of each rather than falling behind.
 */

export interface ITilesJob {
	doc: TDoc;
	/** What the drawing has already and is shown without. */
	inPlaceOf: TReadyMotion[];
	/** One for each picture. */
	motions: { motion: TReadyMotion; loopLength: number }[];
	/** The pictures' size in screen pixels. */
	width: number;
	height: number;
	/** One telling frame of each instead of the loop: for who asked for less motion. */
	isStill: boolean;
}

export type TTilesRequest =
	| { kind: "job"; job: ITilesJob }
	| { kind: "show"; motionIds: string[] }
	/** The page has shown what it was sent. */
	| { kind: "shown" };

export type TTilesReply =
	/** Why a motion can't be put on this drawing, or null when it can. */
	| { kind: "known"; motionId: string; whyOff: string | null }
	| { kind: "frames"; frames: { motionId: string; image: ImageBitmap }[] };

/** The most often a picture changes: more isn't seen at this size, and costs as much again. */
const FRAMES_PER_SECOND = 30;

/** How long a round of drawing lasts at most, in milliseconds, before the page is shown it. */
const ROUND_BUDGET = 60;

/**
 * How long it rests after a round that took longer than a frame, as a share of what it took: the
 * drawing also plays large on the canvas, and the small pictures of one with hundreds of shapes
 * take half of its frames.
 */
const REST_SHARE = 2;

/** How much of a picture's side is left round the drawing, for what swings out past it. */
const MARGIN = 0.14;

interface ITile {
	doc: TDoc;
	/** The frame that says most about it by itself. */
	tellingTime: number;
}

export const createTilePlayer = (
	reply: (message: TTilesReply, transfer: Transferable[]) => void,
) => {
	let job: ITilesJob | null = null;
	let base: TDoc | null = null;
	let view: TMatrix = [1, 0, 0, 1, 0, 0];
	let ground: string | null = null;
	let shownIds: string[] = [];
	let nextId = "";
	let isWaiting = false;
	let timer: ReturnType<typeof setTimeout> | undefined;
	let started = 0;
	let canvas: OffscreenCanvas | null = null;
	const tiles = new Map<string, ITile | null>();
	const drawnStill = new Set<string>();

	const start = (next: ITilesJob) => {
		job = next;
		tiles.clear();
		drawnStill.clear();
		isWaiting = false;
		started = performance.now();
		canvas = new OffscreenCanvas(next.width, next.height);
		base = withoutReadyMotions(next.doc, next.inPlaceOf);
		const { minX, minY, maxX, maxY } = boxOfOwners(base, next.motions[0]?.motion.ownerIds ?? []);
		const [across, down] = [Math.max(maxX - minX, 1), Math.max(maxY - minY, 1)];
		const zoom = Math.min(
			(next.width * (1 - 2 * MARGIN)) / across,
			(next.height * (1 - 2 * MARGIN)) / down,
		);
		view = [
			zoom,
			0,
			0,
			zoom,
			next.width / 2 - ((minX + maxX) / 2) * zoom,
			next.height / 2 - ((minY + maxY) / 2) * zoom,
		];
		ground = base.background.isTransparent ? null : base.background.color;
	};

	/** Works out one picture's motion, the first time it's wanted. */
	const prepare = (motionId: string) => {
		const wanted = job?.motions.find(({ motion }) => motion.motionId === motionId);

		if (!job || !base || !wanted) {
			return;
		}

		const { motion, loopLength } = wanted;
		const whyOff = whyMotionIsOff(base, motion);
		reply({ kind: "known", motionId, whyOff }, []);
		tiles.set(
			motionId,
			whyOff === null
				? {
						doc: withReadyMotions(
							{ ...base, animation: { ...base.animation, duration: loopLength } },
							[motion],
							[],
						),
						tellingTime: Math.min(motion.startTime + motion.length * 0.5, loopLength / 2),
					}
				: null,
		);
	};

	const drawFrame = (motionId: string, time: number) => {
		const tile = tiles.get(motionId);
		// Drawn on as a page's canvas is, the same as everywhere the display list is drawn.
		const ctx = canvas?.getContext("2d") as unknown as CanvasRenderingContext2D | null;

		if (!tile || !ctx || !canvas) {
			return null;
		}

		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.clearRect(0, 0, canvas.width, canvas.height);

		if (ground) {
			ctx.fillStyle = ground;
			ctx.fillRect(0, 0, canvas.width, canvas.height);
		}

		drawDisplayList(ctx, buildDisplayList(tile.doc, time), view, { clipsToArtboard: false });

		return { motionId, image: canvas.transferToImageBitmap() };
	};

	/**
	 * The pictures to draw now. Until each has been worked out it's one at a time, so all of them
	 * show something soon; then they take turns for as long as a round lasts, from where the last
	 * one stopped, so a drawing that's slow to draw moves in all of them, only less smoothly.
	 */
	const nextFrames = (isStill: boolean) => {
		const began = performance.now();
		const unknown = shownIds.find((id) => !tiles.has(id));

		if (unknown) {
			prepare(unknown);
		}

		const from = Math.max(shownIds.indexOf(nextId), 0);
		const frames = [];

		for (const id of unknown ? [unknown] : [...shownIds.slice(from), ...shownIds.slice(0, from)]) {
			const tile = tiles.get(id);

			if (!tile || (isStill && drawnStill.has(id))) {
				continue;
			}

			if (performance.now() - began > ROUND_BUDGET && !unknown) {
				nextId = id;
				break;
			}

			drawnStill.add(id);
			const time = ((began - started) / 1000) % tile.doc.animation.duration;
			const frame = drawFrame(id, isStill || unknown ? tile.tellingTime : time);

			if (frame) {
				frames.push(frame);
			}
		}

		return { frames, isWorking: unknown !== undefined };
	};

	const round = () => {
		timer = undefined;

		if (!job || isWaiting) {
			return;
		}

		const { isStill } = job;
		const { frames, isWorking } = nextFrames(isStill);
		const now = performance.now();
		const took = now - lastRound;
		restsUntil = took > 1000 / FRAMES_PER_SECOND ? now + took * REST_SHARE : now;

		if (frames.length > 0) {
			isWaiting = true;
			reply(
				{ kind: "frames", frames },
				frames.map(({ image }) => image),
			);
		} else if (isWorking || (!isStill && shownIds.some((id) => tiles.get(id)))) {
			schedule(0);
		}
	};
	let lastRound = 0;
	let restsUntil = 0;
	const schedule = (wait: number) => {
		if (timer === undefined) {
			timer = setTimeout(() => {
				lastRound = performance.now();
				round();
			}, wait);
		}
	};

	return {
		handle: (request: TTilesRequest) => {
			if (request.kind === "job") {
				start(request.job);
				schedule(0);
			} else if (request.kind === "show") {
				shownIds = request.motionIds;
				schedule(0);
			} else {
				isWaiting = false;
				const isBusy = shownIds.some((id) => !tiles.has(id));
				const now = performance.now();
				const wait = Math.max(1000 / FRAMES_PER_SECOND - (now - lastRound), restsUntil - now, 4);
				schedule(isBusy ? 0 : wait);
			}
		},
		stop: () => {
			job = null;
			clearTimeout(timer);
		},
	};
};
