import "@fontsource-variable/inter";

import { buildDisplayList } from "#/doc/display/buildDisplayList";
import type { TFinish } from "#/doc/finishes/finishSchema";
import { playedSecondsOf } from "#/doc/gradients/gradientLoop";
import type { TGradient } from "#/doc/gradients/gradientSchema";
import { DEFAULT_PATTERN } from "#/doc/patterns/defaults";
import { DEFAULT_GRID, docOfPicture, pictureOfHeld } from "#/editor/patterns/patternLink";
import { APP_URL } from "#/lib/app";
import { renderToCanvas } from "#/render/canvas/drawCanvas";
import { createGradientEngine } from "#/render/gradients/engine";

import { easeInOut } from "./easing";
import { drawCursor, type IHand } from "./hand";
import { createMorphs, turnedAt } from "./morph";

/**
 * A film for social media: patterns and gradients one after another, changed by a finish or by a hand.
 * This runs in the page `scripts/make-film.mjs` opens, and draws one frame at a time.
 * How to make one is in `docs/making-films.md`.
 */

type TWrittenFinish = { id: string; kind: TFinish["kind"] } & Record<string, unknown>;

/** A pattern shown plain, and then changed by a finish. */
export interface IFinishShot {
	/** A pattern as a link holds it: a file of `examples/patterns/`, or the JSON of any link. */
	picture: { pattern: object; motion?: { duration: number } };
	names: [pattern: string, finish: string];
	/** How far into the pattern's own loop it starts, in seconds, and how many times as fast it plays. */
	startsAt?: number;
	speed?: number;
	/** How long the change takes, in seconds. */
	changeSeconds: number;
	/**
	 * What the finishes are when the change has come this far.
	 * Settings only, so every frame is a picture the app itself can draw.
	 */
	finishes: (share: number, seconds: number) => TWrittenFinish[];
}

/** One that's shown for a while, with a cursor over it where a hand is at work. */
interface IPlainShot {
	/** What it was made with, and what it is. */
	names: [maker: string, what: string];
	seconds: number;
	startsAt?: number;
	speed?: number;
	hand?: IHand;
}

/** A pattern, with the settings a hand has changed by then. */
export interface IPatternShot extends IPlainShot {
	picture: IFinishShot["picture"];
	changed?: (seconds: number) => object;
}

/** A gradient or a loop of several, as a hand has made it by then. */
export interface IGradientShot extends IPlainShot {
	gradient: TGradient;
	changed?: (seconds: number) => TGradient;
}

export type TShot = IFinishShot | IPatternShot | IGradientShot;

export interface IFilm {
	width: number;
	height: number;
	framesPerSecond: number;
	/** How long each pattern is shown before it changes, and how long after, in seconds. */
	plainSeconds: number;
	finishedSeconds: number;
	/** How long a picture takes to slide up over the one before. */
	slideSeconds: number;
	/** How long a gradient takes to become the next instead, in a film of nothing else. */
	morphSeconds?: number;
	shots: TShot[];
}

const BAR = { height: 120, gutter: 40, color: "#1e1e1e", text: "#f2f2f2", quiet: "#8d8d8d" };
const MARK_SIZE = 46;
const NAME_FADE_SECONDS = 0.2;
const CURSOR_FADE_SECONDS = 0.2;
/** How many looks at a gradient a frame is averaged from, so its edges are smooth. */
const GRADIENT_LOOKS = 5;

const between = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high);

const contextOf = (canvas: HTMLCanvasElement) => {
	const ctx = canvas.getContext("2d");

	if (!ctx) {
		throw new Error("No canvas to draw on.");
	}

	return ctx;
};

const secondsOf = (film: IFilm, shot: TShot) =>
	"seconds" in shot ? shot.seconds : film.plainSeconds + shot.changeSeconds + film.finishedSeconds;

const framesOf = (film: IFilm, shot: TShot) =>
	Math.round(secondsOf(film, shot) * film.framesPerSecond);

const pictureSizeOf = (film: IFilm) => ({ width: film.width, height: film.height - BAR.height });

const changedOf = (film: IFilm, shot: IFinishShot | IPatternShot, seconds: number) => {
	if ("seconds" in shot) {
		return shot.changed?.(seconds) ?? {};
	}

	const share = between((seconds - film.plainSeconds) / shot.changeSeconds, 0, 1);

	return { finishes: share > 0 ? shot.finishes(share, seconds) : [] };
};

