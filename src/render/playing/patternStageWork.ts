import { buildDisplayList } from "#/doc/display/buildDisplayList";
import { type IDisplayList } from "#/doc/display/drawList";
import { docOfPicture, type IPatternPicture } from "#/editor/patterns/patternLink";
import type { TVec } from "#/lib/math";

import { drawDisplayList } from "../canvas/drawCanvas";

import { recolorPixels } from "./recolorPixels";

/**
 * The drawing of the patterns a line turns into on the start page's tiles, away from the page: by a
 * worker, or, where none may start, by the page itself between two frames (`patternStage.ts`). It
 * holds the canvas a pattern grows on, so the growing never waits for the page nor the page for it.
 */
export type TStageAsk =
	/** The canvas to grow patterns on. */
	| { kind: "canvas"; canvas: OffscreenCanvas }
	| {
			kind: "grow";
			token: number;
			/** What to show: the whole of it, or a few of its things while the whole is made elsewhere. */
			picture: IPatternPicture;
			/** The whole comes later, as `fine`. */
			isQuick: boolean;
			/** How many of the screen's pixels there are to one of the page's. */
			ratio: number;
			/** The line it grows out of, on the page; without one it's there at once. */
			line: TVec[] | null;
			/** Over what's on the canvas, or over nothing. */
			isOverLast: boolean;
			/** It's what's on the canvas in other colors, which is shown at once by changing them there. */
			recolor: { from: string[]; to: string[] } | null;
	  }
	/** The whole of what was asked for with that token. */
	| { kind: "fine"; token: number; bitmap: ImageBitmap }
	| { kind: "clear"; token: number }
	/** A picture of a pattern, to be handed back. */
	| { kind: "still"; token: number; picture: IPatternPicture; width: number };

export type TStageReply =
	/** There to be seen, if not yet as fine as it will be. */
	{ kind: "begun"; token: number } | { kind: "done"; token: number; bitmap?: ImageBitmap };

type TReply = (reply: TStageReply, transfer?: Transferable[]) => void;

/** How long a pattern takes to grow out of its line, in ms. */
const GROWS_IN = 1000;
/** How many pixels are given other colors one by one: a moment's work on a slow computer. */
const QUICK_PIXELS = 120_000;

const canvasOf = (width: number, height: number) => {
	const canvas = new OffscreenCanvas(Math.max(width, 1), Math.max(height, 1));
	const ctx = canvas.getContext("2d");

	return ctx && { canvas, ctx };
};

const drawnAs = (list: IDisplayList, width: number) => {
	const scale = width / list.width;
	const layer = canvasOf(Math.round(width), Math.round(list.height * scale));

	if (layer) {
		drawDisplayList(
			layer.ctx as unknown as CanvasRenderingContext2D,
			list,
			[scale, 0, 0, scale, 0, 0],
			{ clipsToArtboard: true },
		);
	}

	return layer?.canvas;
};

/** Lets whatever else was asked for come in. */
const pause = () => new Promise<void>((done) => setTimeout(done, 0));

const frame = () =>
	new Promise<number>((done) => {
		if (typeof requestAnimationFrame === "function") {
			requestAnimationFrame(done);
		} else {
			setTimeout(() => done(performance.now()), 16);
		}
	});

const smooth = (t: number) => t * t * (3 - 2 * t);

const pathOf = (line: TVec[], scale: number) => {
	const path = new Path2D();
	const at = ([x, y]: TVec): TVec => [x * scale, y * scale];
	path.moveTo(...at(line[0]));
	// Every so many of its spots will do for a brush this wide.
	const step = Math.max(Math.floor(line.length / 40), 1);

	for (let i = step; i < line.length; i += step) {
		path.lineTo(...at(line[i]));
	}

	path.lineTo(...at(line[line.length - 1]));

	return path;
};

