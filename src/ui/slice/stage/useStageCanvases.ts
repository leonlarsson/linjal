import { type RefObject, useLayoutEffect, useRef, useState } from "react";

import type { IPlacedSlice } from "#/doc/slice/placedSlice";
import type { TSlice } from "#/doc/slice/sliceSchema";
import { prefersCalm } from "#/lib/calm";
import { drawSlice, type ISlicePlace, isPastFine, isShownFine } from "#/render/slice/sliceDraw";
import { useSharpSlice } from "#/render/slice/sliceSharp";
import type { IPicturePlace } from "#/ui/patterns/usePictureView";

/** How many pixels to a px the picture has as it rests, at the most, and while something moves in it. */
const SHARPEST = 2;
const SHARPEST_MOVING = 1.25;
/** How long what moved takes to become what stays, in ms. */
const RESTED_MS = 180;

export const sharpnessOf = (density = 1) => Math.min(density || 1, SHARPEST);

interface IStageCanvases {
	slice: TSlice;
	placed: IPlacedSlice;
	room: { width: number; height: number };
	viewed: IPicturePlace;
	ask: () => void;
	/** The first picture's on the canvas, so what stood in for it can go. */
	onShown: () => void;
}

const placeAt = (at: IPicturePlace, by: number): ISlicePlace => ({
	x: at.left * by,
	y: at.top * by,
	scale: at.zoom * by,
});

/** The picture as it rests, and over it a canvas with only what moves, coarser and quicker to draw. */
export const useStageCanvases = ({ slice, placed, room, viewed, ask, onShown }: IStageCanvases) => {
	const still = useRef<HTMLCanvasElement>(null);
	const moving = useRef<HTMLCanvasElement>(null);
	const [opened] = useState(slice);
	/** What's on the canvas that stays, so it's only drawn when that's another. */
	const stays = useRef({ slice: null as TSlice | null, place: "", isStale: false });
	const fading = useRef<Animation | null>(null);
	const density = window.devicePixelRatio || 1;
	const sharpness = sharpnessOf(density);
	const movingSharpness = Math.min(density, SHARPEST_MOVING);

	/** A canvas as large as the room, so many pixels to a px, ready to be drawn on. */
	const contextOf = ({ current }: RefObject<HTMLCanvasElement | null>, by: number) => {
		const context = current?.getContext("2d");

		if (!current || !context) {
			return null;
		}

		const [width, height] = [room.width, room.height].map((side) => Math.round(side * by));

		if (current.width !== width || current.height !== height) {
			current.width = width;
			current.height = height;
		}

		context.setTransform(1, 0, 0, 1, 0, 0);
		context.clearRect(0, 0, width, height);

		return context;
	};
	/** The canvas over it, with nothing on it. */
	const startMoving = (by = movingSharpness) => {
		const context = contextOf(moving, by);

		if (context && moving.current) {
			fading.current?.cancel();
			fading.current = null;
			moving.current.hidden = false;
		}

		return context;
	};
	/** Puts it away softly, over the picture that stays, so that comes up without a jump. */
	const putAway = () => {
		const canvas = moving.current;

		if (!canvas || canvas.hidden || fading.current) {
			return;
		}

		if (prefersCalm()) {
			canvas.hidden = true;

			return;
		}

		const fade = canvas.animate([{ opacity: 1 }, { opacity: 0 }], {
			duration: RESTED_MS,
			easing: "ease-out",
			fill: "forwards",
		});
		fading.current = fade;
		fade.onfinish = () => {
			canvas.hidden = true;
			fade.cancel();
			fading.current = null;
		};
	};
	const placeNow = [viewed.left, viewed.top, viewed.zoom, room.width, room.height].join();
	const viewedAt = placeAt(viewed, sharpness);
	const isClose = room.width > 0 && isPastFine(slice, viewedAt.scale);
	/** What's looked at from close by, from the patterns' own shapes: pictures would be blurred there. */
	const sharp = useSharpSlice(
		slice,
		isClose
			? {
					...viewedAt,
					width: Math.round(room.width * sharpness),
					height: Math.round(room.height * sharpness),
				}
			: null,
	);
	const isThere = () => stays.current.slice === slice && stays.current.place === placeNow;
	const drawStill = () => {
		const context = contextOf(still, sharpness);

		if (context) {
			drawSlice(context, slice, viewedAt, { placed });

			if (sharp) {
				context.setTransform(1, 0, 0, 1, 0, 0);
				context.drawImage(sharp, 0, 0);
			}

			stays.current = { slice, place: placeNow, isStale: false };
		}
	};
	const showStill = () => {
		if (!isThere()) {
			drawStill();
		}
	};
	const goStale = () => {
		stays.current.isStale = true;
	};
	useLayoutEffect(() => {
		if (sharp) {
			goStale();
			ask();
		}
	}, [sharp]);

	const rest = () => {
		if (isThere() && stays.current.isStale && moving.current?.hidden && still.current) {
			startMoving(sharpness)?.drawImage(still.current, 0, 0);
		}

		if (!isThere() || stays.current.isStale) {
			drawStill();
		}

		if (still.current) {
			still.current.style.visibility = "";
		}

		putAway();

		if (isShownFine(slice) || slice !== opened) {
			onShown();
		}
	};

	return {
		still,
		moving,
		startMoving,
		/** Where what moves is drawn, on its coarser canvas. */
		movingPlace: (at: IPicturePlace) => placeAt(at, movingSharpness),
		showStill,
		goStale,
		rest,
	};
};

export type TStageCanvases = ReturnType<typeof useStageCanvases>;
