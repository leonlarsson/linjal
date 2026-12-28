import { useEffect, useMemo, useRef, useState } from "react";

import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import type { IPatternPicture } from "#/editor/patterns/patternLink";
import { onSheet } from "#/editor/patterns/prints";
import { keepOnHotReload } from "#/lib/hot";
import { type IWholeWork, makeWhole } from "#/render/pictures/smallPictures";
import { startPatternWorker } from "#/render/workers/startPatternWorker";
import { NotWantedError, openWorkerPool } from "#/render/workers/workerPool";

import { axesOf, type IAxes, readAt, shareOn, valueOn, writeAt } from "./playedAxes";
import type { TInHand } from "./useInHand";

const pool = keepOnHotReload("playedPictures", () =>
	openWorkerPool<{ work: IWholeWork }, IWholeWork, ImageBitmap>({
		start: startPatternWorker,
		workOf: ({ work }) => work,
		makeHere: makeWhole,
		workers: 2,
		restMs: 20_000,
	}),
);

/** How many pixels it's drawn in while it's played, and how long it takes to come to where the hand is, in ms. */
const PLAYED_PIXELS = 392_000;
const LAG = 110;
const playedWidth = (shape: number) => Math.round(Math.sqrt(PLAYED_PIXELS * shape));
const WIDEST = 2560;
/** How long another picture takes to come in over the last, in ms: as all of the page does (`--swap`). */
const SWAP_MS = 450;
/** One that's played is quicker. */
const PLAYED_MS = 170;
/** How long a hand that stretches it is still before it has stopped, in ms. */
const REST_MS = 120;

/** How finely two drawings are looked at, and in how many squares a side they're compared. */
const LOOK_PIXELS = 256;
const LOOK_SQUARES = 32;

/** The middle of a picture as the average colors of its squares: read off it any coarser, thin lines come and go. */
const middleOf = (image: CanvasImageSource & { width: number; height: number }, shape: number) => {
	const size = { width: LOOK_PIXELS, height: LOOK_PIXELS };
	const canvas = Object.assign(document.createElement("canvas"), size);
	const context = canvas.getContext("2d", { willReadFrequently: true });
	const squares = new Float32Array(LOOK_SQUARES * LOOK_SQUARES * 3);

	if (!context) {
		return squares;
	}

	const wide = Math.min(image.width, image.height * shape);
	context.imageSmoothingQuality = "high";
	context.drawImage(
		image,
		(image.width - wide) / 2,
		(image.height - wide / shape) / 2,
		...([wide, wide / shape, 0, 0, LOOK_PIXELS, LOOK_PIXELS] as const),
	);
	const { data } = context.getImageData(0, 0, LOOK_PIXELS, LOOK_PIXELS);
	const side = LOOK_PIXELS / LOOK_SQUARES;

	for (let at = 0; at < data.length; at += 4) {
		const [x, y] = [(at / 4) % LOOK_PIXELS, Math.floor(at / 4 / LOOK_PIXELS)];
		const square = (Math.floor(y / side) * LOOK_SQUARES + Math.floor(x / side)) * 3;

		for (let channel = 0; channel < 3; channel++) {
			squares[square + channel] += data[at + channel] / side ** 2;
		}
	}

	return squares;
};

/** Whether a pattern laid out for a size that's all but the same has other shapes: they'd flicker as it's stretched. */
const isAnother = (before: HTMLCanvasElement, after: ImageBitmap) => {
	const shape = Math.min(before.width / before.height, after.width / after.height);
	const [one, other] = [middleOf(before, shape), middleOf(after, shape)];
	const mean = one.reduce((sum, value) => sum + value, 0) / one.length;
	let [apart, own] = [0, 1];
	one.forEach((value, at) => {
		apart += Math.abs(value - other[at]);
		own += Math.abs(value - mean);
	});

	return apart / own > 0.17;
};

interface IPlace {
	x: number;
	y: number;
}

/** What a hand can move without making another picture of it: a light, a sun, a middle, the land. */
const hasHold = ({ across }: IAxes) => across.kind === "place" || across.path === "fieldShift";

