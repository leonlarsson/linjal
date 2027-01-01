import { gazeAt, looksDeep, type TGaze } from "#/doc/gradients/gradientGaze";
import {
	allInLoop,
	alongLoop,
	bentAlike,
	countInLoop,
	meetAlike,
	middleOf,
	playedSecondsOf,
	sameMomentIn,
	staysOf,
} from "#/doc/gradients/gradientLoop";
import { areSameRibbons } from "#/doc/gradients/gradientRibbons";
import {
	MOST_SPOTS,
	type TGradient,
	type TGradientSpot,
	type TSecondShape,
} from "#/doc/gradients/gradientSchema";
import type { IHeard } from "#/doc/gradients/gradientSound";
import { spotsOf } from "#/doc/gradients/gradientSpots";
import { trailOf } from "#/doc/gradients/gradientTrails";
import { prefersCalm } from "#/lib/calm";
import { clamp, lerp, mod, turnBetween } from "#/lib/math";

import { isSmallDevice } from "../workers/smallDevice";

import { drawnPixels } from "./drawnPixels";
import { createGradientEngine } from "./engine";
import { createLiveBends } from "./liveBends";
import { createPace } from "./pace";
import { bringPatternMaps } from "./patternMaps";
import { isScreenWide } from "./wideColor";

/** The settings that glide to where they're set. */
const GLIDING = [
	"size",
	"turn",
	"shiftX",
	"shiftY",
	"softness",
	"folds",
	"detail",
	"light",
	"film",
	"grain",
	"exposure",
	"contrast",
	"saturation",
	"vividness",
	"blackness",
	"hue",
	"sway",
	"rewind",
	"zoom",
] as const;

/** How long most of the way takes, in ms. */
const GLIDE_MS = 80;
const COLORS_MS = 110;
const BECOMES_MS = 420;
const COMES_BACK_MS = 150;
const LOOKS_ROUND_MS = 130;

/** How many frames a picture at rest goes on getting smoother. */
const LOOKS = 24;
/** The same without a graphics card, where each one holds up the page, so they come one at a time. */
const LOOKS_WITHOUT_CARD = 6;
/** The same for one with trails, which are made of all of them; and in each frame while a hand is on it. */
const TRAIL_LOOKS = 256;
const ROUGH_LOOKS = 6;
/** How many of those the trail it left while it played counts for, once it's still. */
const TRAIL_KEPT = 24;

/** A color of a mesh that comes or goes grows from this or shrinks to it, before it's all gone. */
const LEAST_REACH = 0.02;
const SPOT_PARTS = ["x", "y", "tone", "reach"] as const;

/** The colors of a mesh on their way to where they're set, and whether they're there. */
const spotsToward = (from: TGradientSpot[], to: TGradientSpot[], by: number) => {
	const [now, goals] = [from, to].map((spots) => new Map(spots.map((spot) => [spot.id, spot])));
	let isThere = true;
	const ids = [...new Set([...goals.keys(), ...now.keys()])];
	const spots = ids.flatMap((id) => {
		const goal = goals.get(id);
		const start = now.get(id) ?? (goal && { ...goal, reach: LEAST_REACH });
		const end = goal ?? (start && { ...start, reach: LEAST_REACH });

		if (!start || !end) {
			return [];
		}

		const next = { ...end };

		for (const part of SPOT_PARTS) {
			if (Math.abs(end[part] - start[part]) > 0.0015) {
				next[part] = lerp(start[part], end[part], by);
				isThere = false;
			}
		}

		return goal || next.reach > LEAST_REACH * 1.2 ? [next] : [];
	});

	return { spots: isThere ? to : spots.slice(0, MOST_SPOTS), isThere };
};

const SECOND_PARTS = ["size", "turn", "amount"] as const;

/** The same for its other shapes, which come and go only along with another picture. */
const moreShapesToward = (from: TSecondShape[], to: TSecondShape[], by: number) => {
	let isThere = true;
	const moreShapes = to.map((goal, i) => {
		const next = { ...goal };

		for (const part of SECOND_PARTS) {
			const now = from[i]?.[part] ?? goal[part];
			const way = part === "turn" ? turnBetween(now, goal[part]) : goal[part] - now;

			if (Math.abs(way) > 0.0015) {
				next[part] = now + way * by;
				isThere = false;
			}
		}

		return next;
	});

	return { moreShapes: isThere ? to : moreShapes, isThere };
};

