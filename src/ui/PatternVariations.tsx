import { useHotkeys } from "@tanstack/react-hotkeys";
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";

import { patternKindOf } from "#/doc/patterns";
import type { IPatternPicture } from "#/editor/patternLink";
import type { TPatternSettings } from "#/editor/patterns";
import { singleKeysWork } from "#/editor/persistence";
import type { INearStep } from "#/editor/pictureHistory";
import { unlessTyping } from "#/editor/typing";
import type { TMatrix } from "#/lib/math";
import { drawDisplayList } from "#/render/drawCanvas";
import { drawPlaying, isForCardAlone } from "#/render/gpu/drawPlaying";
import type { IPatternLoop } from "#/render/patternLoop";
import { usePatternList } from "#/render/usePatternList";
import { type IShownVariation, usePatternVariations } from "#/render/usePatternVariations";

import { BottomBar } from "./BottomBar";
import { Button, Icon, Tooltip, useDialogInFront } from "./kit";
import { useHeld } from "./PatternHolds";
import { useMediaQuery } from "./useMediaQuery";
import { type IPlaceOnStage, RUN_LABEL_HEIGHT, variationLayout } from "./variationLayout";

import styles from "./PatternVariations.module.css";

/** How long a variation takes to the middle, and a new one to appear. */
const FLIGHT_MS = 280;
const ARRIVAL_MS = 200;
/** A flight waits this long for the pattern to be drawn sharp under it, and no longer. */
const LONGEST_FLIGHT_MS = 1500;
/** Pointed at this long, one looks like being taken, and its own six are begun. */
const LIKELY_MS = 140;

const EASE_OUT = "cubic-bezier(0.2, 0.8, 0.2, 1)";

const boxStyle = ({ left, top, width, height }: IPlaceOnStage) => ({ left, top, width, height });

/** One of the six's picture, which appears softly each time there's a new one in its place. */
const SmallPicture = ({ image, isMoving }: { image: ImageBitmap; isMoving: boolean }) => {
	const canvas = useRef<HTMLCanvasElement>(null);
	useLayoutEffect(() => {
		const shown = canvas.current;
		if (!shown || image.width === 0) {
			return;
		}
		shown.width = image.width;
		shown.height = image.height;
		shown.getContext("2d")?.drawImage(image, 0, 0);
		if (isMoving) {
			shown.animate([{ opacity: 0, transform: "scale(0.96)" }, { opacity: 1 }], {
				duration: ARRIVAL_MS,
				easing: EASE_OUT,
			});
		}
	}, [image]);
	return <canvas ref={canvas} className={styles.canvas} />;
};

/** A variation on its way to the middle: its small picture, growing into the pattern in hand. */
interface IFlight {
	image: ImageBitmap;
	from: IPlaceOnStage;
	to: IPlaceOnStage;
}