interface IPlayedOptions {
	/** How wide a picture hangs for its height, on its sheet or as it's been stretched. */
	shape: number;
	/** There's a ready-made picture of what's in hand, so nothing is drawn of it until it's played. */
	isReady: boolean;
	/** That picture is on its way: what's on show stays until it's there. */
	isComing: boolean;
	/** Told each picture as it's shown, before it is, and what it's of. */
	onShow: (image: ImageBitmap, picture: IPatternPicture) => void;
}

/**
 * The pattern in hand on one canvas, drawn again by a worker for wherever a hand is on it: as many
 * times a second as this pattern can be, the last fading into the next where that's few, and
 * finely once the hand rests. Nothing's drawn while nothing changes.
 */
export const usePlayed = (hand: TInHand, { shape, isReady, isComing, onShow }: IPlayedOptions) => {
	const canvas = useRef<HTMLCanvasElement>(null);
	const { settings, grid, motion } = hand.picture;
	const axes = useMemo(() => axesOf(settings), [settings]);
	const start = useMemo(
		(): IPlace => ({
			x: shareOn(axes.across, readAt(settings, axes.across.path) ?? axes.across.from),
			y: shareOn(axes.down, readAt(settings, axes.down.path) ?? axes.down.from),
		}),
		[axes],
	);
	/** Where it's asked to go, which the picture follows a little behind. */
	const [target, setTarget] = useState(start);
	const [isDrawn, setDrawn] = useState(false);
	/** The picture that's drawn, finely, as it is in hand. */
	const [drawn, setDrawnPicture] = useState<{ of: IPatternPicture; image: ImageBitmap } | null>(
		null,
	);
	// In a grid there's nothing to take hold of, and what has keyframes goes by those.
	const isHeldByHand = hasHold(axes) && !isComing && !grid.enabled && !motion?.tracks.length;
	const run = useRef({
		now: start,
		target: start,
		played: null as TPatternSettings | null,
		picture: hand.picture as IPatternPicture,
		axes,
		time: 0,
		asked: 0,
		shown: 0,
		inWork: 0,
		shownAt: 0,
		fade: 0,
		settle: 0,
		isHidden: true,
		isLeft: false,
		/** The keyboard has moved it, so a mouse lying over it doesn't until that's done. */
		isByKeys: false,
		/** It's being stretched: what it's to be drawn as next. */
		laidOut: null as IPatternPicture | null,
		/** Its shapes are others for every size, so it's drawn again only when the hand stops. */
		isRestless: false,
		/** How many times it has been drawn for this stretch, or null between two. */
		laidOutTimes: null as number | null,
		rest: 0,
		/** What was played has just been kept, so the picture that comes into hand is the one being drawn. */
		isKept: false,
	});

	const settingsAt = ({ x, y }: IPlace) => {
		const { picture, axes: by } = run.current;
		const across = writeAt(picture.settings, by.across.path, valueOn(by.across, x));

		return writeAt(across, by.down.path, valueOn(by.down, y));
	};

	const show = (image: ImageBitmap, isStretching: boolean) => {
		const { current } = run;
		const element = canvas.current;
		const context = element?.getContext("2d");

		if (!element || !context) {
			return;
		}

		cancelAnimationFrame(current.fade);
		const now = performance.now();
		const since = now - current.shownAt;
		current.shownAt = now;

		if (element.width !== image.width || element.height !== image.height) {
			// What's there stays under it while it's fitted to the new size.
			const before = document.createElement("canvas");
			before.width = element.width;
			before.height = element.height;
			before.getContext("2d")?.drawImage(element, 0, 0);
			element.width = image.width;
			element.height = image.height;
			// Of another shape it would only be seen stretched.
			const isAlike =
				Math.abs(before.width * image.height - before.height * image.width) <
				0.02 * before.width * image.height;

			if (isStretching && current.laidOutTimes !== null) {
				// The first is another shape than the sheet it hung on, which says nothing yet.
				current.isRestless ||= current.laidOutTimes > 0 && isAnother(before, image);
				current.laidOutTimes += 1;
			}

			if (isAlike || current.isRestless) {
				// As it was seen there till now: it covers its place.
				const scale = Math.max(image.width / before.width, image.height / before.height);
				const [wide, tall] = [before.width * scale, before.height * scale];
				context.drawImage(before, (image.width - wide) / 2, (image.height - tall) / 2, wide, tall);
			}
		}

		if (current.isHidden) {
			// What was there before it was put away isn't what it comes in over.
			current.isHidden = false;
			context.clearRect(0, 0, element.width, element.height);
		}

		setDrawn(true);
		const isStill = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
		const isSwap = !current.played && since > PLAYED_MS;
		// With this picture the page is seen at all: it's there at once.
		const isFirst = element.closest("[data-held]") !== null;
		const lasts =
			since < 45 || isStill || isFirst || (isStretching && !current.isRestless)
				? 0
				: isSwap
					? SWAP_MS
					: Math.min(since, PLAYED_MS);
		const begun = performance.now();
		let last = 0;
		const step = (time: number) => {
			const gone = lasts === 0 ? 1 : Math.min(Math.max((time - begun) / lasts, 0), 1);
			// As the page's own colors change beside it.
			const share = isSwap ? gone * gone * (3 - 2 * gone) : gone;
			context.globalAlpha = share >= 1 ? 1 : (share - last) / (1 - last);
			context.drawImage(image, 0, 0);
			context.globalAlpha = 1;
			last = share;

			if (gone < 1) {
				current.fade = requestAnimationFrame(step);
			}
		};
		step(begun);
	};

	const draw = (wanted: TPatternSettings, width: number, isStretching = false) => {
		const { current } = run;
		const { picture } = current;
		current.asked += 1;
		const at = current.asked;
		current.inWork += 1;
		pool
			.ask({
				work: {
					kind: "whole",
					picture: isStretching ? picture : onSheet({ ...picture, settings: wanted }, shape),
					width,
				},
			})
			.then((image) => {
				if (at > current.shown) {
					current.shown = at;
					onShow(image, { ...picture, settings: wanted });
					show(image, isStretching);

					if (wanted === picture.settings) {
						setDrawnPicture({ of: picture, image });
					}
				}
			})
			.catch((error) => {
				if (!(error instanceof NotWantedError)) {
					throw error;
				}
			})
			.finally(() => {
				current.inWork -= 1;
				// A hand may have moved on since.
				tick();

				if (!current.isRestless) {
					layOutNext();
				}
			});
	};

	const fullWidth = () => {
		// It covers its place, which is a little narrower or lower than the sheet.
		const { clientWidth = 1440, clientHeight = 0 } = canvas.current?.parentElement ?? {};
		const wide = Math.max(clientWidth, clientHeight * shape) * window.devicePixelRatio;

		return Math.min(Math.round(wide), WIDEST);
	};

	/** It's as it was again, before a hand was on it. */
	const letGo = () => {
		const { current } = run;
		current.played = null;
		window.clearTimeout(current.settle);

		if (isReady) {
			setDrawn(false);
			current.isHidden = true;
		} else {
			draw(current.picture.settings, fullWidth());
		}
	};

	const tick = () => {
		const { current } = run;

		if (current.inWork > 1) {
			return;
		}

		const time = performance.now();
		const near = 1 - Math.exp(-Math.min(time - current.time, 400) / LAG);
		current.time = time;
		const { now, target: to } = current;
		const left = Math.hypot(to.x - now.x, to.y - now.y);

		if (left < 0.0005) {
			current.now = to;

			if (current.isLeft && current.played) {
				letGo();
			}

			return;
		}

		current.now =
			left < 0.006 ? to : { x: now.x + (to.x - now.x) * near, y: now.y + (to.y - now.y) * near };
		current.played = settingsAt(current.now);
		draw(current.played, Math.min(playedWidth(shape), fullWidth()));
		window.clearTimeout(current.settle);
		current.settle = window.setTimeout(() => {
			if (current.played) {
				draw(current.played, fullWidth());
			}
		}, 260);
	};

	const moveTo = (to: IPlace, isByKeys = false) => {
		const { current } = run;

		if (!isHeldByHand || (current.isByKeys && !isByKeys)) {
			return;
		}

		current.isByKeys = isByKeys;
		current.isLeft = false;

		if (current.time === 0 || performance.now() - current.time > 400) {
			current.time = performance.now() - 30;
		}

		current.target = to;
		setTarget(to);
		tick();
	};

	const layOutNext = () => {
		const { current } = run;
		const { laidOut } = current;

		if (!laidOut || current.inWork > 0) {
			return;
		}

		current.laidOut = null;
		current.picture = laidOut;
		const shape = laidOut.width / laidOut.height;
		draw(laidOut.settings, Math.min(playedWidth(shape), fullWidth()), true);
	};

	/** What's seen: what's in hand, with what's been played. */
	const seen = (): IPatternPicture => {
		const { current } = run;
		const isPlayed = current.played && !current.isLeft && !hand.isFromBefore;

		return isPlayed
			? { ...current.picture, settings: settingsAt(current.target) }
			: current.picture;
	};

	/** Drawn in another size as it's stretched: as often as it can be, or once the hand stops. */
	const layOut = (picture: IPatternPicture) => {
		const { current } = run;
		Object.assign(current, { played: null, now: current.target, laidOut: picture });
		window.clearTimeout(current.settle);
		window.clearTimeout(current.rest);

		if (current.laidOutTimes === null) {
			Object.assign(current, { laidOutTimes: 0, isRestless: false });
		}

		if (current.isRestless) {
			current.rest = window.setTimeout(layOutNext, REST_MS);
		} else {
			layOutNext();
		}
	};

	/** As it's been stretched is how it's in hand. */
	const keepLaidOut = () => {
		const { current } = run;
		const kept = current.laidOut ?? current.picture;
		window.clearTimeout(current.rest);
		Object.assign(current, { laidOut: null, laidOutTimes: null, picture: kept, isKept: true });
		draw(kept.settings, fullWidth(), true);
		hand.change(kept);
	};

	/** The hand is off it. Someone's own pattern goes back to how they had it; a print stays as it was left. */
	const leave = () => {
		const { current } = run;

		if (current.played && hand.isFromBefore && !current.isByKeys) {
			current.isLeft = true;
			current.target = start;
			setTarget(start);
			tick();
		}
	};

	/**
	 * What's been played becomes what's in hand, as it will be once the picture has come there. Of
	 * someone's own pattern that's only what the keys made of it: it's opened as they had it.
	 */
	const keep = () => {
		const { current } = run;
		const isPlayed = current.played || current.now !== current.target;

		if (isPlayed && !current.isLeft && (current.isByKeys || !hand.isFromBefore)) {
			current.now = current.target;
			current.isByKeys = false;
			const kept = { ...current.picture, settings: settingsAt(current.target) };
			current.played = null;
			current.picture = kept;
			current.isKept = true;
			window.clearTimeout(current.settle);
			draw(kept.settings, fullWidth());
			hand.change(kept);
		}
	};

	useEffect(() => {
		const { current } = run;

		if (current.isKept && current.picture === hand.picture) {
			current.isKept = false;
			Object.assign(current, { axes, now: start, target: start });
			setTarget(start);

			return;
		}

		// Whatever's still being drawn is of another picture: it's never shown, nor begun on.
		window.clearTimeout(current.settle);
		current.shown = current.asked;
		pool.letGo(() => true);
		Object.assign(current, {
			picture: hand.picture,
			axes,
			now: start,
			target: start,
			played: null,
			isLeft: false,
			isByKeys: false,
			isKept: false,
		});
		setTarget(start);

		if (isReady) {
			setDrawn(false);
			current.isHidden = true;
		} else if (!isComing) {
			draw(hand.picture.settings, fullWidth());
		}
	}, [hand.picture, isReady, isComing, shape]);
	useEffect(
		() => () => {
			cancelAnimationFrame(run.current.fade);
			window.clearTimeout(run.current.settle);
			window.clearTimeout(run.current.rest);
			pool.letGo(() => true);
		},
		[],
	);

	return {
		canvas,
		axes,
		target,
		isHeldByHand,
		isDrawn,
		drawn: drawn?.of === hand.picture ? drawn.image : null,
		moveTo,
		leave,
		keep,
		seen,
		layOut,
		keepLaidOut,
	};
};
