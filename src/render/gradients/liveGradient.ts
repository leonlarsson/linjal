import type { TGradient, TGradientBend } from "#/doc/gradients/gradientSchema";
import { prefersCalm } from "#/lib/calm";
import { clamp } from "#/lib/math";

import { isSmallDevice } from "../workers/smallDevice";

import { createGradientEngine } from "./engine";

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
	"hue",
	"sway",
] as const;

/** How long most of the way takes, in ms. */
const GLIDE_MS = 80;
const COLORS_MS = 110;
const BECOMES_MS = 420;

const BEND_PARTS = ["x", "y", "toX", "toY", "reach", "turn", "growth"] as const;

type TParts = Record<(typeof BEND_PARTS)[number], number>;

interface ISprungBend {
	now: TParts;
	speed: TParts;
	/** Where it's going: a bend that was taken away goes back to doing nothing, and is dropped there. */
	to: TParts;
	isGoing: boolean;
}

/** In hand it's close behind the finger; let go of, it swings a little before it's still. */
const HELD = { pull: 620, drag: 44 };
const LOOSE = { pull: 190, drag: 15 };

/** Least fine a shape is drawn while it moves, as a share of the picture's pixels each way. */
const LEAST_FINE = 0.34;
/** A frame that takes longer than this, in ms, is too long. */
const LONG_FRAME = 21;

const partsOf = ({ id: _, ...parts }: TGradientBend): TParts => ({
	...parts,
	growth: Math.log(parts.growth),
});

const stillPart = () => Object.fromEntries(BEND_PARTS.map((part) => [part, 0])) as TParts;

/** The same place taken hold of, with nothing done to it. */
const undoneOf = (parts: TParts): TParts => ({
	...parts,
	toX: parts.x,
	toY: parts.y,
	turn: 0,
	growth: 0,
});

