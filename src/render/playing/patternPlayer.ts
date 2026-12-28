import { readPath } from "#/doc/animation/animatable";
import { tracksOfShape } from "#/doc/animation/pose";
import { type IDisplayList } from "#/doc/display/drawList";
import { sceneOf } from "#/doc/display/scene";
import { isPatternTrack, posePatternOf, withPatternsAt } from "#/doc/patterns/motion/patternsAt";
import { type TPattern } from "#/doc/patterns/patternSchema";
import {
	type IStandingPattern,
	patternMadeAt,
	standInIdOf,
	standingPatternsOf,
	withStandIns,
} from "#/doc/patterns/standIn";
import { type TDoc } from "#/doc/schema";
import { type TTrack } from "#/doc/schema/animation";
import { type IBounds, multiply, scaleOf, type TMatrix } from "#/lib/math";

import { type IFramePicture, type IPicturedItem } from "../canvas/pixelPictures";
import { NotWantedError } from "../workers/workerPool";

import {
	boundsOfShapesIn,
	drawFrame,
	type IFramePlace,
	type IFrameWork,
	type IPackedFrame,
	type IPatternFrame,
	patternAlone,
	type TPacking,
} from "./patternFrame";
import { type IKeptFrame, MOST_KEPT, newFrameStore } from "./patternFrameStore";
import { holdsPlace, placeFor, placeKeyOf, seenOf, wholeAt } from "./patternPlace";

/**
 * Plays the patterns that move in a document: each is shown by a picture of its frame at the
 * playhead, which workers make and draw, so the page has one picture to put on the canvas where
 * it had thousands of outlines to work out. It's asked only while the playhead moves; at rest, and
 * in every export, a pattern is drawn from its shapes as ever.
 *
 * It stands aside while the page can do without it. Once the page has been found too slow for a
 * pattern, pictures of it are made ahead, and they take over as soon as they come to as many frames
 * a second as the page shows by itself. Only a pattern so heavy that the page can't be used while it
 * draws it is taken over at once, with a few it draws itself until the first come.
 *
 * The playhead never waits: until a frame is made the latest one before it is shown, and until
 * there's one of those the last there was. What's made is kept (`patternFrameStore.ts`), so that
 * in the end every frame of the loop is there. Where there's no room for them exactly as they are,
 * they're packed smaller, then made a little coarser, and past that only every second one is kept,
 * or fourth, with those between made each time the playhead comes near them.
 */

/** The furthest apart the frames made the first time round are. */
const WIDEST_STEP = 8;
/** How far back from the playhead a frame already made may stand in for the one not made yet. */
const STAND_IN_FRAMES = WIDEST_STEP * 2;
/** How many frames from the playhead on are kept open. */
const OPENED_AHEAD = 12;
/** How long the zoom is left alone before the pictures are made anew for it, in ms. */
const ZOOM_REST_MS = 150;

/**
 * The page is too slow for a pattern once its frames usually come this many times as far apart as
 * the loop's, so many times running that it's looked at. One that keeps up is left alone: workers
 * would only take from what it has.
 */
const LATE_SHARE = 1.25;
const LATE_LOOKS = 2;
/** Or as soon as one frame takes it so many times what there is for it. */
const FAR_TOO_SLOW = 3;
/** What workers make and draw in less than this altogether, in ms, the page can do by itself. */
const QUICK_MS = 5;
/** How much of the room there is for packed frames a loop is made to fit, as they differ in size. */
const ROOM_TAKEN = 0.9;
/** How far ahead the pictures are looked at to say how smoothly they'd play, in seconds. */
const LOOKED_AHEAD = 8;
/** How much of what the workers make can be counted on: they share the machine with the page. */
const COUNTED_ON = 0.5;
/** The page takes over again when the pictures come to less than this share of what it would show. */
const WORSE = 0.8;
/** Where the page takes longer than this for a frame, nothing else can be done there, in ms. */
const HOLDS_UP = 400;
/**
 * So many frames in a row tell how long the page takes: the first are slower than those that
 * follow, and so is one now and then.
 */
