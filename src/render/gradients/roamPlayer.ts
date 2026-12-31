import { countInLoop, ownLookOf } from "#/doc/gradients/gradientLoop";
import type { TGradient } from "#/doc/gradients/gradientSchema";
import type { IHeard } from "#/doc/gradients/gradientSound";
import { createRoam, swaySecondsOf } from "#/editor/gradients/roaming";
import { prefersCalm } from "#/lib/calm";
import { clamp, lerp, smooth, TAU } from "#/lib/math";

import { isSmallDevice } from "../workers/smallDevice";

import { drawnPixels } from "./drawnPixels";
import { createGradientEngine } from "./engine";
import { createPace } from "./pace";
import { bringPatternMaps } from "./patternMaps";
import { isScreenWide } from "./wideColor";

/** How much of the time one has goes by on the way to the next, and how long that is at the most, in seconds. */
const CROSSES = 0.4;
const LONGEST_CROSSING = 24;
/** The same for one that's asked for now, and for one that's hurried on while it's on its way. */
const ASKED_CROSSING = 5;
const HURRIED_CROSSING = 1.6;
/** How far on the way one that's asked for sets off, since nothing is seen of the first part. */
const SETS_OFF = 0.08;
/** How long it takes to go faster or slower on the way, in seconds. */
const CHANGES_PACE = 0.25;
/** How hard a beat is that a change begins on, 0 to 1, and how far from when it was due that can be, in seconds. */
const STRONG = 0.5;
const OFF_TIME = 3;
/** How much of the way in a second it sets off with then, so that's seen on the beat. */
const BEAT_RATE = 0.8;
/** How much faster it sways to a sound: as slow as it is by itself, loud and quiet would look the same. */
const WITH_SOUND = 2;
/** How long it takes to go over to that and back, in seconds. */
const TAKES_UP = 0.6;
/** How long it takes to get going and to come to rest, in seconds. */
const STARTS = 0.4;
/** The least time between two frames, in ms: a faster screen shows each of them twice. */
const LEAST_BETWEEN = 9;
/** The best way it's drawn as it plays (`createPace()`): it has all evening, and needn't warm the room. */
const BEST_WAY = 3;
/** How large shapes are drawn against the picture where only the drawing itself counts. */
const SMALLEST = 0.02;
/** How many frames one at rest goes on getting smoother. */
const LOOKS = 24;

/** One that's shown, and how long it has been, in seconds. */
interface IShown {
	gradient: TGradient;
	age: number;
}

/** As it's drawn while it goes on: a trail would be made anew for each frame. */
const alone = (gradient: TGradient): TGradient => ({
	...gradient,
	others: [],
	place: 0,
	effects: gradient.effects.filter(({ kind }) => kind !== "trails"),
});

/** Seen from a little nearer and from a little beside, never twice from the same place. */
const lookedAt = ({ gradient, age }: IShown): TGradient => {
	// What a hand did stays where it is on the screen, and would come apart from what's under it.
	if (prefersCalm() || gradient.bends.length > 0 || gradient.ribbons.length > 0) {
		return gradient;
	}

	return {
		...gradient,
		size: gradient.size * (1 + 0.07 * (1 - Math.cos((age / 130) * TAU))),
		turn: gradient.turn + 3 * Math.sin((age / 170) * TAU),
		shiftX: gradient.shiftX + 0.06 * Math.sin((age / 110) * TAU),
		shiftY: gradient.shiftY + 0.04 * Math.sin((age / 90) * TAU),
	};
};

export interface IRoamOptions {
	/** How long each stays, with the way to the next, in seconds. */
	seconds: number;
	staysNear: boolean;
	/** How far round its sway the first one is, 0 to 1. */
	swayed?: number;
	/** Another one is more there than the last. */
	onShown?: (gradient: TGradient) => void;
	/** The first of it is on the page. */
	onDrawn?: () => void;
}

/**
 * A gradient that goes on into another and another for as long as it's let.
 * The next one is chosen and made ready as soon as the last has come.
 * On the way there only one of the two is drawn each frame, so none takes longer than any other.
 */