/** Whether two are drawn from the same shapes, so one can go to the other without a new picture. */
const areSameShapes = (one: TGradient, other: TGradient) =>
	one.shape === other.shape &&
	one.seed === other.seed &&
	one.moreShapes.length === other.moreShapes.length &&
	meetAlike(one, other);

/** How a gradient is seen at a moment, for a still picture of it. */
export interface ISeenNow {
	time: number;
	heard: IHeard | null;
}

const isSame = (one: TGradient, other: TGradient) =>
	one.seed === other.seed && one.shape === other.shape;

/** Whether another of the same loop is in hand, rather than the one in hand being at another place of it. */
const isTurned = (from: TGradient, to: TGradient) => {
	const all = allInLoop(from);

	return to.place !== from.place && isSame(all[mod(to.place - from.place, all.length)], to);
};

/** Where in a loop it shows what it did before its gradients got other times or places. */
const stillAt = (time: number, before: TGradient, after: TGradient) => {
	const [was, is] = [staysOf(before), staysOf(after)];
	const { which, by } = alongLoop(time, was);
	const shown = (which + Math.round(by)) % was.length;
	const now = allInLoop(after).findIndex((one) => isSame(one, allInLoop(before)[shown]));

	return now < 0 || now === shown
		? sameMomentIn(time, was, is)
		: mod(time - middleOf(was, shown) + middleOf(is, now), 1);
};

/**
 * A gradient on a canvas on the page, which goes from what it was to what it's set to.
 * It draws only while something moves: a still one costs nothing.
 */
