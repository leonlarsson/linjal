import "@fontsource-variable/inter";

import { buildDisplayList } from "#/doc/display/buildDisplayList";
import { type TFinish } from "#/doc/finishes/finishSchema";
import { DEFAULT_PATTERN } from "#/doc/patterns/defaults";
import { DEFAULT_GRID, docOfPicture, pictureOfHeld } from "#/editor/patterns/patternLink";
import { APP_URL } from "#/lib/app";
import { renderToCanvas } from "#/render/canvas/drawCanvas";

/**
 * A film for social media: patterns one after another, each shown plain and then changed by a
 * finish. This runs in the page `scripts/make-film.mjs` opens, and draws one frame at a time.
 * How to make one is in `docs/making-films.md`.
 */

/** A finish as a film writes it: settings left out are the usual ones. */
type TWrittenFinish = { id: string; kind: TFinish["kind"] } & Record<string, unknown>;

export interface IShot {
	/** A pattern as a link holds it: a file of `examples/patterns/`, or the JSON of any link. */
	picture: { pattern: object; motion?: { duration: number } };
	/** The pattern's name and the finish's, as the bar under the picture says them. */
	names: [pattern: string, finish: string];
	/** How far into the pattern's own loop it starts, in seconds, and how many times as fast it plays. */
	startsAt?: number;
	speed?: number;
	/** How long the change takes, in seconds. */
	changeSeconds: number;
	/**
	 * What the finishes are when the change has come this far, from just over 0 to 1, and this many
	 * seconds into the shot. Settings only, so every frame is a picture the app itself can draw.
	 */
	finishes: (share: number, seconds: number) => TWrittenFinish[];
}

export interface IFilm {
	width: number;
	height: number;
	framesPerSecond: number;
	/** How long each pattern is shown before it changes, and how long after, in seconds. */
	plainSeconds: number;
	finishedSeconds: number;
	/** How long a picture takes to slide up over the one before. */
	slideSeconds: number;
	shots: IShot[];
}

const BAR = { height: 120, gutter: 40, color: "#1e1e1e", text: "#f2f2f2", quiet: "#8d8d8d" };
const MARK_SIZE = 46;
const NAME_FADE_SECONDS = 0.2;

const between = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high);

/** Slow at both ends. */
export const easeInOut = (share: number) =>
	share < 0.5 ? 4 * share ** 3 : 1 - (2 - 2 * share) ** 3 / 2;

/** Fast at first. */
export const easeOut = (share: number) => 1 - (1 - share) ** 3;

const contextOf = (canvas: HTMLCanvasElement) => {
	const ctx = canvas.getContext("2d");

	if (!ctx) {
		throw new Error("No canvas to draw on.");
	}

	return ctx;
};

const secondsOf = (film: IFilm, shot: IShot) =>
	film.plainSeconds + shot.changeSeconds + film.finishedSeconds;

const framesOf = (film: IFilm, shot: IShot) =>
	Math.round(secondsOf(film, shot) * film.framesPerSecond);

/** What a shot shows, however long after its end: the next picture slides over it while it moves on. */
const pictureAt = (film: IFilm, shot: IShot, seconds: number) => {
	const { picture, startsAt = 0, speed = 1, changeSeconds } = shot;
	const share = between((seconds - film.plainSeconds) / changeSeconds, 0, 1);
	const size = { width: film.width, height: film.height - BAR.height };
	const finishes = share > 0 ? shot.finishes(share, seconds) : [];
	const read = pictureOfHeld(
		{ ...picture, ...size, pattern: { ...picture.pattern, finishes } },
		{ settings: DEFAULT_PATTERN, grid: DEFAULT_GRID, ...size },
	);

	if (!read) {
		throw new Error(`${shot.names.join(" + ")} can't be read: is a finish's setting misspelled?`);
	}

	const time = startsAt + seconds * speed;

	return renderToCanvas(
		buildDisplayList(docOfPicture(read), picture.motion ? time % picture.motion.duration : 0),
		1,
	);
};

/** A shot's names at the right of the bar, the finish's once it's there. */
const drawNames = (
	ctx: CanvasRenderingContext2D,
	film: IFilm,
	{ names: [pattern, finish] }: IShot,
	{ isFinished, opacity }: { isFinished: boolean; opacity: number },
) => {
	const y = film.height - BAR.height / 2;
	let x = film.width - BAR.gutter;
	ctx.globalAlpha = opacity;
	ctx.textAlign = "right";

	if (isFinished) {
		const words = `+ ${finish}`;
		ctx.font = "600 40px 'Inter Variable'";
		ctx.fillStyle = BAR.text;
		ctx.fillText(words, x, y);
		x -= ctx.measureText(words).width + 16;
	}

	ctx.font = "500 40px 'Inter Variable'";
	ctx.fillStyle = isFinished ? BAR.quiet : BAR.text;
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
	const slideFrames = Math.round(slideSeconds * framesPerSecond);
	const all = shots.flatMap((shot, at) =>
		Array.from({ length: framesOf(film, shot) }, (_, frame) => ({ at, frame })),
	);
	// It opens on the first picture whole, and the slide into that one is its end, so it loops.
	const frames = [...all.slice(slideFrames), ...all.slice(0, slideFrames)];
	const pictureHeight = film.height - BAR.height;

	const drawPictures = (at: number, frame: number) => {
		const shot = shots[at];
		const picture = pictureAt(film, shot, frame / framesPerSecond);

		if (frame >= slideFrames) {
			ctx.drawImage(picture, 0, 0);
		} else {
			const come = easeInOut((frame + 1) / slideFrames);
			const last = shots.at(at - 1) ?? shot;
			const under = pictureAt(film, last, secondsOf(film, last) + frame / framesPerSecond);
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
		const isSliding = frame < slideFrames;
		const changesAt = isSliding ? slideSeconds / 2 : film.plainSeconds + shot.changeSeconds / 2;
		const past = (frame / framesPerSecond - changesAt) / (NAME_FADE_SECONDS / 2);
		const isAfter = past > 0;
		drawNames(ctx, film, isSliding && !isAfter ? (shots.at(at - 1) ?? shot) : shot, {
			isFinished: isSliding !== isAfter,
			opacity: between(Math.abs(past), 0, 1),
		});
	};

	return {
		frameCount: frames.length,
		drawFrame: (index: number) => {
			const { at, frame } = frames[index];
			drawPictures(at, frame);
			drawBar(at, frame);

			return canvas.toDataURL("image/jpeg", 0.96).split(",")[1];
		},
	};
};