export const makeStageWork = (reply: TReply) => {
	let stage: OffscreenCanvas | null = null;
	let latest = 0;
	/** The whole of what's shown, once it's made; and what has grown as far as it does. */
	let fine: { token: number; bitmap: ImageBitmap } | null = null;
	let grown = 0;
	/** What shows is the pattern before it in other colors, waiting for its own. */
	let isRecolored = false;

	const show = (made: OffscreenCanvas | ImageBitmap) => {
		if (stage) {
			stage.width = made.width;
			stage.height = made.height;
			stage.getContext("2d")?.drawImage(made, 0, 0);
		}
	};

	/** What's on the canvas in other colors, near enough for the moment the real one takes. */
	const recolored = (from: string[], to: string[]) => {
		if (!stage || stage.width < 2) {
			return false;
		}

		const share = Math.min(Math.sqrt(QUICK_PIXELS / (stage.width * stage.height)), 1);
		const small = canvasOf(Math.round(stage.width * share), Math.round(stage.height * share));

		if (!small) {
			return false;
		}

		const { canvas, ctx } = small;
		ctx.drawImage(stage, 0, 0, canvas.width, canvas.height);
		const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
		recolorPixels(image.data, from, to);
		ctx.putImageData(image, 0, 0);
		const { width, height } = stage;
		stage.getContext("2d")?.drawImage(canvas, 0, 0, width, height);

		return true;
	};

	const grow = async (ask: Extract<TStageAsk, { kind: "grow" }>) => {
		const { token, picture, ratio, line, isOverLast, isQuick, recolor } = ask;
		const isStale = () => latest !== token;
		// Several asked for in one go: only the last is made.
		await pause();
		const ctx = stage?.getContext("2d");

		if (isStale() || !stage || !ctx) {
			return;
		}

		if (recolor && recolored(recolor.from, recolor.to)) {
			reply({ kind: "begun", token });
			isRecolored = isQuick;

			if (isQuick) {
				// The whole is on its way.
				return;
			}

			await frame();
			await pause();

			if (isStale()) {
				return;
			}
		}

		const list = buildDisplayList(docOfPicture(picture), 0);
		await pause();

		if (isStale()) {
			return;
		}

		let best: OffscreenCanvas | ImageBitmap | undefined =
			fine?.token === token ? fine.bitmap : drawnAs(list, picture.width * ratio);

		if (!best) {
			return;
		}

		if (line) {
			// What was there before stays under it.
			const before = canvasOf(best.width, best.height);

			if (isOverLast && stage.width > 1) {
				before?.ctx.drawImage(stage, 0, 0, best.width, best.height);
			}

			stage.width = best.width;
			stage.height = best.height;

			if (before) {
				ctx.drawImage(before.canvas, 0, 0);
			}

			let paint = ctx.createPattern(best, "no-repeat");
			const path = pathOf(line, best.width / picture.width);
			const farthest = Math.hypot(best.width, best.height) * 2;
			const from = (7 * best.width) / picture.width;
			let startedAt = 0;

			for (;;) {
				const now = await frame();

				if (isStale()) {
					return;
				}

				startedAt ||= now;
				const share = (now - startedAt) / GROWS_IN;

				if (share >= 1 || !paint) {
					break;
				}

				if (fine?.token === token && best !== fine.bitmap) {
					best = fine.bitmap;
					paint = ctx.createPattern(best, "no-repeat");
				}

				ctx.strokeStyle = paint ?? "transparent";
				ctx.lineCap = "round";
				ctx.lineJoin = "round";
				ctx.lineWidth = from + farthest * smooth(share) ** 2;
				ctx.stroke(path);

				if (startedAt === now) {
					reply({ kind: "begun", token });
				}
			}
		}

		grown = token;
		show(fine?.token === token ? fine.bitmap : best);

		if (!line) {
			reply({ kind: "begun", token });
		}

		if (!isQuick || fine?.token === token) {
			reply({ kind: "done", token });
		}
	};

	const putFine = ({ token, bitmap }: Extract<TStageAsk, { kind: "fine" }>) => {
		if (latest !== token) {
			bitmap.close();

			return;
		}

		fine = { token, bitmap };

		if (grown === token || isRecolored) {
			show(bitmap);
			reply({ kind: "done", token });
		}
	};

	const still = ({ token, picture, width }: Extract<TStageAsk, { kind: "still" }>) => {
		const bitmap = drawnAs(
			buildDisplayList(docOfPicture(picture), 0),
			width,
		)?.transferToImageBitmap();
		reply({ kind: "done", token, bitmap }, bitmap ? [bitmap] : []);
	};

	return (ask: TStageAsk) => {
		switch (ask.kind) {
			case "canvas":
				stage = ask.canvas;
				break;
			case "grow":
				latest = ask.token;
				isRecolored = false;
				void grow(ask);
				break;
			case "fine":
				putFine(ask);
				break;
			case "clear":
				latest = ask.token;

				if (stage) {
					stage.width = 1;
					stage.height = 1;
				}

				break;
			case "still":
				try {
					still(ask);
				} catch {
					// Without a picture, but answered: the next one is waiting for it.
					reply({ kind: "done", token: ask.token });
				}

				break;
		}
	};
};