const patternAt = (film: IFilm, shot: IFinishShot | IPatternShot, seconds: number) => {
	const { picture, startsAt = 0, speed = 1 } = shot;
	const size = pictureSizeOf(film);
	const read = pictureOfHeld(
		{ ...picture, ...size, pattern: { ...picture.pattern, ...changedOf(film, shot, seconds) } },
		{ settings: DEFAULT_PATTERN, grid: DEFAULT_GRID, ...size },
	);

	if (!read) {
		throw new Error(`${shot.names.join(" + ")} can't be read: is a setting misspelled?`);
	}

	const time = startsAt + seconds * speed;

	return renderToCanvas(
		buildDisplayList(docOfPicture(read), picture.motion ? time % picture.motion.duration : 0),
		1,
	);
};

/** What draws the gradients. */
const createGradients = (film: IFilm) => {
	const canvas = document.createElement("canvas");
	const engine = createGradientEngine(canvas);

	if (!engine) {
		throw new Error("There's no WebGL to draw gradients with.");
	}

	const copied = () => {
		const { width, height } = canvas;
		const picture = Object.assign(document.createElement("canvas"), { width, height });
		contextOf(picture).drawImage(canvas, 0, 0);

		return picture;
	};
	const { shots, framesPerSecond, morphSeconds = 0 } = film;
	const gradients = shots.filter((shot) => "gradient" in shot);

	if (morphSeconds > 0 && gradients.length < shots.length) {
		throw new Error("Only gradients can become each other.");
	}

	const morphs =
		morphSeconds > 0 ? createMorphs({ shots: gradients, framesPerSecond, morphSeconds }) : null;
	const drawAlone = (
		{ gradient, changed, startsAt = 0, speed = 1 }: IGradientShot,
		seconds: number,
	) => {
		const time = ((startsAt + seconds * speed) / playedSecondsOf(gradient)) % 1;
		engine.draw(changed?.(seconds) ?? gradient, {
			...pictureSizeOf(film),
			time,
			looks: GRADIENT_LOOKS,
			waits: true,
		});

		return copied();
	};
	const drawMorphed = (at: number, frame: number) => {
		morphs?.draw(engine, { at, frame }, { ...pictureSizeOf(film), looks: GRADIENT_LOOKS });

		return copied();
	};

	return { drawAlone, drawMorphed };
};

const drawNames = (
	ctx: CanvasRenderingContext2D,
	film: IFilm,
	shot: TShot,
	{ isFinished, opacity }: { isFinished: boolean; opacity: number },
) => {
	const y = film.height - BAR.height / 2;
	let x = film.width - BAR.gutter;
	const [pattern, second] = shot.names;
	const isTwo = isFinished || "seconds" in shot;
	ctx.globalAlpha = opacity;
	ctx.textAlign = "right";

	if (isTwo) {
		const words = "seconds" in shot ? second : `+ ${second}`;
		ctx.font = "600 40px 'Inter Variable'";
		ctx.fillStyle = BAR.text;
		ctx.fillText(words, x, y);
		x -= ctx.measureText(words).width + 16;
	}

	ctx.font = "500 40px 'Inter Variable'";
	ctx.fillStyle = isTwo ? BAR.quiet : BAR.text;
	ctx.fillText(pattern, x, y);
	ctx.globalAlpha = 1;
};