/** How far from settled a bend may be when it's as good as still. */
const isStill = ({ now, speed, to }: ISprungBend) =>
	BEND_PARTS.every((part) => {
		const fine = part === "turn" ? 0.08 : 0.0006;

		return Math.abs(now[part] - to[part]) < fine && Math.abs(speed[part]) < fine * 8;
	});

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
	const mostPixels = isSmall ? 2_600_000 : 8_300_000;
	let target: TGradient | null = null;
	let shown: TGradient | null = null;
	let bends = new Map<string, ISprungBend>();
	let size = { width: 1, height: 1 };
	let time = 0;
	let isPlaying = false;
	let isHeld = false;
	let arrived = 1;
	let frame = 0;
	let last = 0;
	let fineness = isSmall ? 0.6 : 0.85;
	let pace = 16;
	/** The least fine that turned out too much for this machine. */
	let ceiling = 1;
	let sinceChange = 0;
	let wasMoving = true;
	const onDrawn = new Set<() => void>();

	const glide = (ms: number) => {
		if (!target || !shown) {
			return true;
		}

		const by = prefersCalm() ? 1 : 1 - Math.exp(-ms / GLIDE_MS);
		let isThere = true;
		const next = { ...target };

		for (const key of GLIDING) {
			let way = target[key] - shown[key];

			if (key === "turn" || key === "hue") {
				way = ((((way + 180) % 360) + 360) % 360) - 180;
			}

			if (Math.abs(way) > 0.0015) {
				next[key] = shown[key] + way * by;
				isThere = false;
			}
		}

		shown = next;

		return isThere;
	};
	const spring = (ms: number) => {
		let isThere = true;
		const isCalm = prefersCalm();
		const { pull, drag } = isHeld ? HELD : LOOSE;
		// In short steps, or one late frame would throw it off.
		const steps = Math.ceil(ms / 8);
		const step = ms / steps / 1000;

		for (const [id, bend] of bends) {
			if (isCalm) {
				bend.now = { ...bend.to };
				bend.speed = stillPart();
			}

			for (let i = 0; i < steps; i++) {
				for (const part of BEND_PARTS) {
					bend.speed[part] +=
						((bend.to[part] - bend.now[part]) * pull - bend.speed[part] * drag) * step;
					bend.now[part] += bend.speed[part] * step;
				}
			}

			if (!isStill(bend)) {
				isThere = false;
			} else if (bend.isGoing) {
				bends.delete(id);
			} else {
				bend.now = { ...bend.to };
				bend.speed = stillPart();
			}
		}

		return isThere;
	};
	/** Finer or coarser, by how the frames keep up. */
	const pacedBy = (ms: number) => {
		if (ms > 120) {
			return;
		}

		pace += (ms - pace) * 0.12;
		sinceChange++;

		if (sinceChange > 12 && pace > LONG_FRAME && fineness > LEAST_FINE) {
			ceiling = fineness;
			fineness = Math.max(fineness * 0.82, LEAST_FINE);
			sinceChange = 0;
			pace = 16;
		} else if (sinceChange > 50 && pace < 18 && fineness < ceiling * 0.95) {
			fineness = Math.min(fineness * 1.08, ceiling * 0.95);
			sinceChange = 0;
		}
	};
	const draw = (now: number) => {
		frame = 0;

		if (!target) {
			return;
		}

		const ms = clamp(now - last, 1, 60);

		if (wasMoving) {
			pacedBy(now - last);
		}

		last = now;

		if (isPlaying) {
			time = (time + ms / 1000 / target.loopSeconds) % 1;
		}

		arrived = prefersCalm() ? 1 : Math.min(arrived + ms / BECOMES_MS, 1);
		const isThere = [glide(ms), spring(ms), arrived === 1].every(Boolean);
		const isMoving = !isThere || isPlaying || isHeld;
		const pixels = Math.min(
			Math.min(window.devicePixelRatio || 1, 2),
			Math.sqrt(mostPixels / (size.width * size.height)),
		);
		const isDrawn = engine.draw(
			{
				...(shown ?? target),
				bends: [...bends].map(([id, { now: parts }]) => ({
					id,
					...parts,
					growth: Math.exp(parts.growth),
				})),
			},
			{
				width: size.width * pixels,
				height: size.height * pixels,
				time,
				fineness: isMoving ? fineness : 1,
				arrived: arrived * arrived * (3 - 2 * arrived),
				colorsBy: prefersCalm() ? 1 : 1 - Math.exp(-ms / COLORS_MS),
			},
		);

		if (isDrawn) {
			for (const told of onDrawn) {
				told();
			}
		}

		// Once more when it has come to rest, as fine as the screen is.
		if (isMoving || wasMoving || !isDrawn || engine.isBlending()) {
			wake();
		}

		wasMoving = isMoving;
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
	const onBack = () => start();
	canvas.addEventListener("webglcontextrestored", onBack);

	return {
		show: (gradient: TGradient) => {
			const isOther = !target || gradient.shape !== target.shape || gradient.seed !== target.seed;

			if (isOther && target) {
				engine.holdBefore();
				arrived = 0;
			}

			target = gradient;

			if (isOther || !shown) {
				// Another picture comes in as it is, rather than bending into place.
				shown = gradient;
				bends = new Map();
			}

			const ids = new Set(gradient.bends.map(({ id }) => id));

			for (const bend of gradient.bends) {
				const to = partsOf(bend);
				const known = bends.get(bend.id);

				if (known) {
					known.to = to;
					known.isGoing = false;
				} else {
					bends.set(bend.id, {
						now: isOther ? to : undoneOf(to),
						speed: stillPart(),
						to,
						isGoing: false,
					});
				}
			}

			for (const [id, bend] of bends) {
				if (!ids.has(id)) {
					bend.to = undoneOf(bend.to);
					bend.isGoing = true;
				}
			}

			start();
		},
		resize: (width: number, height: number) => {
			size = { width: Math.max(width, 1), height: Math.max(height, 1) };
			start();
		},
		/** Whether a hand is on it, which it then follows closely. */
		hold: (held: boolean) => {
			isHeld = held;
			start();
		},
		play: (plays: boolean) => {
			isPlaying = plays;
			start();
		},
		goTo: (share: number) => {
			time = share;
			start();
		},
		timeNow: () => time,
		prepare: engine.prepare,
		/** Is told after each drawing; hands back what stops that. */
		onDrawn: (told: () => void) => {
			onDrawn.add(told);

			return () => {
				onDrawn.delete(told);
			};
		},
		close: () => {
			cancelAnimationFrame(frame);
			canvas.removeEventListener("webglcontextrestored", onBack);
			engine.close();
		},
	};
};

export type TLiveGradient = NonNullable<ReturnType<typeof createLiveGradient>>;
