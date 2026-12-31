import { allInLoop } from "#/doc/gradients/gradientLoop";
import type { TGradient } from "#/doc/gradients/gradientSchema";
import { heardBy } from "#/doc/gradients/gradientSound";
import { trailOf } from "#/doc/gradients/gradientTrails";
import { newDoc } from "#/doc/makers";
import type { ISize } from "#/lib/size";

import { breathe } from "../exports/breathe";
import { canvasToBlob, largestInCanvas } from "../exports/canvasLimits";
import type { IFrameMaker } from "../exports/exportFrames";
import { exportGif } from "../exports/exportGif";
import { exportVideo } from "../exports/exportVideo";
import {
	type IExportMade,
	type IExportWork,
	makeFromList,
	type TExportThing,
} from "../exports/exportWork";
import type { TVideoQuality } from "../exports/formats";

import { createGradientEngine } from "./engine";
import { gradientStudio } from "./gradientStudio";
import { needPatternMaps } from "./patternMaps";
import { type ISong, partOfSong } from "./song";

/** The most pixels a browser draws in WebGL, which is 8K: 7680 × 4320. */
const MOST_PIXELS = 7680 * 4320;
const MOST_SIDE = 8192;

/** A picture larger than this leaves too much behind on the card, so all of that is given back. */
const MOST_KEPT_PIXELS = 4_000_000;

/** How many looks at it a file is averaged from, so its edges are smooth: a still one, and each frame of a film. */
const PICTURE_LOOKS = 12;
const FRAME_LOOKS = 5;
/** The same for one with trails, which are made of all of them. */
const TRAIL_LOOKS = 256;
/** The longest one frame of a film can be after another for its trails to go on from there, in seconds. */
const MOST_BETWEEN = 0.2;

/** How many times its own size a gradient can be made in, at the most. */
export const largestGradient = ({ width, height }: ISize) => {
	const most = Math.min(
		MOST_SIDE / Math.max(width, height),
		Math.sqrt(MOST_PIXELS / (width * height)),
		largestInCanvas(width, height),
	);
	const pixels = Math.round(width * most) * Math.round(height * most);

	// Rounded to whole pixels it can come out a row too large.
	return pixels > MOST_PIXELS ? most * (1 - 1 / (Math.min(width, height) * most)) : most;
};

interface IPictureOptions {
	/** How many times its own size. */
	scale: number;
	/** How far round its loop, 0 to 1. */
	time?: number;
	/** What the beats of a song do to it just then. */
	swells?: number[];
	type?: "image/png" | "image/jpeg" | "image/webp";
	/** How closely it's kept, 0 to 1, by the formats that leave something out. */
	quality?: number;
}

/** A gradient as a still picture. */
export const gradientPicture = async (
	gradient: TGradient,
	{ scale, time = 0, swells, type, quality }: IPictureOptions,
) => {
	const [width, height] = [gradient.width, gradient.height].map((side) =>
		Math.max(Math.round(side * scale), 1),
	);
	const kept = document.createElement("canvas");
	kept.width = width;
	kept.height = height;

	await needPatternMaps(gradient, { width, height });

	// A card that gives up on the finest gets another go, with less to do.
	const hasTrails = allInLoop(gradient).some((one) => trailOf(one) > 0);

	for (const looks of hasTrails ? [TRAIL_LOOKS, 24] : [PICTURE_LOOKS, 1]) {
		const engine = gradientStudio();

		if (engine?.draw(gradient, { width, height, time, swells, looks, waits: true })) {
			// What a context drew is gone after this turn, so it's taken over at once.
			kept.getContext("2d", { alpha: false })?.drawImage(engine.canvas, 0, 0);

			const isWhole = !engine.isLost();

			if (width * height > MOST_KEPT_PIXELS) {
				engine.close();
			}

			if (isWhole) {
				return canvasToBlob(kept, type, quality);
			}
		}
	}

	throw new Error("no gradient");
};

/** The part of a song a film is made of, and how strongly the gradient moves to it. */
export interface ISongPart {
	song: ISong;
	strength: number;
	/** In seconds. */
	start: number;
	seconds: number;
}

