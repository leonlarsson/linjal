import { type Ref, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";

import type { ISize } from "#/doc/artboard";
import { symmetryMatrices } from "#/doc/display/posed";
import {
	colorsOfLine,
	DRAWING_GROUND,
	fittedTo,
	handTimes,
	type IDrawnLine,
	LINE_REACH,
	LINE_WIDTH,
	poseAt,
	spotsAtRest,
	symmetryOf,
	type TTurn,
	TURN_SECONDS,
	TURNS,
} from "#/editor/patterns/drawnLines";
import { around, multiply, rotation, type TVec } from "#/lib/math";
import { type IInkLook, inkOn, type TInk } from "#/render/overprint/ink";
import { type ILinesRequest, linesPicture } from "#/render/pictures/linesPicture";
import { type IPictureMaker, startPictureMaker } from "#/render/workers/pictureMaker";

import { IconButton } from "../kit";
import { useMediaQuery } from "../shell/useMediaQuery";

import { usePen } from "./usePen";
import { useSizeOf } from "./useSizeOf";

import styles from "./Easel.module.css";

/** How long the first line takes to be drawn, and to bloom into what it is in the editor, in ms. */
const DRAWS_IN = 2300;
const BLOOMS_IN = 700;
/** How long the one turn takes after a line, in ms: slow, and it comes to rest by itself. */
const TURNS_IN = 20_000;
const TURN_EASE = "cubic-bezier(0.35, 0, 0.3, 1)";
/** How much of the place is in view before the first line sets out. */
const IN_VIEW = 0.5;
/** The most pixels a picture has: on a very large screen it's a little softer. */
const MOST_PIXELS = 3.2e6;

export interface IEaselHandle {
	size: () => ISize;
	/** How far it has turned, in seconds of a turn as the editor plays it. */
	seconds: () => number;
}

interface IEaselProps {
	ref?: Ref<IEaselHandle>;
	lines: IDrawnLine[];
	colors: string[];
	/** How many copies of the next line there are, and which color it has. */
	copyCount: number;
	tint: number;
	/** Its one line isn't anyone's yet: it's drawn as the place comes into view. */
	drawsItself: boolean;
	onStart: () => void;
	/** Where the line has been since, as it's drawn. */
	onSpots: (spots: TVec[]) => void;
	/** Let go: a line, or nothing worth one. */
	onLine: (line: Omit<IDrawnLine, "id"> | null) => void;
}

const transformAt = (turn: TTurn, seconds: number) => {
	const { angle, scale } = poseAt(turn, seconds);

	return `rotate(${angle}rad) scale(${scale})`;
};

/** A whole turn from where it is, back to there. */
const turnFrom = (turn: TTurn, seconds: number): Keyframe[] =>
	Array.from({ length: 73 }, (_, i) => ({
		transform: transformAt(turn, seconds + (i / 72) * TURN_SECONDS),
	}));

const inkLook = (
	colors: [string, string],
	copyCount: number,
	{ width, height }: ISize,
	angle = 0,
): IInkLook => {
	const middle: TVec = [width / 2, height / 2];
	const turned = around(middle, rotation(angle));
	const back = around(middle, rotation(-angle));

	return {
		colors,
		middle,
		reach: height * LINE_REACH,
		width: Math.max(height * LINE_WIDTH * 0.8, 1.5),
		// They lie as those already there do, which may have turned.
		copies: symmetryMatrices({ origin: middle, symmetry: symmetryOf(copyCount) }).map((copy) =>
			multiply(turned, multiply(copy, back)),
		),
	};
};

const onPage = (spots: TVec[], { width, height }: ISize) =>
	spots.map(([x, y]): TVec => [width / 2 + x * height, height / 2 + y * height]);

const shareOf = ([x, y]: TVec, { width, height }: ISize): TVec => [
	(x - width / 2) / height,
	(y - height / 2) / height,
];

/** What a layer shows, or will once it's made. */
interface ILayer {
	canvas: HTMLCanvasElement | null;
	/** Its lines and everything they were drawn by, in order. */
	keys: string[];
	/** Counts the times it was begun over, so an answer from before is known. */
	round: number;
	turning: Animation | null;
}

/**
 * Where lines are drawn. A line shows under the pointer at once, drawn plainly in every copy; let
 * go, a worker draws it as it is in the editor, and that takes its place. All the lines that turn
 * one way are one picture, which the browser turns by itself, so turning costs the page nothing.
 */
export const Easel = ({
	ref,
	lines: given,
	colors,
	copyCount,
	tint,
	drawsItself,
	onStart,
	onSpots,
	onLine,
}: IEaselProps) => {
	const isCalm = useMediaQuery("(prefers-reduced-motion: reduce)");
	/** What's drawn or turns by itself, for all of twenty seconds, can be paused; at rest it can go again. */
	const [motion, setMotion] = useState<"plays" | "paused" | "rests">("plays");
	const isStill = isCalm || motion === "paused";
	const place = useRef<HTMLDivElement>(null);
	const pictures = useRef<HTMLDivElement>(null);
	const inkCanvases = {
		line: useRef<HTMLCanvasElement>(null),
		glow: useRef<HTMLCanvasElement>(null),
	};
	const ink = useRef<TInk | null>(null);
	const maker = useRef<IPictureMaker<ILinesRequest> | null>(null);
	const layers = useRef<Record<TTurn, ILayer>>({
		1: { canvas: null, keys: [], round: 0, turning: null },
		[-1]: { canvas: null, keys: [], round: 0, turning: null },
	});
	const size = useSizeOf(place);
	/** The one that draws itself shows whole, whatever the place's size. */
	const lines = useMemo(
		() =>
			drawsItself && size
				? given.map((line) => ({ ...line, spots: fittedTo(line.spots, size) }))
				: given,
		[given, drawsItself, size],
	);
	/** Where it stood when it last stopped turning, in seconds of a turn. */
	const stoodAt = useRef(0);
	/** Lines on the ink that aren't in a picture yet. */
	const wet = useRef<{ spots: TVec[]; look: IInkLook }[]>([]);
	const hand = useRef<{ spots: TVec[]; look: IInkLook; turn: TTurn; seconds: number } | null>(null);
	const isWaiting = useRef(false);
	/** Drawing the first line by itself; calling it stops that, with the line gone or whole. */
	const show = useRef<((isWhole: boolean) => void) | null>(null);

	/** Each line turns the other way from the one before. */
	const nextTurn = (): TTurn => (!drawsItself && lines[lines.length - 1]?.turn === 1 ? -1 : 1);

	const seconds = () => {
		const { turning } = layers.current[1];
		const share = turning?.effect?.getComputedTiming().progress ?? 0;

		return (stoodAt.current + share * TURN_SECONDS) % TURN_SECONDS;
	};
	useImperativeHandle(ref, () => ({ seconds, size: () => size ?? { width: 720, height: 400 } }));
	const stand = () => {
		stoodAt.current = seconds();

		for (const turn of TURNS) {
			const layer = layers.current[turn];
			layer.turning?.cancel();
			layer.turning = null;

			if (layer.canvas) {
				layer.canvas.style.transform = transformAt(turn, stoodAt.current);
			}
		}
	};
	const turnOnce = () => {
		stand();

		if (isStill) {
			return;
		}

		for (const turn of TURNS) {
			const layer = layers.current[turn];
			layer.turning =
				layer.canvas?.animate(turnFrom(turn, stoodAt.current), {
					duration: TURNS_IN,
					easing: TURN_EASE,
				}) ?? null;

			if (layer.turning) {
				layer.turning.onfinish = () => setMotion("rests");
			}
		}

		setMotion("plays");
	};
	// Paused halfway through a turn, it stops where it is. Its own line is drawn again after, below.
	useEffect(() => {
		if (isStill) {
			stand();
		} else if (!drawsItself && TURNS.some((turn) => layers.current[turn].keys.length > 0)) {
			turnOnce();
		}
	}, [isStill]);
	const inkAgain = () => {
		ink.current?.clear();

		for (const { spots, look } of wet.current) {
			ink.current?.whole(look, spots);
		}

		if (hand.current) {
			ink.current?.whole(hand.current.look, hand.current.spots);
		}
	};

	useEffect(() => {
		if (!inkCanvases.line.current || !inkCanvases.glow.current) {
			return;
		}

		ink.current = inkOn(inkCanvases.line.current, inkCanvases.glow.current);
		maker.current = startPictureMaker<ILinesRequest>(
			"lines",
			(request) => ({ kind: "lines", request }),
			linesPicture,
		);

		return () => {
			maker.current?.stop();

			for (const turn of TURNS) {
				layers.current[turn].keys = [];
				layers.current[turn].turning?.cancel();
			}
		};
	}, []);

	// The pictures of the lines, made whether or not they're to be seen yet.
	useEffect(() => {
		if (!size) {
			return;
		}

		const side = Math.ceil(Math.hypot(size.width, size.height) * 1.1);
		const ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(MOST_PIXELS) / side);
		const pixels = Math.round(side * ratio);
		let asked = 0;

		for (const turn of TURNS) {
			const layer = layers.current[turn];
			const mine = lines.filter((line) => line.turn === turn);
			const keys = mine.map((line) =>
				[line.id, line.copyCount, size.width, size.height, ...colors].join(),
			);
			const isSame = keys.join("|") === layer.keys.join("|");
			const isOneMore =
				layer.keys.length > 0 && keys.slice(0, -1).join("|") === layer.keys.join("|");

			if (isSame) {
				continue;
			}

			if (!isOneMore) {
				layer.round += 1;
			}

			layer.keys = keys;
			const put = (picture: CanvasImageSource | null) => {
				const { canvas } = layer;
				const ctx = canvas?.getContext("2d");

				if (!canvas || !ctx) {
					return;
				}

				if (!isOneMore || !picture) {
					canvas.width = picture ? pixels : 1;
					canvas.height = canvas.width;
					canvas.style.width = `${side}px`;
					canvas.style.height = `${side}px`;
				}

				if (picture) {
					ctx.globalCompositeOperation = "screen";
					ctx.drawImage(picture, 0, 0, pixels, pixels);
				}
			};

			if (mine.length === 0) {
				put(null);
				continue;
			}

			asked += 1;
			const { round } = layer;
			const wetNow = wet.current.length;
			maker.current?.ask(
				{ lines: isOneMore ? mine.slice(-1) : mine, colors, size, side, ratio },
				(picture) => {
					asked -= 1;

					if (round === layer.round) {
						put(picture);
					}

					if (asked > 0) {
						return;
					}

					isWaiting.current = false;

					if (show.current || hand.current) {
						return;
					}

					wet.current = wet.current.slice(wetNow);
					inkAgain();

					if (!drawsItself && lines.length > 0) {
						turnOnce();
					}
				},
			);
		}

		isWaiting.current = asked > 0;

		if (lines.length === 0) {
			wet.current = [];
			inkAgain();
			stand();
		}
	}, [lines, colors, size]);

	// The first line, drawn as a hand would once it's seen, then blooming into its picture.
	const hasSize = size !== null;
	useEffect(() => {
		const [element, shown] = [place.current, pictures.current];
		const [line] = lines;

		if (!drawsItself || !line || !size || !element || !shown) {
			return;
		}

		if (isStill) {
			return;
		}

		shown.style.opacity = "0";
		const spots = onPage(line.spots, size);
		const times = handTimes(line.spots);
		let [frame, startedAt, done] = [0, 0, 0];
		const fades: Animation[] = [];
		const watch = new IntersectionObserver(
			(entries) => {
				if (entries.some((entry) => entry.isIntersecting)) {
					watch.disconnect();
					ink.current?.clear();
					ink.current?.begin(inkLook(colorsOfLine(line.tint, colors), line.copyCount, size));
					frame = requestAnimationFrame(draw);
				}
			},
			{ threshold: IN_VIEW },
		);
		const end = (isWhole: boolean) => {
			show.current = null;
			watch.disconnect();
			cancelAnimationFrame(frame);

			for (const fade of fades) {
				fade.cancel();
			}

			shown.style.opacity = "";
			ink.current?.clear();

			if (isWhole) {
				turnOnce();
			}
		};
		const bloom = () => {
			if (isWaiting.current) {
				frame = requestAnimationFrame(bloom);

				return;
			}

			const timing = { duration: BLOOMS_IN, easing: "ease-in-out", fill: "forwards" } as const;
			fades.push(shown.animate([{ opacity: 0 }, { opacity: 1 }], timing));

			for (const { current } of Object.values(inkCanvases)) {
				const rest = current && getComputedStyle(current).opacity;

				if (current && rest) {
					fades.push(current.animate([{ opacity: rest }, { opacity: 0 }], timing));
				}
			}

			fades[0].onfinish = () => end(true);
		};
		const draw = (now: number) => {
			startedAt ||= now;
			const share = (now - startedAt) / DRAWS_IN;
			let until = done;

			while (until < spots.length && times[until] <= share) {
				until += 1;
			}

			if (until > done) {
				ink.current?.add(spots.slice(done, until));
				done = until;
			}

			frame = requestAnimationFrame(done < spots.length ? draw : bloom);
		};
		show.current = end;
		watch.observe(element);

		return () => show.current?.(false);
	}, [drawsItself, hasSize, isStill]);

	usePen(place, {
		onHover: (spot) => {
			if (!size || show.current || wet.current.length > 0 || hand.current) {
				return;
			}

			ink.current?.clear();

			if (spot) {
				const turn = nextTurn();
				const look = inkLook(
					colorsOfLine(tint, colors),
					copyCount,
					size,
					drawsItself ? 0 : poseAt(turn, seconds()).angle,
				);
				ink.current?.dots(look, spot);
			}
		},
		onStart: (spot) => {
			if (!size) {
				return;
			}

			show.current?.(false);
			stand();

			if (drawsItself) {
				// What was drawn to show how makes room for whoever is here.
				ink.current?.clear();
				stoodAt.current = 0;

				for (const { canvas } of Object.values(layers.current)) {
					canvas?.getContext("2d")?.reset();
				}
			}

			const turn = nextTurn();
			const look = inkLook(
				colorsOfLine(tint, colors),
				copyCount,
				size,
				poseAt(turn, stoodAt.current).angle,
			);
			hand.current = { spots: [spot], look, turn, seconds: stoodAt.current };
			ink.current?.begin(look);
			ink.current?.add([spot]);
			onStart();
			onSpots([shareOf(spot, size)]);
		},
		onMove: (spots) => {
			hand.current?.spots.push(...spots);
			ink.current?.add(spots);

			if (size) {
				onSpots(spots.map((spot) => shareOf(spot, size)));
			}
		},
		onEnd: (line) => {
			const held = hand.current;
			hand.current = null;

			if (!held || !size) {
				return;
			}

			if (!line) {
				inkAgain();
				onLine(null);

				return;
			}

			wet.current.push({ spots: held.spots, look: held.look });
			const spots = line.map((spot) => shareOf(spot, size));
			onLine({
				spots: spotsAtRest(spots, held.turn, held.seconds),
				drawnAs: spots,
				copyCount,
				turn: held.turn,
				tint,
			});
		},
	});

	return (
		<div className={styles.room}>
			<div ref={place} className={styles.easel} style={{ background: DRAWING_GROUND }}>
				<div ref={pictures} className={styles.pictures}>
					{TURNS.map((turn) => (
						<canvas
							key={turn}
							ref={(canvas) => {
								layers.current[turn].canvas = canvas;
							}}
							className={styles.layer}
						/>
					))}
				</div>

				<canvas ref={inkCanvases.glow} className={styles.glow} />

				<canvas ref={inkCanvases.line} className={styles.ink} />
			</div>

			{!isCalm && given.length > 0 && (
				<div className={styles.corner}>
					<IconButton
						icon={motion === "plays" ? "pause" : "play"}
						label={motion === "plays" ? "Pause" : "Play"}
						onClick={() => {
							if (motion === "rests") {
								turnOnce();
							} else {
								setMotion(motion === "plays" ? "paused" : "plays");
							}
						}}
					/>
				</div>
			)}
		</div>
	);
};