const FRAMES_TO_TELL = 8;
/** Or fewer, once they've taken this long, in ms. */
const TIME_TO_TELL = 1000;
/**
 * Workers that make the page's own frames take longer by more than this are given less to do, but
 * never nothing: one goes on where the page shows most of the frames, else two.
 */
const HELD_BACK = 1.15;
/** What the page did at its best counts for this much less with each time it's looked at again. */
const FORGOTTEN = 1.01;
/** One that takes longer than this is no way to follow a playhead that's dragged, in ms. */
const SLOW_TO_DRAG = 80;
/** While nothing newer comes, the page draws one itself, and then leaves so many times as long free. */
const LEFT_FREE = 1;
/** How many of the picture's pixels there are to the canvas's, along a side, where room is short. */
const COARSER = 0.7;

/** How many patterns' settings are told apart, so an undo finds what was made of them. */
const MOST_SOURCES = 32;

/** Frames can't be made away from the page here. */
export class CannotMakeError extends Error {}

/** What's known of one pattern while it plays. */
interface IPart<TImage> {
	of: IStandingPattern;
	/** Its settings' keyframes, among all there are, and the loop they're in. */
	tracks: TTrack[];
	animation: TDoc["animation"];
	duration: number;
	framesPerSecond: number;
	/** How many frames the loop has, and what each is made from, by its place, once asked. */
	count: number;
	keys: (string | undefined)[];
	/** The frame at the playhead. */
	head: number;
	/** The scale and the part it's made at, for which scale on the canvas, and since when that is. */
	place: IFramePlace | null;
	placeKey: string;
	placedFor: number;
	scale: number;
	scaledAt: number;
	/** Where it was on the page last. */
	matrix: TMatrix | null;
	shown: IKeptFrame<TImage> | null;
	/** The box around the pattern, as it was made last. */
	bounds: IBounds | null;
	/** Since when it's shown, and how long the page took to draw one itself, in ms. */
	shownAt: number;
	ownCost: number;
	/** What's shown is of no frame near the playhead: anything newer is better. */
	isBehind: boolean;
	/** How long one takes a worker, in ms: to make and draw, and with the packing. */
	took: number;
	trip: number;
	/** How large they are packed, in bytes, and so how: how fine, and how far apart those kept are. */
	fileSize: number;
	packing: TPacking;
	fineness: number;
	keptStep: number;
	/** What the store's `changes()` was when every frame that's kept was found made or in hand. */
	wholeAt: number;
}

/** A frame as a worker made it. */
export interface IFrameMade<TImage> extends IPatternFrame<TImage> {
	file: IPackedFrame | null;
	took: number;
	packed: number;
}

interface IPlayerOptions<TImage> {
	/** Makes a frame, away from the page; refused where that can't be done at all. */
	make: (work: IFrameWork, isWanted: () => boolean) => Promise<IFrameMade<TImage>>;
	/** Opens a packed picture. */
	open: (file: IPackedFrame) => Promise<TImage>;
	close: (image: TImage) => void;
	/** A canvas for the page to draw the first picture on. */
	canvasFor: (width: number, height: number) => HTMLCanvasElement;
	/** How many frames are made at a time. */
	workers: number;
	/** There's something newer to show. */
	onReady: () => void;
	/** The most memory open pictures take, and packed ones, in bytes. */
	mostOpen?: number;
	mostPacked?: number;
	now?: () => number;
}

export interface IPlayAsked {
	doc: TDoc;
	time: number;
	isPlaying: boolean;
	/** From the document to the canvas's pixels, and how large the canvas is. */
	view: TMatrix;
	width: number;
	height: number;
}

export interface IPlayed {
	/** The document with a rectangle in place of each pattern that's shown by a picture. */
	doc: TDoc;
	/** The pictures, by the shape each is drawn for. */
	pictures: Map<string, IFramePicture>;
	/** Which pictures they are: the same while they're the same. */
	key: string;
}