interface ILoopOptions {
	scale: number;
	quality?: TVideoQuality;
	framesPerSecond: number;
	loops?: number;
	/** Moves to a song, for as long as its part is, in place of the loop. */
	part?: ISongPart;
	onProgress?: (share: number) => void;
	signal?: AbortSignal;
}

/** The loop of a gradient as a film or a GIF, made by what makes a document's. */
export const gradientLoop = async (
	format: "video" | "gif",
	gradient: TGradient,
	{ signal, part, ...wanted }: ILoopOptions,
) => {
	const engine = createGradientEngine(document.createElement("canvas"));

	if (!engine) {
		throw new Error("no gradient");
	}

	const { width, height, loopSeconds } = gradient;
	const doc = newDoc({ name: "Gradient", width, height });
	const kept = document.createElement("canvas");
	const hasTrails = allInLoop(gradient).some((one) => trailOf(one) > 0);
	/** The last frame that was drawn: when it was, and how far round the loop. */
	let last: { time: number; at: number } | null = null;
	const drawn = (time: number, by: number) => {
		kept.width = Math.max(Math.round(width * by), 1);
		kept.height = Math.max(Math.round(height * by), 1);
		const heard = part && heardBy(gradient, part.song.sound, part.start + time, part.strength);
		const at = heard?.time ?? (time / loopSeconds) % 1;
		const isNext = last !== null && time > last.time && time - last.time < MOST_BETWEEN;
		const goesOn = hasTrails && isNext;
		const isDrawn = engine.draw(heard?.gradient ?? gradient, {
			width: kept.width,
			height: kept.height,
			time: at,
			swells: heard?.swells,
			looks: hasTrails && !goesOn ? TRAIL_LOOKS : FRAME_LOOKS,
			hasLooked: goesOn ? TRAIL_LOOKS : 0,
			since: goesOn ? last?.at : undefined,
			waits: true,
		});
		last = { time, at };

		// The graphics card can be taken away halfway: better no film than a black one.
		if (!isDrawn) {
			throw new Error("no gradient");
		}

		const context = kept.getContext("2d", { willReadFrequently: format === "gif" });
		context?.drawImage(engine.canvas, 0, 0);

		return { context, canvas: kept };
	};
	const pixelsOf = (time: number, by: number) => {
		const { context, canvas } = drawn(time, by);
		const pixels = context?.getImageData(0, 0, canvas.width, canvas.height);

		if (!pixels) {
			throw new Error("no canvas");
		}

		return pixels;
	};
	const make = (thing: TExportThing, work: IExportWork[TExportThing]) => {
		if (thing === "gifFrame") {
			const asked = work as IExportWork["gifFrame"];
			const pixels = asked.pixels ?? pixelsOf(asked.time, asked.scale);

			return makeFromList(
				() => {
					throw new Error("a gradient has no list");
				},
				"gifFrame",
				{ ...asked, pixels },
			);
		}

		const { time, scale: by } = work as IExportWork["picture"];

		return thing === "pixels" ? pixelsOf(time, by) : drawn(time, by).canvas;
	};
	const frames: IFrameMaker = {
		each: async (thing, count, workAt, use) => {
			for (let at = 0; at < count; at++) {
				await use(make(thing, workAt(at)) as IExportMade[typeof thing], at);
				await breathe(signal);
			}
		},
		close: () => engine.close(),
	};

	// One after another: all of a large loop's at once would be a lot to keep.
	for (const one of allInLoop(gradient)) {
		const size = {
			width: Math.round(width * wanted.scale),
			height: Math.round(height * wanted.scale),
		};
		await needPatternMaps(one.others.length > 0 ? { ...one, others: [] } : one, size);
		engine.holdPattern(one, size);
	}

	const sound = part && partOfSong(part.song.audio, part.start, part.seconds);
	const options = { format, time: 0, signal, sound, ...wanted };
	const span = { start: 0, end: part?.seconds ?? loopSeconds };

	try {
		return await (format === "gif" ? exportGif : exportVideo)(doc, span, options, frames);
	} finally {
		frames.close();
	}
};