export const createLiveGradient = (canvas: HTMLCanvasElement) => {
	const engine = createGradientEngine(canvas);

	if (!engine) {
		return null;
	}

	const isSmall = isSmallDevice();
	let target: TGradient | null = null;
	let shown: TGradient | null = null;
	const bends = createLiveBends();
	let size = { width: 1, height: 1 };
	let time = 0;
	let isPlaying = false;
	let isHeld = false;
	/** What a sound makes of the gradient just now, for one that moves to a song or a room. */
	let hear: ((gradient: TGradient) => IHeard) | null = null;
	/** What it was drawn as last, for one that moves to a sound. */
	let heardLast: IHeard | null = null;
	/** Whether the time it's at is a song's, which means nothing without that. */
	let isSongTime = false;
	/** Whether hands are on the one in hand while its song is stopped: that one is then shown, not the song's. */
	let isBesideSong = false;
	/** The moment last drawn, or none when that one has to be drawn anew. */
	let drawnTime = -1;
	/** Where whoever moves the pointer wants to look from, and where they do so far. */
	let wantedGaze: TGaze = [0, 0];
	let gaze: TGaze = [0, 0];
	/** Whether a loop of several is on its way back to the one in hand, which is what hands change. */
	let comesBack = false;
	/** Whether hands change all of a loop at once: there's then no one of it to go back to. */
	let isBentAsOne = false;
	let arrived = 1;
	let frame = 0;
	let last = 0;
	const pace = createPace(isSmall);
	/** Whether the last frame was drawn at all, or its shaders were still being made. */
	let wasDrawn = false;
	let wasMoving = true;
	/** Whether it was last drawn on from the trail it had. */
	let wasTrailing = false;
	/** How many looks were taken at the picture as it is, since it came to rest. */
	let looked = 0;
	/** The size it was last drawn at, in pixels. */
	let drawnAt = "";
	/** Whether the map of its pattern is on its way; one at a time, so a drag asks only for the latest. */
	let isWaiting = false;
	const onDrawn = new Set<() => void>();

	const glide = (by: number) => {
		if (!target || !shown) {
			return true;
		}

		let isThere = true;
		const next = { ...target };

		for (const key of GLIDING) {
			const isTurn = key === "turn" || key === "hue";
			const way = isTurn ? turnBetween(shown[key], target[key]) : target[key] - shown[key];

			if (Math.abs(way) > 0.0015) {
				next[key] = shown[key] + way * by;
				isThere = false;
			}
		}

		if (target.shape === "mesh" && shown.shape === "mesh") {
			const moved = spotsToward(spotsOf(shown), spotsOf(target), by);
			next.spots = moved.spots;
			isThere &&= moved.isThere;
		}

		if (areSameShapes(shown, target)) {
			const moved = moreShapesToward(shown.moreShapes, target.moreShapes, by);
			next.moreShapes = moved.moreShapes;
			isThere &&= moved.isThere;
		}

		shown = next;

		return isThere;
	};
	/** Goes to where it's looked from, and says whether it's there. */
	const lookRound = (ms: number) => {
		const by = 1 - Math.exp(-ms / LOOKS_ROUND_MS);
		const isThere = gaze.every((value, i) => Math.abs(wantedGaze[i] - value) < 0.002);
		gaze = isThere
			? wantedGaze
			: [lerp(gaze[0], wantedGaze[0], by), lerp(gaze[1], wantedGaze[1], by)];

		return isThere;
	};
	const draw = (now: number) => {
		frame = 0;

		if (!target) {
			return;
		}

		const ms = clamp(now - last, 1, 60);

		if (wasMoving && wasDrawn) {
			pace.took(now - last);
		}

		last = now;

		if (isPlaying) {
			time = (time + (ms / 1000 / playedSecondsOf(target)) * (heardLast?.speed ?? 1)) % 1;
		}

		if (comesBack && !isPlaying) {
			isBesideSong = true;
			const way = time > 0.5 ? 1 - time : -time;
			time += way * (prefersCalm() ? 1 : 1 - Math.exp(-ms / COMES_BACK_MS));
			comesBack = Math.abs(way) > 0.001;
			time = comesBack ? time : 0;
		}

		arrived = prefersCalm() ? 1 : Math.min(arrived + ms / BECOMES_MS, 1);
		const by = prefersCalm() ? 1 : 1 - Math.exp(-ms / GLIDE_MS);
		const isThere = [glide(by), bends.goOn(ms, isHeld, by), arrived === 1].every(Boolean);
		const bent = { ...(shown ?? target), bends: bends.now() };
		const seen = isBentAsOne ? bentAlike(bent) : bent;
		const heard = isBesideSong ? null : hear?.(seen);
		heardLast = heard ?? null;

		if (heard?.time !== undefined) {
			({ time } = heard);
			isSongTime = true;
		}

		const isSettling = heard?.isSettling === true;
		const isMoving =
			!isThere || isPlaying || isHeld || comesBack || isSettling || time !== drawnTime;
		const hasTrail = trailOf(seen) > 0;
		// Playing, it goes on from the trail it has, which is only made anew once it's still.
		const isTrailing = hasTrail && isPlaying && drawnTime >= 0 && looked > 0;
		const since = isTrailing ? drawnTime : undefined;
		const { isWithoutCard } = engine;
		const most = hasTrail ? TRAIL_LOOKS : isWithoutCard ? LOOKS_WITHOUT_CARD : LOOKS;
		drawnTime = time;
		const isLooking = !lookRound(ms);
		const pixels = drawnPixels(size, isSmall);
		const isBlending = engine.isBlending();

		if (!isTrailing && (isMoving || isBlending || wasMoving)) {
			// What it left behind while it played is much like what it leaves at rest.
			looked = wasTrailing && !isMoving ? Math.min(looked, TRAIL_KEPT) : 0;
		}

		const [width, height] = [size.width * pixels, size.height * pixels].map(Math.round);

		// In another size it's another picture, and looks at the one before don't count.
		if (drawnAt !== `${width}x${height}`) {
			drawnAt = `${width}x${height}`;
			looked = isTrailing ? looked : 0;
		}

		const coming = isWaiting ? null : bringPatternMaps(target, { width, height });

		if (coming) {
			isWaiting = true;
			void coming.then(() => {
				isWaiting = false;
				start();
			});
		}

		const [x, y] = gazeAt(time);
		// In a hand its trail is made of only a few looks, all of them each time.
		const isRough = hasTrail && !isTrailing && (isMoving || isBlending);
		const drawnAs = pace.now(1 + seen.moreShapes.length);
		// One that leaves a trail is drawn twice for each look.
		const each = isTrailing ? Math.ceil(drawnAs.looks / 2) : drawnAs.looks;
		const atOnce = isWithoutCard && !hasTrail ? 1 : each;
		const looks = isRough ? ROUGH_LOOKS : isTrailing ? each : Math.min(atOnce, most - looked);
		const isDrawn = engine.draw(heard?.gradient ?? seen, {
			width,
			height,
			time,
			swells: heard?.swells,
			fineness: isMoving ? drawnAs.fineness : 1,
			isQuick: isMoving,
			isWide: isScreenWide(),
			// Looked at from elsewhere the picture itself is the same: once it's smooth it's not drawn again.
			looks,
			hasLooked: looked,
			since,
			gaze: [clamp(x + gaze[0], -1, 1), clamp(y + gaze[1], -1, 1)],
			arrived: arrived * arrived * (3 - 2 * arrived),
			colorsBy: prefersCalm() ? 1 : 1 - Math.exp(-ms / COLORS_MS),
		});

		if (isDrawn) {
			for (const told of onDrawn) {
				told();
			}
		}

		// Playing, all it had counts, or a long trail would be cut short.
		looked = isDrawn ? (isTrailing ? looked + 1 : Math.min(looked + looks, most)) : 0;

		if (isMoving || isLooking || engine.isBlending() || looked < most) {
			wake();
		}

		wasMoving = isMoving;
		wasDrawn = isDrawn;
		wasTrailing = isTrailing;
	};
	const wake = () => {
		if (!frame) {
			frame = requestAnimationFrame(draw);
		}
	};
	const start = () => {
		if (!frame) {
			last = performance.now() - 16;
			wake();
		}
	};
	const onBack = () => {
		// The graphics card lost what it had drawn.
		looked = 0;
		start();
	};
	canvas.addEventListener("webglcontextrestored", onBack);

	return {
		/** Goes to a gradient; one that's bent as one has the same done to all of its loop. */
		show: (gradient: TGradient, bentAsOne = false) => {
			isBentAsOne = bentAsOne;
			// Its colors may be all that changed, and nothing moves for those.
			looked = isPlaying ? Math.min(looked, 1) : 0;
			const count = countInLoop(gradient);
			const isOfLoop = !!target && count === countInLoop(target) && count > 1;

			engine.prepareFor(gradient);
			comesBack = (count > 1 || comesBack) && !isPlaying && !isBentAsOne;

			if (target && isOfLoop && isTurned(target, gradient)) {
				// Another of the same loop is in hand: it's gone round to from where it was.
				time = mod(time - middleOf(staysOf(target), mod(gradient.place - target.place, count)), 1);
				target = gradient;
				shown = gradient;
				bends.show(gradient.bends, true);
				start();

				return;
			}

			if (target && isOfLoop) {
				time = stillAt(time, target, gradient);
			} else if (target && count !== countInLoop(target)) {
				time = 0;
			}

			const isOther = !target || !areSameShapes(target, gradient);

			if (isOther && target) {
				engine.holdBefore(!areSameRibbons(target.ribbons, gradient.ribbons));
				arrived = 0;
			}

			target = gradient;

			if (isOther || !shown) {
				// Another picture comes in as it is, rather than bending into place.
				shown = gradient;
			}

			bends.show(gradient.bends, isOther);
			start();
		},
		resize: (width: number, height: number) => {
			size = { width: Math.max(width, 1), height: Math.max(height, 1) };
			start();
		},
		/** Whether a hand is on it, which it then follows closely. */
		hold: (held: boolean) => {
			isHeld = held;
			comesBack ||= held && !isBentAsOne && target !== null && countInLoop(target) > 1;
			start();
		},
		/** Where one with depth is looked at from; not for whoever asked for less motion. */
		lookFrom: (from: TGaze) => {
			if (!prefersCalm() && target && looksDeep(target)) {
				wantedGaze = from;
				start();
			} else {
				wantedGaze = [0, 0];
				gaze = [0, 0];
			}
		},
		play: (plays: boolean) => {
			isPlaying = plays;
			comesBack &&= !plays;
			isBesideSong &&= !plays;
			start();
		},
		/** Goes back to where the loop begins, which is where a mesh has its colors where they were put. */
		comeBack: () => {
			comesBack = true;
			start();
		},
		/** Moves to a sound from now on, by what that makes of a gradient, or to its own loop again. */
		hear: (how: ((gradient: TGradient) => IHeard) | null) => {
			if (!how && isSongTime) {
				time = 0;
				isSongTime = false;
			}

			hear = how;
			isBesideSong = false;
			comesBack = false;
			drawnTime = -1;
			start();
		},
		goTo: (share: number) => {
			time = share;
			isBesideSong = false;
			start();
		},
		/** What there is to see just now: how far round its loop, and what a sound makes of it. */
		seenNow: (): ISeenNow => ({ time, heard: heardLast }),
		/** Has the shaders for one it may go on to made ahead. */
		prepareFor: engine.prepareFor,
		/** Is told after each drawing; hands back what stops that. */
		onDrawn: (told: () => void) => {
			onDrawn.add(told);

			return () => {
				onDrawn.delete(told);
			};
		},
		close: () => {
			// What's still on its way then finds nothing to draw.
			target = null;
			cancelAnimationFrame(frame);
			canvas.removeEventListener("webglcontextrestored", onBack);
			engine.close();
		},
	};
};

export type TLiveGradient = NonNullable<ReturnType<typeof createLiveGradient>>;