const Flight = ({ flight, onLanded }: { flight: IFlight; onLanded: () => void }) => {
	const canvas = useRef<HTMLCanvasElement>(null);
	useLayoutEffect(() => {
		const shown = canvas.current;
		if (!shown) {
			return;
		}
		const { image, from, to } = flight;
		if (image.width > 0) {
			shown.width = image.width;
			shown.height = image.height;
			shown.getContext("2d")?.drawImage(image, 0, 0);
		}
		const moving = shown.animate(
			[
				{
					transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})`,
				},
				{ transform: "none" },
			],
			{ duration: FLIGHT_MS, easing: EASE_OUT },
		);
		moving.onfinish = onLanded;
		return () => moving.cancel();
	}, [flight]);
	return <canvas ref={canvas} className={styles.flight} style={boxStyle(flight.to)} />;
};

interface IRunProps {
	/** "Earlier" or "Later", over it. */
	name: string;
	steps: INearStep[];
	places: IPlaceOnStage[];
	images: (ImageBitmap | undefined)[];
	isMoving: boolean;
	onStep: (index: number) => void;
}

/** What was in hand before this one, or was gone back from, small, to go to by its picture. */
const Run = ({ name, steps, places, images, isMoving, onStep }: IRunProps) => {
	if (steps.length === 0 || places.length === 0) {
		return null;
	}
	const [{ left, top, width }] = places;
	return (
		<fieldset className={styles.together} aria-label={name}>
			<span
				className={styles.runName}
				style={{ left, top: top - RUN_LABEL_HEIGHT, width, height: RUN_LABEL_HEIGHT }}
			>
				{name}
			</span>

			{steps.slice(0, places.length).map(({ picture, by }, index) => {
				const does = by < 0 ? "Undo" : "Redo";
				const count = Math.abs(by);
				const { name: kindName } = patternKindOf(picture.settings.kind);
				const image = images[index];
				return (
					<Tooltip key={by} label={`${does} to here`}>
						<button
							type="button"
							className={styles.before}
							style={boxStyle(places[index])}
							aria-label={`${does} to ${kindName}, ${count} ${count === 1 ? "step" : "steps"}`}
							onClick={() => onStep(index)}
						>
							{image && <SmallPicture image={image} isMoving={isMoving} />}
						</button>
					</Tooltip>
				);
			})}
		</fieldset>
	);
};

interface IPatternVariationsProps {
	/** The pattern in hand as it's shown now (one that moves, at the playhead), and its loop. */
	picture: IPatternPicture;
	loop?: IPatternLoop;
	isPlaying: boolean;
	/** Its settings at rest, which the six are variations of. */
	settings: TPatternSettings;
	onTake: (settings: TPatternSettings) => void;
	/** What was in hand before this one and what was gone back from, and going to one of them. */
	earlier: INearStep[];
	later: INearStep[];
	onStep: (step: INearStep) => void;
	/** What's said and set about the picture, and its play bar, on the line under it. */
	controls: ReactNode;
	player?: ReactNode;
}

/**
 * Choosing instead of setting: the pattern in hand in the middle, the largest, with six variations
 * round it, three close to it and three further off. A click on one makes it the pattern in hand,
 * with six of its own; Six more throws six others for the same one.
 */
export const PatternVariations = ({
	picture,
	loop,
	isPlaying,
	settings,
	onTake,
	earlier,
	later,
	onStep,
	controls,
	player,
}: IPatternVariationsProps) => {
	const { width, height } = picture;
	const stage = useRef<HTMLDivElement>(null);
	const inHand = useRef<HTMLCanvasElement>(null);
	const held = useHeld();
	const isStill = useMediaQuery("(prefers-reduced-motion: reduce)");
	const [usesKeys] = useState(singleKeysWork);
	const hasKeys = useDialogInFront() === null && usesKeys;
	const [room, setRoom] = useState({ width: 0, height: 0 });
	const [said, setSaid] = useState("");
	useLayoutEffect(() => {
		const element = stage.current;
		if (!element) {
			return;
		}
		const measure = () => setRoom({ width: element.clientWidth, height: element.clientHeight });
		const observer = new ResizeObserver(measure);
		observer.observe(element);
		measure();
		return () => observer.disconnect();
	}, []);
	const layout = variationLayout(room, picture);
	const sharpness = typeof window === "undefined" ? 1 : window.devicePixelRatio;
	const hasRuns = layout.earlier.length > 0;
	const before = hasRuns ? [...earlier, ...later] : [];
	const { places, isSettled, drawnBefores, take, throwAgain, prepare } = usePatternVariations({
		settings,
		width,
		height,
		held,
		shownWidth: layout.six[0].width * sharpness,
		befores: before.map(({ picture: one }) => one),
	});

	// The one in hand is drawn from its shapes, sharp at any size, and follows a slider dragged.
	const list = usePatternList(picture, loop);
	useLayoutEffect(() => {
		const shown = inHand.current;
		const ctx = shown?.getContext("2d");
		if (!shown || !ctx || !list || room.width < 1) {
			return;
		}
		const width = Math.max(Math.round(layout.inHand.width * sharpness), 1);
		const height = Math.max(Math.round(layout.inHand.height * sharpness), 1);
		if (shown.width !== width || shown.height !== height) {
			shown.width = width;
			shown.height = height;
		}
		ctx.clearRect(0, 0, width, height);
		const view: TMatrix = [width / list.width, 0, 0, height / list.height, 0, 0];
		if (loop && (isPlaying || isForCardAlone(list))) {
			drawPlaying(ctx, list, view);
		} else {
			drawDisplayList(ctx, list, view, { clipsToArtboard: true });
		}
	}, [isPlaying, list, layout.inHand.width, layout.inHand.height, sharpness, room.width]);

	// What flies to the middle stays over the pattern in hand until that's drawn as what flew.
	const [flight, setFlight] = useState<IFlight | null>(null);
	const flown = useRef<{ list: typeof list; hasLanded: boolean }>({ list: null, hasLanded: false });
	const endFlight = () => {
		if (flown.current.hasLanded && flown.current.list !== list) {
			setFlight(null);
		}
	};
	useEffect(endFlight, [list]);
	useEffect(() => {
		if (!flight) {
			return;
		}
		const timer = setTimeout(() => setFlight(null), LONGEST_FLIGHT_MS);
		return () => clearTimeout(timer);
	}, [flight]);

	const flyFrom = (from: IPlaceOnStage, image: ImageBitmap | undefined) => {
		if (!isStill && image) {
			flown.current = { list, hasLanded: false };
			setFlight({ image, from, to: layout.inHand });
		}
	};
	const stepTo = (step: INearStep, from: IPlaceOnStage, image: ImageBitmap | undefined) => {
		flyFrom(from, image);
		setSaid(`${patternKindOf(step.picture.settings.kind).name} is in hand again`);
		onStep(step);
	};

	const kindName = patternKindOf(settings.kind).name;
	const takeFrom = (place: number) => {
		const { variation, isStale } = places[place];
		if (!variation || isStale) {
			return;
		}
		// A slider dragged last still has the keyboard: let go, so this is a step of its own to undo.
		if (document.activeElement instanceof HTMLInputElement) {
			document.activeElement.blur();
		}
		flyFrom(layout.six[place], variation.image);
		setSaid(`${nameOf(variation)} is in hand`);
		take(place, variation);
		onTake(variation.settings);
	};
	const throwSix = () => {
		throwAgain();
		setSaid(`Six more variations of ${kindName}`);
	};
	const nameOf = ({ change, settings: { kind } }: IShownVariation) => {
		const { name } = patternKindOf(kind);
		return change === name ? `${name}, another kind` : `${name}, ${change.toLowerCase()}`;
	};
	useHotkeys(
		[
			...places.map((_, place) => {
				const key = unlessTyping(() => takeFrom(place));
				return {
					hotkey: String(place + 1) as "1",
					...key,
					options: { ...key.options, meta: { name: `Take variation ${place + 1}` } },
				};
			}),
			(() => {
				const key = unlessTyping(throwSix);
				return {
					hotkey: "M" as const,
					...key,
					options: { ...key.options, meta: { name: "Six more" } },
				};
			})(),
		],
		{ enabled: hasKeys },
	);

	const likely = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
	const lookAtSoon = (variation: IShownVariation | null) => {
		clearTimeout(likely.current);
		if (variation) {
			likely.current = setTimeout(() => prepare(variation), LIKELY_MS);
		}
	};
	useEffect(() => () => clearTimeout(likely.current), []);

	const hasNothing = isSettled && places.every(({ variation }) => !variation);
	return (
		<div className={styles.variations}>
			<div ref={stage} className={styles.stage}>
				<figure className={styles.inHand} style={{ ...boxStyle(layout.inHand), height: undefined }}>
					<canvas
						ref={inHand}
						className={styles.canvas}
						style={{ height: layout.inHand.height }}
						aria-label={`The pattern in hand: ${kindName}`}
					/>

					<figcaption className={styles.caption}>
						<Icon name="check" size={12} />

						<span className={styles.words}>In hand</span>

						<span className={styles.kind}>{kindName}</span>
					</figcaption>
				</figure>

				<Run
					name="Earlier"
					steps={earlier}
					places={layout.earlier}
					images={drawnBefores}
					isMoving={!isStill}
					onStep={(index) => stepTo(earlier[index], layout.earlier[index], drawnBefores[index])}
				/>

				<fieldset className={styles.together} aria-label="Variations" aria-busy={!isSettled}>
					{places.map(({ variation, isStale }, place) => {
						const at = layout.six[place];
						return (
							<Tooltip
								// biome-ignore lint/suspicious/noArrayIndexKey: a place is what stays as its variation changes, and keeps the focus
								key={place}
								label="Make this the pattern in hand"
								shortcut={usesKeys ? String(place + 1) : undefined}
							>
								<button
									type="button"
									className={styles.place}
									style={{ ...boxStyle(at), height: undefined }}
									data-stale={isStale || undefined}
									data-empty={(!variation && !isStale) || undefined}
									aria-disabled={isStale || !variation || undefined}
									aria-label={
										variation && !isStale
											? nameOf(variation)
											: isStale
												? `Variation ${place + 1}, on its way`
												: "No variation here"
									}
									onClick={() => takeFrom(place)}
									onPointerEnter={({ pointerType }) =>
										lookAtSoon(pointerType === "mouse" && !isStale ? variation : null)
									}
									onPointerLeave={() => lookAtSoon(null)}
									onFocus={() => lookAtSoon(isStale ? null : variation)}
								>
									<span className={styles.picture} style={{ height: at.height }}>
										{variation && <SmallPicture image={variation.image} isMoving={!isStill} />}
									</span>

									<span className={styles.caption}>
										<span className={styles.change}>{variation?.change}</span>
									</span>
								</button>
							</Tooltip>
						);
					})}
				</fieldset>

				<Run
					name="Later"
					steps={later}
					places={layout.later}
					images={drawnBefores.slice(earlier.length)}
					isMoving={!isStill}
					onStep={(index) =>
						stepTo(later[index], layout.later[index], drawnBefores[earlier.length + index])
					}
				/>

				{flight && (
					<Flight
						flight={flight}
						onLanded={() => {
							flown.current.hasLanded = true;
							endFlight();
						}}
					/>
				)}

				{hasNothing && (
					<p className={styles.nothing}>
						Nothing else to show: what isn't held looks the same every time. Release something under
						the throws.
					</p>
				)}

				<p className={styles.said} role="status">
					{said}
				</p>
			</div>

			<BottomBar
				start={controls}
				middle={player}
				end={
					<Tooltip
						label="Six other variations of the pattern in hand"
						shortcut={usesKeys ? "M" : undefined}
					>
						<Button size="sm" icon="dice" onClick={throwSix}>
							<span className={styles.sixMore}>Six more</span>
						</Button>
					</Tooltip>
				}
			/>
		</div>
	);
};