export const createRoamPlayer = (
	canvas: HTMLCanvasElement,
	first: TGradient,
	{ seconds: firstSeconds, staysNear, swayed: firstSwayed = 0, onShown, onDrawn }: IRoamOptions,
) => {
	const engine = createGradientEngine(canvas);

	if (!engine) {
		return null;
	}

	const isSmall = isSmallDevice();
	const pace = createPace(isSmall, BEST_WAY);
	const roam = createRoam(first);
	roam.stayNear(staysNear);
	let seconds = firstSeconds;
	let size = { width: 1, height: 1 };
	let now: IShown = { gradient: alone(first), age: 0 };
	let next: IShown | null = null;
	let isReady = false;
	/** How far it has gone over into the next, 0 to 1. */
	let crossed = 0;
	/** How long the one that's there has been, since it came. */
	let stayed = 0;
	/** How much of the way it goes in a second. */
	let rate = 0;
	/** How long it's asked to take to the next one, or null while nobody asks. */
	let asked: number | null = null;
	let isPlaying = true;
	/** How fast it goes, 0 to 1: it neither starts nor stops at once. */
	let speed = 0;
	let swayed = firstSwayed;
	/** How fast it sways, against how it does by itself. */
	let pull = 1;
	let frame = 0;
	let last = 0;
	let wasMoving = false;
	let wasDrawn = false;
	let hasDrawn = false;
	let looked = 0;
	/** Which of the two was drawn last on the way to the next. */
	let drew: "leaving" | "scene" = "scene";
	let drawnAt = "";
	let isWaiting = false;
	/** What the sound in a room makes of a gradient just now, and what it made of the last one. */
	let hear: ((gradient: TGradient) => IHeard) | null = null;
	let heard: IHeard | null = null;
	/** How long ago a strong beat was heard, in seconds. */
	let sinceBeat = Number.POSITIVE_INFINITY;

	const isCrossing = () => next !== null && crossed > 0;
	const crossingSeconds = () => Math.min(seconds * CROSSES, LONGEST_CROSSING);
	/** Both as a loop of two, which is how one becomes the other. */
	const both = (to: IShown): TGradient => ({
		...lookedAt(now),
		others: [{ id: "next", ...ownLookOf(lookedAt(to)) }],
	});
	const shownNow = () => (next && crossed > 0.5 ? next : now).gradient;
	/**
	 * Chooses the next one, or has its shaders made, or draws with them for the first time: one thing a frame.
	 * Many cards only finish a shader as it's first drawn with, which holds them up for a moment.
	 * That's done as small as can be, under the picture and while it hardly moves, never on the way.
	 */
	const makeReady = (width: number, height: number) => {
		if (!next) {
			if (roam.gather() || asked) {
				next = { gradient: alone(roam.next()), age: 0 };
			}
		} else if (!isReady && engine.prepareFor(both(next))) {
			isReady = engine.draw(both(next), {
				width,
				height,
				time: 0.25,
				swayed,
				fineness: SMALLEST,
				isQuick: true,
			});
		}
	};
	const cross = (by: number) => {
		if (!next) {
			return;
		}

		if (crossed === 0) {
			const isBeat = sinceBeat === 0;
			const off = Math.min(seconds / 10, OFF_TIME);
			const early = isBeat ? off : sinceBeat < off ? -off : 0;
			const isTime = isPlaying && stayed >= seconds - crossingSeconds() - early;

			if (!isReady || !(isTime || asked)) {
				return;
			}

			crossed = asked || isBeat ? SETS_OFF : 0;
			rate = isBeat ? BEAT_RATE : 0;
		}

		const wasShown = shownNow();
		const wanted = asked ? 1 / Math.min(asked, crossingSeconds()) : speed / crossingSeconds();
		rate = lerp(rate, wanted, 1 - Math.exp(-by / CHANGES_PACE));
		crossed += by * rate;

		if (shownNow() !== wasShown) {
			onShown?.(shownNow());
		}

		if (crossed >= 1) {
			now = next;
			next = null;
			isReady = false;
			crossed = 0;
			stayed = 0;
			asked = null;
		}
	};
	const goOn = (by: number) => {
		speed = clamp(speed + ((isPlaying ? 1 : -1) * by) / STARTS, 0, 1);
		const goes = by * smooth(speed);
		const sways = lerp(
			swaySecondsOf(now.gradient),
			swaySecondsOf((next ?? now).gradient),
			smooth(crossed),
		);
		const wanted = heard?.beat === undefined ? 1 : (heard.speed ?? 1) * WITH_SOUND;
		pull = lerp(pull, wanted, 1 - Math.exp(-by / TAKES_UP));
		swayed = (swayed + (goes / sways) * pull) % 1;
		sinceBeat = (heard?.beat ?? 0) > STRONG ? 0 : sinceBeat + by;
		stayed += goes;
		now.age += goes;

		if (next && crossed > 0) {
			next.age += goes;
		}

		cross(by);
	};
	const draw = (time: number) => {
		frame = 0;
		const took = time - last;

		if (took < LEAST_BETWEEN) {
			wake();

			return;
		}

		last = time;

		if (wasMoving && wasDrawn) {
			pace.took(took);
		}

		goOn(clamp(took, 1, 60) / 1000);
		const by = drawnPixels(size, isSmall);
		const [width, height] = [size.width * by, size.height * by].map(Math.round);
		makeReady(width, height);
		const quiet = next && isCrossing() ? both(next) : lookedAt(now);
		heard = hear?.(quiet) ?? null;
		const picture = heard?.gradient ?? quiet;
		const isMoving = speed > 0 || asked !== null || heard?.isSettling === true;

		if (isMoving || wasMoving || drawnAt !== `${width}x${height}`) {
			looked = 0;
		}

		drawnAt = `${width}x${height}`;
		drew = drew === "scene" ? "leaving" : "scene";
		// Both of the two are drawn anew while a beat may go through them, as fast as that is.
		const inTurn = isMoving && heard?.beat === undefined;
		const counts = [picture, ...picture.others].map(({ moreShapes }) => 1 + moreShapes.length);
		const drawnAs = pace.now(
			inTurn ? Math.max(...counts) : counts.reduce((sum, count) => sum + count, 0),
		);
		const looks = isMoving ? drawnAs.looks : Math.min(drawnAs.looks, LOOKS - looked);
		const coming = isWaiting ? null : bringPatternMaps(picture, { width, height });

		if (coming) {
			isWaiting = true;
			void coming.then(() => {
				isWaiting = false;
				looked = 0;
				wake();
			});
		}

		wasDrawn = engine.draw(picture, {
			width,
			height,
			// Half of a loop of two is the way from the one to the other.
			time: countInLoop(picture) > 1 ? crossed / 2 : 0,
			swayed,
			anew: inTurn ? drew : undefined,
			swells: heard?.swells,
			fineness: isMoving ? drawnAs.fineness : 1,
			isQuick: isMoving,
			isWide: isScreenWide(),
			looks,
			hasLooked: looked,
		});
		looked = wasDrawn ? looked + looks : 0;
		wasMoving = isMoving;

		if (wasDrawn && !hasDrawn) {
			hasDrawn = true;
			onDrawn?.();
		}

		if (isMoving || isPlaying || !wasDrawn || !isReady || looked < LOOKS) {
			wake();
		}
	};
	const wake = () => {
		if (!frame && !isClosed) {
			frame = requestAnimationFrame(draw);
		}
	};
	const onBack = () => {
		// The graphics card lost what it had, the next one's shaders too.
		isReady = false;
		looked = 0;
		wake();
	};
	let isClosed = false;
	canvas.addEventListener("webglcontextrestored", onBack);
	wake();

	return {
		resize: (width: number, height: number) => {
			size = { width: Math.max(width, 1), height: Math.max(height, 1) };
			wake();
		},
		play: (plays: boolean) => {
			isPlaying = plays;

			if (!plays) {
				// It comes to rest where it is, also halfway to one that was asked for.
				asked = null;
			}

			wake();
		},
		/** Goes on to the next one now, also while it's paused; faster if it's on its way there. */
		goOnNow: () => {
			asked = crossed > 0 ? HURRIED_CROSSING : ASKED_CROSSING;
			wake();
		},
		/** Moves to a sound from now on, or to none. */
		hear: (how: ((gradient: TGradient) => IHeard) | null) => {
			hear = how;
			wake();
		},
		setSeconds: (each: number) => {
			seconds = each;
		},
		stayNear: (stays: boolean) => {
			roam.stayNear(stays);

			// One that was chosen by the other choice, and hasn't set off yet.
			if (next && crossed === 0) {
				roam.takeBack();
				next = null;
				isReady = false;
			}

			wake();
		},
		close: () => {
			isClosed = true;
			cancelAnimationFrame(frame);
			canvas.removeEventListener("webglcontextrestored", onBack);
			engine.close();
		},
	};
};

export type TRoamPlayer = NonNullable<ReturnType<typeof createRoamPlayer>>;