/** Reads a film and gives how many frames it has and a way to draw each, as a JPEG in base64. */
export const openFilm = async (film: IFilm) => {
	const canvas = document.createElement("canvas");
	canvas.width = film.width;
	canvas.height = film.height;
	const ctx = contextOf(canvas);
	const mark = new Image();
	mark.src = "/favicon.svg";
	await Promise.all([
		mark.decode(),
		document.fonts.load("500 40px 'Inter Variable'"),
		document.fonts.load("600 40px 'Inter Variable'"),
	]);
	const { framesPerSecond, slideSeconds, shots } = film;
	const { morphSeconds = 0 } = film;
	const slideFrames = morphSeconds > 0 ? 0 : Math.round(slideSeconds * framesPerSecond);
	const all = shots.flatMap((shot, at) =>
		Array.from({ length: framesOf(film, shot) }, (_, frame) => ({ at, frame })),
	);
	// It opens on the first picture whole, and the slide into that one is its end, so it loops.
	const frames = [...all.slice(slideFrames), ...all.slice(0, slideFrames)];
	const pictureHeight = film.height - BAR.height;

	const gradients = createGradients(film);

	/** What a shot shows, however long after its end: the next picture slides over it while it moves on. */
	const pictureAt = (shot: TShot, seconds: number) => {
		const picture =
			"gradient" in shot ? gradients.drawAlone(shot, seconds) : patternAt(film, shot, seconds);

		if ("seconds" in shot && shot.hand) {
			drawCursor(contextOf(picture), shot.hand, seconds);
		}

		return picture;
	};

	const drawMorph = (at: number, frame: number) => {
		const shot = shots[at];
		const picture = gradients.drawMorphed(at, frame);

		if ("gradient" in shot && shot.hand) {
			const seconds = frame / framesPerSecond;
			const comes = seconds / CURSOR_FADE_SECONDS;
			const goes = 1 - turnedAt(shot, seconds, morphSeconds) * (morphSeconds / CURSOR_FADE_SECONDS);
			drawCursor(contextOf(picture), shot.hand, seconds, between(Math.min(comes, goes), 0, 1));
		}

		ctx.drawImage(picture, 0, 0);
		picture.width = 0;
	};

	const drawPictures = (at: number, frame: number) => {
		const shot = shots[at];
		const picture = pictureAt(shot, frame / framesPerSecond);

		if (frame >= slideFrames) {
			ctx.drawImage(picture, 0, 0);
		} else {
			const come = easeInOut((frame + 1) / slideFrames);
			const last = shots.at(at - 1) ?? shot;
			const under = pictureAt(last, secondsOf(film, last) + frame / framesPerSecond);
			ctx.drawImage(under, 0, -pictureHeight * 0.28 * come);
			ctx.fillStyle = `rgb(0 0 0 / ${0.55 * come})`;
			ctx.fillRect(0, 0, film.width, pictureHeight);
			ctx.drawImage(picture, 0, Math.round(pictureHeight * (1 - come)));
			under.width = 0;
		}

		// Let go of at once: a canvas left to the browser keeps its pixels for long.
		picture.width = 0;
	};

	const drawBar = (at: number, frame: number) => {
		const y = film.height - BAR.height / 2;
		ctx.fillStyle = BAR.color;
		ctx.fillRect(0, pictureHeight, film.width, BAR.height);
		ctx.drawImage(mark, BAR.gutter, y - MARK_SIZE / 2, MARK_SIZE, MARK_SIZE);
		ctx.textBaseline = "middle";
		ctx.textAlign = "left";
		ctx.font = "500 32px 'Inter Variable'";
		ctx.fillStyle = BAR.text;
		ctx.fillText(new URL(APP_URL).host, BAR.gutter + MARK_SIZE + 14, y);
		// One name goes before the next comes, so they never lie over each other.
		const shot = shots[at];

		if (morphSeconds > 0) {
			const sinceHalf = frame / framesPerSecond - secondsOf(film, shot) + morphSeconds / 2;
			drawNames(ctx, film, sinceHalf > 0 ? shots[(at + 1) % shots.length] : shot, {
				isFinished: true,
				opacity: between(Math.abs(sinceHalf) / (NAME_FADE_SECONDS / 2), 0, 1),
			});

			return;
		}

		const isSliding = frame < slideFrames;
		const changesAt =
			isSliding || "seconds" in shot
				? slideSeconds / 2
				: film.plainSeconds + shot.changeSeconds / 2;
		const past = (frame / framesPerSecond - changesAt) / (NAME_FADE_SECONDS / 2);
		const isAfter = past > 0;
		const named = isSliding && !isAfter ? (shots.at(at - 1) ?? shot) : shot;
		drawNames(ctx, film, named, {
			isFinished: isSliding !== isAfter,
			opacity: between(Math.abs(past), 0, 1),
		});
	};

	return {
		frameCount: frames.length,
		drawFrame: (index: number) => {
			const { at, frame } = frames[index];

			if (morphSeconds > 0) {
				drawMorph(at, frame);
			} else {
				drawPictures(at, frame);
			}

			drawBar(at, frame);

			return canvas.toDataURL("image/jpeg", 0.96).split(",")[1];
		},
	};
};