export interface IPatternPlayer {
	/** What to draw, or null where the page draws the patterns from their shapes. */
	play: (asked: IPlayAsked) => IPlayed | null;
	/** The page drew the patterns itself: `took` to make what's drawn, in ms. */
	drewItself: (asked: Pick<IPlayAsked, "doc" | "time" | "isPlaying">, took: number) => void;
	/** Nothing has played for a while: what's packed is enough to begin again from. */
	rest: () => void;
	/** Lets go of every picture, for memory's sake: they're made again if it plays on. */
	letGo: () => void;
	close: () => void;
	/** How much memory the pictures take, in bytes. */
	size: { open: number; packed: number };
}

const isSameMatrix = (one: TMatrix, other: TMatrix) =>
	one.every((value, i) => Math.abs(value - other[i]) < 1e-6);

/** The average of what's been, the latest counting for a quarter. */
const averaged = (before: number, latest: number) =>
	before === 0 ? latest : before * 0.75 + latest * 0.25;

export const newPatternPlayer = <TImage extends CanvasImageSource>({
	make,
	open,
	close,
	canvasFor,
	workers,
	onReady,
	mostOpen = MOST_KEPT.mostOpen,
	mostPacked = MOST_KEPT.mostPacked,
	now = () => performance.now(),
}: IPlayerOptions<TImage>): IPatternPlayer => {
	type TImages = TImage | HTMLCanvasElement;
	const parts = new Map<string, IPart<TImages>>();
	/** Patterns' settings as they're at rest, each as a number, the latest last. */
	const sources = new Map<string, number>();
	const numbered = new WeakMap<TPattern, number>();
	/** What's being made, and what couldn't be, by key and place. */
	const inHand = new Set<string>();
	const failed = new Set<string>();
	let nextId = 1;
	let docId = "";
	let isPlayingNow = false;
	/** Pictures are made; and they're what's on the canvas. */
	let isOn = false;
	let isShowing = false;
	/**
	 * Where the page draws the patterns: how long it took from one frame to the next lately, and
	 * at its best (it's slower while workers have the machine), and how long to make one, in ms.
	 */
	let ownGaps: number[] = [];
	let ownGap = 0;
	let ownTook = 0;
	/** How many are made at a time then: as many as leave the page the time it takes. */
	let atOnce = 1;
	/** The settings that was found for. */
	let ownFor = "";
	/** Workers can't make them here. */
	let cannot = false;
	/** The page does better without pictures, for the settings in hand when that was found. */
	let betterWithout = "";
	/** How many times running the page was found to be late. */
	let lateLooks = 0;
	let drawnAt = 0;
	/** Where the playhead was when the page last drew the patterns itself, or null once that's long ago. */
	let exactAt: number | null = 0;

	const sourceOf = (pattern: TPattern) => {
		const known = numbered.get(pattern);

		if (known) {
			return known;
		}

		const settings = JSON.stringify(pattern);
		const number = sources.get(settings) ?? nextId++;
		sources.delete(settings);
		sources.set(settings, number);
		numbered.set(pattern, number);

		if (sources.size > MOST_SOURCES) {
			sources.delete(sources.keys().next().value as string);
		}

		return number;
	};

	/** What a frame is made from, in few words: the settings that stand still, and the others' values. */
	const keyAt = (part: IPart<TImages>, frame: number): string => {
		const known = part.keys[frame];

		if (known !== undefined) {
			return known;
		}

		const { group } = part.of;
		// Of the settings as they're made: frames between two steps of a kind that goes by steps are one.
		const pattern = posePatternOf(part, group, frame / part.framesPerSecond);
		const values = part.tracks.map(({ property }) => [property, readPath({ pattern }, property)]);
		const key = `${sourceOf(part.of.group.pattern as TPattern)}|${JSON.stringify(values)}`;
		part.keys[frame] = key;

		return key;
	};

	/** In the part that needs it first; one made for another zoom only stands in, so it's needed less. */
	const waitOf = (frame: IKeptFrame<TImages>) => {
		let least = Number.POSITIVE_INFINITY;

		for (const part of parts.values()) {
			if (frame.at >= 0 && frame.at < part.count && keyAt(part, frame.at) === frame.key) {
				const ahead = (frame.at - part.head + part.count) % part.count;
				const wait = isPlayingNow ? ahead : Math.min(ahead, part.count - ahead);
				least = Math.min(least, frame.place === part.placeKey ? wait : wait + 1e6);
			}
		}

		return least;
	};

	const store = newFrameStore<TImages>({
		open,
		close: (image) => {
			if (typeof HTMLCanvasElement !== "undefined" && image instanceof HTMLCanvasElement) {
				// A canvas of no size gives its memory back at once.
				image.width = 0;
				image.height = 0;
			} else {
				close(image as TImage);
			}
		},
		waitOf,
		isShown: (frame) => [...parts.values()].some((part) => part.shown === frame),
		onOpened: onReady,
		mostOpen,
		mostPacked,
	});

	/** A pattern's part, its loop begun again where its settings or their keyframes are others. */
	const partOf = (doc: TDoc, of: IStandingPattern): IPart<TImages> => {
		const { id, pattern } = of.group;
		const { animation } = doc;
		const { duration, framesPerSecond } = animation;
		const tracks = tracksOfShape(doc, id).filter(
			(track) => track.keys.length > 0 && isPatternTrack(track.property),
		);
		const known = parts.get(id);
		const isSame =
			known?.of.group.pattern === pattern &&
			known.duration === duration &&
			known.framesPerSecond === framesPerSecond &&
			known.tracks.length === tracks.length &&
			known.tracks.every((track, i) => track === tracks[i]);

		if (known && isSame) {
			known.of = of;

			return known;
		}

		const count = Math.max(Math.ceil(duration * framesPerSecond - 1e-6), 1);
		const keys = new Array(count);
		const loop = { of, tracks, animation, duration, framesPerSecond, count, keys };

		if (known) {
			return Object.assign(known, loop, { keptStep: 1, wholeAt: -1 });
		}

		const part: IPart<TImages> = {
			...loop,
			head: 0,
			place: null,
			placeKey: "",
			placedFor: 0,
			scale: 0,
			scaledAt: 0,
			matrix: null,
			shown: null,
			shownAt: 0,
			ownCost: 0,
			bounds: null,
			isBehind: false,
			took: 0,
			trip: 0,
			fileSize: 0,
			packing: "exact",
			fineness: 1,
			keptStep: 1,
			wholeAt: -1,
		};
		parts.set(id, part);

		return part;
	};

	/** What to show at the playhead: its frame, or the latest made just before it, or the last shown. */
	const nearest = (part: IPart<TImages>): IKeptFrame<TImages> | null => {
		for (let back = 0; back <= Math.min(STAND_IN_FRAMES, part.count - 1); back++) {
			const at = (part.head - back + part.count) % part.count;
			const found = store.find(keyAt(part, at), part.placeKey, true);

			if (found) {
				found.at = at;
				part.isBehind = false;

				return found;
			}
		}

		part.isBehind = true;

		return part.shown?.image ? part.shown : null;
	};

	/** One the page draws, of the pattern as it stood when the page last made it. */
	const drawnHere = (doc: TDoc, part: IPart<TImages>, view: TMatrix, time: number) => {
		const { list, bounds } = patternAlone(patternMadeAt(withPatternsAt(doc, time), part.of));
		const place = wholeAt(view, bounds);
		const { canvas, area } = drawFrame(list, place, canvasFor);

		return store.add({
			id: nextId++,
			key: `page ${nextId}`,
			place: placeKeyOf(place),
			scale: place.scale,
			area,
			bounds,
			image: canvas,
			file: null,
			openSize: canvas.width * canvas.height * 4,
			at: -1,
		});
	};

	/** Follows where a pattern is on the canvas; false when none of it is in view. */
	const follow = (
		part: IPart<TImages>,
		matrix: TMatrix,
		bounds: IBounds,
		{ width, height }: IPlayAsked,
	) => {
		const scale = scaleOf(matrix);
		const seen = seenOf(matrix, bounds, width, height);

		if (!seen || !(scale > 0)) {
			return false;
		}

		if (Math.abs(part.scale - scale) > scale * 1e-6) {
			part.scale = scale;
			part.scaledAt = part.place ? now() : 0;
		}

		const { place } = part;
		const isAsLarge = part.placedFor === part.scale;
		// While it's zoomed the pictures there are stretched, unless that's by too much.
		const isDue =
			now() - part.scaledAt >= ZOOM_REST_MS ||
			scale > part.placedFor * 1.6 ||
			scale < part.placedFor * 0.5;

		if (!place || (isAsLarge ? !holdsPlace(place, seen) : isDue)) {
			if (part.placedFor !== part.scale) {
				part.packing = "exact";
				part.fineness = 1;
				part.keptStep = 1;
			}

			part.place = placeFor(matrix, bounds, seen, part.fineness);
			part.placeKey = placeKeyOf(part.place);
			part.placedFor = part.scale;
			part.fileSize = 0;
			part.wholeAt = -1;
		}

		return true;
	};

	/** Whether a frame is one of those kept for the next time round. */
	const isKept = (part: IPart<TImages>, at: number) => at % part.keptStep === 0;

	/**
	 * Makes a loop fit the room there is, once it's known how large its frames are: packed smaller,
	 * then coarser too, and then fewer of them, evenly spaced.
	 */
	const fitLoop = (part: IPart<TImages>, fileSize: number) => {
		part.fileSize = averaged(part.fileSize, fileSize);
		const room = mostPacked / parts.size / part.fileSize;

		if (part.count / part.keptStep <= room) {
			return;
		}

		if (part.packing === "exact") {
			part.packing = "small";
			part.fileSize = 0;

			return;
		}

		if (part.fineness === 1) {
			part.fineness = COARSER;
			// Placed anew at the next frame.
			part.place = null;

			return;
		}

		while (part.count / part.keptStep > room * ROOM_TAKEN) {
			part.keptStep *= 2;
		}

		store.unpack((frame) => keyAt(part, frame.at) === frame.key && !isKept(part, frame.at));
	};

	/** The next frame to make: as far ahead of the playhead as one takes to come, or null. */
	const nextFrame = (part: IPart<TImages>): number | null => {
		const { count, head, framesPerSecond, keptStep } = part;
		const isThere = (at: number) => {
			const key = keyAt(part, at);
			const name = `${key} ${part.placeKey}`;

			return store.has(key, part.placeKey) || inHand.has(name) || failed.has(name);
		};

		if (!isPlayingNow) {
			return isThere(head) ? null : head;
		}

		const perFrame = 1000 / framesPerSecond;
		// One waits for a worker as long as those before it are in hand.
		const lead = Math.min(Math.ceil((part.trip * (1 + 1 / workers)) / perFrame) + 1, count >> 1);
		const firstMissing = (step: number, reach: number) => {
			for (let ahead = 0; ahead < Math.min(reach, count); ahead++) {
				const at = (head + lead + ahead) % count;

				if (at % step === 0 && !isThere(at)) {
					return at;
				}
			}

			return null;
		};
		// The first time round there are fewer made than shown: evenly spaced they look like fewer
		// frames a second, where one after another they'd go by in bursts.
		const share = (part.trip / perFrame / workers) * parts.size;
		let step = 1;

		while (step < share && step < WIDEST_STEP) {
			step *= 2;
		}

		if (part.wholeAt !== store.changes()) {
			for (let kept = Math.max(step, keptStep); kept >= keptStep; kept /= 2) {
				const at = firstMissing(kept, count);

				if (at !== null) {
					return at;
				}
			}

			part.wholeAt = store.changes();
		}

		// Those in between are made to be shown, never while the page draws the pattern itself.
		for (let between = isShowing ? Math.min(step, keptStep / 2) : 0; between >= 1; between /= 2) {
			const at = firstMissing(between, OPENED_AHEAD);

			if (at !== null) {
				return at;
			}
		}

		return null;
	};

	const ask = (doc: TDoc, part: IPart<TImages>, at: number) => {
		const { place, placeKey, of, packing } = part;
		const pattern = posePatternOf(doc, of.group, at / part.framesPerSecond);

		if (!place || !pattern) {
			return;
		}

		const key = keyAt(part, at);
		const name = `${key} ${placeKey}`;
		inHand.add(name);
		const isWanted = () =>
			part.keys[at] === key && part.placeKey === placeKey && (isPlayingNow || part.head === at);
		const work: IFrameWork = {
			kind: "frame",
			pattern,
			place,
			packing: isKept(part, at) ? packing : null,
		};
		make(work, isWanted).then(
			({ image, file, area, bounds, took, packed }) => {
				inHand.delete(name);
				part.took = averaged(part.took, took);
				part.trip = averaged(part.trip, took + packed);

				if (file && part.place === place && part.packing === packing) {
					fitLoop(part, file.size);
				}

				part.bounds = bounds;
				const isCurrent = at < part.count && keyAt(part, at) === key;
				const frame = store.add({
					id: nextId++,
					key,
					place: placeKey,
					scale: place.scale,
					area,
					bounds,
					image,
					// Asked for before it was known that there's no room for all of them.
					file: isCurrent && !isKept(part, at) ? null : file,
					openSize:
						Math.round(area.width * place.scale) * Math.round(area.height * place.scale) * 4,
					at,
				});
				const isAhead =
					isPlayingNow && isCurrent && (at - part.head + part.count) % part.count < part.count / 2;

				if (frame.image && part.isBehind && !isAhead) {
					// Too late for the playhead, or of settings that have changed since, but still
					// nearer to it than what's shown.
					part.shown = frame;
				}

				onReady();
			},
			(reason: unknown) => {
				inHand.delete(name);

				if (reason instanceof CannotMakeError) {
					cannot = true;
				} else if (!(reason instanceof NotWantedError)) {
					failed.add(name);
				}

				onReady();
			},
		);
	};

	/** What a doc's patterns are made from, all of it, in one word. */
	const sourcesIn = (patterns: IStandingPattern[]) =>
		patterns.map(({ group }) => sourceOf(group.pattern as TPattern)).join();

	/** Goes back to the page's own drawing until the patterns are others. */
	const standAside = (patterns: IStandingPattern[]) => {
		isOn = false;
		isShowing = false;
		betterWithout = sourcesIn(patterns);
	};

	/** Begins again to find out how the page does by itself, for other settings. */
	const timeAnew = (sources: string) => {
		ownFor = sources;
		ownGaps = [];
		ownGap = 0;
		ownTook = 0;
		atOnce = 1;
		lateLooks = 0;
	};

	/** Notes how long the page took from one frame to the next. */
	const timeOwn = (gap: number, framesPerSecond: number) => {
		ownGaps.push(gap);
		const isLong = ownGaps.reduce((sum, one) => sum + one, 0) >= TIME_TO_TELL;

		if (ownGaps.length < (isLong ? 3 : FRAMES_TO_TELL)) {
			return;
		}

		const usual = ownGaps.sort((a, b) => a - b)[ownGaps.length >> 1];
		lateLooks = usual > (1000 / framesPerSecond) * LATE_SHARE ? lateLooks + 1 : 0;

		if (isOn && ownGap > 0) {
			const least = (1000 / ownGap) * 2 > framesPerSecond ? 1 : 2;
			atOnce += usual > ownGap * HELD_BACK ? -1 : 1;
			atOnce = Math.min(Math.max(atOnce, least), workers + 1);
		}

		ownGap = ownGap > 0 ? Math.min(ownGap * FORGOTTEN, usual) : usual;
		ownGaps = [];
	};

	const forget = () => {
		parts.clear();
		store.clear();
		failed.clear();
		isOn = false;
		isShowing = false;
		timeAnew("");
		betterWithout = "";
		drawnAt = 0;
	};

	/** How many new frames a second workers make of a pattern, as far as can be told. */
	const madePerSecond = (part: IPart<TImages>) =>
		part.trip > 0 ? ((1000 * workers) / part.trip / parts.size) * COUNTED_ON : 0;

	/** How many frames a second of a pattern pictures would show from the playhead on. */
	const rateOf = (part: IPart<TImages>) => {
		const { count, head, framesPerSecond, placeKey } = part;
		const ahead = Math.min(Math.round(LOOKED_AHEAD * framesPerSecond), count);
		let there = 0;

		for (let i = 0; i < ahead; i++) {
			const key = keyAt(part, (head + i) % count);

			// Those shown go on being shown as the zoom changes, stretched until there are others.
			if (isShowing ? store.find(key, placeKey) !== null : store.has(key, placeKey)) {
				there += 1;
			}
		}

		return (there / ahead) * framesPerSecond + madePerSecond(part);
	};

	/** Whether pictures would show at least `share` of the frames a second the page does by itself. */
	const isAsSmooth = (playing: IPart<TImages>[], share: number) =>
		playing.every(
			(part) => rateOf(part) >= Math.min(1000 / ownGap, part.framesPerSecond * 0.95) * share,
		);

	/** Whether pictures can never do as well: a long loop there's no room for, made too slowly. */
	const isHopeless = (part: IPart<TImages>) =>
		ownGap > 0 &&
		part.keptStep > 1 &&
		part.trip > 0 &&
		part.framesPerSecond / part.keptStep + madePerSecond(part) < 1000 / ownGap;

	/** Makes what's needed next, and opens what's shown next. */
	const prepare = (doc: TDoc, inView: IPart<TImages>[]) => {
		for (const part of inView) {
			for (let ahead = 0; ahead < Math.min(OPENED_AHEAD, part.count); ahead++) {
				const at = (part.head + ahead) % part.count;
				const frame = store.find(keyAt(part, at), part.placeKey);

				if (frame) {
					frame.at = at;
					store.openSoon(frame);
				}
			}
		}

		// One more than there are workers, so none waits for the page to ask again. None are asked
		// for until it's known how the page does without.
		const most = isShowing || !isPlayingNow ? workers + 1 : ownGap > 0 ? atOnce : 0;

		for (let turn = 0; inView.length > 0 && inHand.size < most; turn++) {
			const part = inView[turn % inView.length];
			const next = nextFrame(part);

			if (next !== null) {
				ask(doc, part, next);
			} else if (inView.every((one) => nextFrame(one) === null)) {
				break;
			}
		}
	};

	/** Picks what's shown of a pattern now. */
	const show = (doc: TDoc, part: IPart<TImages>, view: TMatrix) => {
		const before = part.shown;
		part.shown = nearest(part);
		const isStuck =
			isPlayingNow && part.isBehind && now() - part.shownAt > part.ownCost * LEFT_FREE;

		if (part.shown === null || (isStuck && part.shown === before)) {
			if (part.shown !== null) {
				exactAt = null;
			}

			exactAt ??= part.head / part.framesPerSecond;
			const started = now();
			part.shown = drawnHere(doc, part, view, exactAt);
			part.ownCost = now() - started;
		}

		if (part.shown !== before) {
			part.shownAt = now();
		}
	};

	/** Whether it's pictures that the canvas shows from now on. */
	const takesOver = (playing: IPart<TImages>[]) => {
		if (!isPlayingNow) {
			return isShowing || ownTook > SLOW_TO_DRAG;
		}

		if (ownGap > HOLDS_UP) {
			return true;
		}

		return isShowing
			? isAsSmooth(playing, WORSE)
			: ownGap > 0 && isAsSmooth(playing, 1) && playing.every((part) => nearest(part) !== null);
	};

	return {
		size: store.size,
		play: (asked) => {
			const { doc, time, isPlaying, view } = asked;

			if (doc.id !== docId) {
				forget();
				docId = doc.id;
			}

			if (!isOn || cannot) {
				return null;
			}

			const patterns = standingPatternsOf(doc);

			if (patterns.length === 0) {
				return null;
			}

			isPlayingNow = isPlaying;
			const playing = patterns.map((of) => partOf(doc, of));

			for (const [id, part] of parts) {
				if (!playing.includes(part)) {
					parts.delete(id);
				}
			}

			for (const part of playing) {
				part.head = Math.min(Math.round(time * part.framesPerSecond), part.count - 1);
			}

			isShowing = takesOver(playing);
			drawnAt = isShowing ? 0 : drawnAt;

			for (const part of playing) {
				if (isShowing) {
					show(doc, part, view);
				}

				part.bounds ??= boundsOfShapesIn(
					patternMadeAt(withPatternsAt(doc, exactAt ?? time), part.of),
				);
			}

			const shownDoc = withStandIns(
				doc,
				playing.map(({ of, shown, bounds }) => ({ of, box: (shown?.bounds ?? bounds) as IBounds })),
			);
			const scene = sceneOf(shownDoc, time);
			const pictures = new Map<string, IFramePicture>();
			const inView: IPart<TImages>[] = [];

			for (const part of playing) {
				const id = standInIdOf(part.of);
				const onPage = scene.byId.get(id)?.matrix;

				if (!onPage) {
					continue;
				}

				const { shown, matrix: before } = part;
				part.matrix = onPage;
				const bounds = (shown?.bounds ?? part.bounds) as IBounds;

				if (follow(part, multiply(view, onPage), bounds, asked)) {
					inView.push(part);
				}

				if (shown?.image) {
					const { image, area, scale } = shown;
					const isGliding = before !== null && !isSameMatrix(onPage, before);
					pictures.set(id, { id: shown.id, image, area, scale, isGliding });
				}
			}

			prepare(doc, inView);
			const took = playing.every((part) => part.took > 0)
				? playing.reduce((sum, part) => sum + part.took, 0)
				: Number.POSITIVE_INFINITY;

			if (isPlaying && (took < QUICK_MS || (!isShowing && playing.some(isHopeless)))) {
				standAside(patterns);
			}

			const key = [...pictures.values()].map(({ id }) => id).join();

			return isShowing ? { doc: shownDoc, pictures, key } : null;
		},
		drewItself: ({ doc, time, isPlaying }, took) => {
			if (doc.id !== docId) {
				forget();
				docId = doc.id;
			}

			exactAt = time;

			for (const part of parts.values()) {
				// What's shown next is what stands on the canvas now, not what was played before.
				part.shown = null;
			}

			const at = now();
			const isNext = isPlaying && drawnAt > 0;
			const gap = Math.max(at - drawnAt, took);
			drawnAt = isPlaying ? at : 0;
			const playing = sourcesIn(standingPatternsOf(doc));

			if (playing !== ownFor) {
				timeAnew(playing);
			}

			ownTook = averaged(ownTook, took);

			if (isNext) {
				timeOwn(gap, doc.animation.framesPerSecond);
			}

			if (isOn || cannot || playing === "") {
				return;
			}

			const perFrame = 1000 / doc.animation.framesPerSecond;
			const isSlow = lateLooks >= LATE_LOOKS || took > perFrame * FAR_TOO_SLOW;

			if (isSlow && playing !== betterWithout) {
				isOn = true;
				lateLooks = 0;
			}
		},
		rest: store.shutAll,
		letGo: () => {
			for (const part of parts.values()) {
				part.shown = null;
				part.wholeAt = -1;
			}

			store.clear();
			exactAt = null;
		},
		close: forget,
	};
};

/** The list with each picture in place of the rectangle that stands in for its pattern. */
export const withPictures = (list: IDisplayList, pictures: IPlayed["pictures"]): IDisplayList => ({
	...list,
	groups: list.groups.map((group) => {
		const picture = pictures.get(group.shapeId);
		const [first] = group.items;

		if (!picture || !first) {
			return group;
		}

		const { x, y, width, height } = picture.area;
		const item: IPicturedItem = {
			path: [
				["M", x, y],
				["L", x + width, y],
				["L", x + width, y + height],
				["L", x, y + height],
				["Z"],
			],
			matrix: first.matrix,
			picture,
		};

		return { ...group, items: [item] };
	}),
});
