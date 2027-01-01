import { useHotkeys } from "@tanstack/react-hotkeys";
import {
	type CSSProperties,
	useCallback,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from "react";

import { atHour } from "#/doc/gradients/gradientDay";
import type { TGradient } from "#/doc/gradients/gradientSchema";
import { writes } from "#/doc/gradients/gradientWords";
import { notify, notifyUnreadableLink } from "#/editor/asking/toasts";
import { hotkeyWhen, onSlider, unlessTyping } from "#/editor/asking/typing";
import { kindOf, type TGradientTool, withoutBend } from "#/editor/gradients/bends";
import { keptToDay } from "#/editor/gradients/daylight";
import { gradientBrought, seenThrough } from "#/editor/gradients/gradientBrought";
import {
	changedBetweenGradients,
	gradientPage,
	isOnlyMotion,
	keepGradient,
	openingGradient,
} from "#/editor/gradients/gradientInHand";
import { gradientFromLink, gradientToLink } from "#/editor/gradients/gradientLink";
import { tintOf } from "#/editor/gradients/gradientTint";
import { holdingOf, removalOf } from "#/editor/gradients/holding";
import { inPlaceOf } from "#/editor/gradients/loop";
import { READY_GRADIENTS, readyIn } from "#/editor/gradients/readyGradients";
import { readyInHash } from "#/editor/gradients/readyLoops";
import { FIRST_CLOTH } from "#/editor/gradients/ribbons";
import { saveGradient } from "#/editor/gradients/savedGradients";
import { sizeOfWindow } from "#/editor/gradients/windowSize";
import { singleKeysWork } from "#/editor/keeping/preferences";
import { arrivedAt, startHistory } from "#/editor/patterns/pictureHistory";
import { forgetHash } from "#/lib/forgetHash";
import type { TLiveGradient } from "#/render/gradients/liveGradient";

import { AboutDialog } from "../dialogs/AboutDialog";
import { PageButton, Toaster, TooltipProvider, useDialogInFront } from "../kit";
import { useHistoryOf } from "../patterns/usePictureHistory";
import { atRest } from "../shell/atRest";
import { MessageInPlace } from "../shell/ScreenMessage";
import { useMediaQuery } from "../shell/useMediaQuery";
import { useUndoKeys } from "../shell/useUndoKeys";

import { ColorRail } from "./ColorRail";
import { CANNOT_DRAW } from "./cannotDraw";
import { GradientBar } from "./GradientBar";
import { GradientTop } from "./GradientTop";
import { RoamScreen } from "./roam/RoamScreen";
import { useRoam } from "./roam/useRoam";
import type { TGradientShelf } from "./shelves/shelves";
import { SoundBar, SoundInFull } from "./song/SoundBar";
import { useSound } from "./song/useSound";
import { FullScreenBar } from "./stage/FullScreenBar";
import { GradientStage } from "./stage/GradientStage";
import { LoopStrip } from "./stage/LoopStrip";
import { RibbonBar } from "./stage/RibbonBar";
import { ToolBar } from "./stage/ToolBar";
import { useFullScreen } from "./stage/useFullScreen";
import type { IPictureBox } from "./stage/useHands";
import { VariationsView } from "./stage/VariationsView";
import { useHour } from "./useGradientNow";
import { usePastedColors } from "./usePastedColors";
import { usePictureDrop } from "./usePictureDrop";
import { useRoomSize } from "./useRoomSize";
import { useShapesAhead } from "./useShapesAhead";

import styles from "./GradientPage.module.css";

/** How long a gradient rests before it's written down, in ms. */
const KEEP_AFTER = 400;

/** The room left round one that isn't the window's shape, in px. */
const ROUND_PICTURE = 28;
const ROUND_PICTURE_NARROW = 14;

/** How far one may be from the window's shape and still fill it. */
const NEARLY = 0.015;

const boxIn = ({ width, height }: TGradient, room: { width: number; height: number }) => {
	const shape = width / height;

	if (Math.abs(shape / (room.width / room.height) - 1) < NEARLY) {
		return { left: 0, top: 0, width: room.width, height: room.height };
	}

	const round = room.width < 540 ? ROUND_PICTURE_NARROW : ROUND_PICTURE;
	const [across, down] = [room.width - round * 2, room.height - round * 2];
	const wide = Math.max(Math.min(across, down * shape), 40);

	return {
		left: Math.round((room.width - wide) / 2),
		top: Math.round((room.height - wide / shape) / 2),
		width: Math.round(wide),
		height: Math.round(wide / shape),
	} satisfies IPictureBox;
};

const openingIn = (room: { width: number; height: number }) => {
	const size = sizeOfWindow(room.width, room.height);
	const ready = readyInHash(window.location.hash);
	const { inHand, isUnreadable } = openingGradient(ready ? "" : window.location.hash);
	const first = readyIn(ready ?? READY_GRADIENTS[0], size);
	const { pattern } = gradientBrought;

	if (pattern) {
		const gradient = seenThrough(inHand?.history.picture ?? first, pattern);
		const history = inHand ? arrivedAt(inHand.history, gradient) : startHistory(gradient);

		return { history, linked: null, isUnreadable, room };
	}

	if (inHand && ready) {
		return { history: arrivedAt(inHand.history, first), linked: null, isUnreadable, room };
	}

	return { ...(inHand ?? { history: startHistory(first), linked: null }), isUnreadable, room };
};

/** One gradient to pull into shape, and all there is to change on it. */
export const GradientPage = () => {
	const main = useRef<HTMLDivElement>(null);
	const [opening, setOpening] = useState<ReturnType<typeof openingIn> | null>(null);
	// How large the room is isn't known before it's there, and a first gradient takes its shape.
	useLayoutEffect(() => {
		const { clientWidth, clientHeight } = main.current ?? { clientWidth: 1600, clientHeight: 1000 };
		setOpening((now) => now ?? openingIn({ width: clientWidth || 1, height: clientHeight || 1 }));
	}, []);

	return opening ? (
		<GradientInHand opening={opening} />
	) : (
		<div className={styles.page}>
			<div className={styles.top} />

			<div ref={main} className={styles.main} />

			<div className={styles.foot} />
		</div>
	);
};

const GradientInHand = ({ opening }: { opening: ReturnType<typeof openingIn> }) => {
	const {
		now,
		picture,
		setPicture: put,
		undoneTo,
		redoneTo,
		undo,
		redo,
		past,
		future,
		goOnFrom,
	} = useHistoryOf(opening.history, changedBetweenGradients, gradientPage);
	const hour = useHour(picture.followsDay);
	const gradient = atHour(picture, hour);
	const setPicture = (next: TGradient) => put(keptToDay(gradient, next));
	const [linked, setLinked] = useState(opening.linked);
	const isAlone = gradient.others.length === 0;
	const canPlace = gradient.shape === "mesh";
	const [toolPicked, setTool] = useState<TGradientTool>("pull");
	const tool = toolPicked === "place" && !canPlace ? "pull" : toolPicked;
	const [reaches, setReaches] = useState({
		pull: 0.7,
		stir: 0.34,
		comb: 0.3,
		drop: 0.24,
		draw: 0.17,
		place: 0.6,
	});
	const reachKey = tool === "place" || tool === "draw" ? tool : kindOf(tool);
	const [cloth, setCloth] = useState(FIRST_CLOTH);
	const [pickedNow, setPicked] = useState<string | null>(null);
	// What was picked may be gone since, by an undo.
	const holding = holdingOf(tool);
	const { bends } = holding.inHand(gradient);
	const picked = bends.some(({ id }) => id === pickedNow) ? pickedNow : null;
	const cleared = tool === "draw" ? "ribbons" : "bends";
	const [lamp, setLamp] = useState<string | null>(null);
	const [isPlaying, setIsPlaying] = useState(false);
	const roam = useRoam();
	const sound = useSound(isPlaying, setIsPlaying, roam);
	const { room: listened, song } = sound;
	const [shelf, setShelf] = useState<TGradientShelf | null>(null);
	const [showsVariations, setShowsVariations] = useState(false);
	const [isAboutOpen, setIsAboutOpen] = useState(false);
	const [isRefused, setIsRefused] = useState(false);
	const [hasPulled, setHasPulled] = useState(gradient.bends.length > 0);
	/** Whether one that was placed has been picked again, which someone who did once knows how to. */
	const [hasPicked, setHasPicked] = useState(false);
	const live = useRef<TLiveGradient | null>(null);
	const main = useRef<HTMLElement>(null);
	const stage = useRef<HTMLDivElement>(null);
	const room = useRoomSize(main, opening.room);
	const windowSize = sizeOfWindow(room.width, room.height);
	const isTouch = useMediaQuery("(hover: none)");
	const { isFull, isAwake, enter, leave } = useFullScreen();
	const ownSize = { width: gradient.width, height: gradient.height };
	const timeNow = useCallback(() => live.current?.seenNow().time, []);
	const { isRoaming } = roam;
	const startRoaming = () => {
		// It goes on listening to the room, but not to one that was paused.
		if (listened.state === "paused") {
			listened.leave();
		}

		// One by itself goes on from where it is on its way round.
		roam.start({ gradient, swayed: isAlone ? live.current?.seenNow().time : 0 });
		setIsPlaying(false);
	};

	const pick = (id: string | null) => {
		setPicked(id);
		setHasPulled((has) => has || id !== null);
		setHasPicked((has) => has || bends.some((bend) => bend.id === id));
	};
	const hintNow = () => {
		if (picked === null && bends.length > 0 && !hasPicked && tool !== "drop" && tool !== "move") {
			return isTouch ? "Tap one to change it" : "Click one to change it";
		}

		if (hasPulled || tool !== "pull") {
			return null;
		}

		return isTouch ? "Drag to stretch, two fingers to turn" : "Drag to stretch";
	};
	const hint = hintNow();

	const change = (next: TGradient) => {
		// It would be changed out of sight, while the loop is at another.
		if (!isAlone && !isOnlyMotion(gradient, next)) {
			setIsPlaying(false);
		}

		setPicture(next);
	};

	// One that fills the window goes on filling it as that changes, which is no step to undo.
	const filled = useRef(windowSize);
	useEffect(() => {
		// In full screen it keeps the size it goes back to.
		if (isFull || isRoaming) {
			return;
		}

		const { current: before } = filled;
		filled.current = windowSize;

		if (before.width === windowSize.width && before.height === windowSize.height) {
			return;
		}

		const refilled = (one: TGradient) =>
			one.width === before.width && one.height === before.height ? { ...one, ...windowSize } : one;
		goOnFrom({
			...now,
			past: now.past.map(refilled),
			picture: refilled(gradient),
			future: now.future.map(refilled),
		});
	}, [windowSize.width, windowSize.height, isFull, isRoaming]);

	useLayoutEffect(() => {
		forgetHash();
		gradientBrought.pattern = null;
	}, []);
	useEffect(() => {
		gradientPage.linked = linked;
		const keep = () =>
			keepGradient({ history: { past, picture: gradient, future, step: null }, linked });
		const drop = atRest(keep, KEEP_AFTER);
		// Leaving before then keeps it too.
		window.addEventListener("pagehide", keep);

		return () => {
			drop();
			window.removeEventListener("pagehide", keep);
		};
	}, [past, gradient, future, linked]);
	// Not before what shows it is there to hear.
	const isUnreadable = useRef(opening.isUnreadable);
	useEffect(() => {
		if (isUnreadable.current) {
			isUnreadable.current = false;
			notifyUnreadableLink("gradient");
		}
	}, []);
	// A link pasted into the address bar of this page, which doesn't load it again.
	useEffect(() => {
		const arrive = () => {
			if (window.location.hash.length < 2) {
				return;
			}

			const ready = readyInHash(window.location.hash);
			const arrived = ready
				? readyIn(ready, filled.current)
				: gradientFromLink(window.location.hash);

			if (arrived) {
				setPicture(arrived);
				setLinked(ready ? null : arrived);
			} else {
				notifyUnreadableLink("gradient");
			}

			forgetHash();
		};
		window.addEventListener("hashchange", arrive);

		return () => window.removeEventListener("hashchange", arrive);
	}, []);

	const saveKey = () => {
		if (saveGradient(gradient)) {
			notify("Gradient saved", "It's under Saved, beside the examples.", "success");
		}
	};
	const hasDialog = useDialogInFront() !== null;
	useShapesAhead(gradient, !isPlaying && !isRefused && !hasDialog);
	useUndoKeys(undo, redo, !hasDialog);
	useHotkeys(
		[{ hotkey: "Mod+S", callback: saveKey, options: { meta: { name: "Save the gradient" } } }],
		{ enabled: !hasDialog },
	);
	const togglePlaying = () => setIsPlaying((plays) => !plays);
	const setSpeed = (speed: number) => change({ ...gradient, speed });
	const canPlay = !hasDialog && !showsVariations;
	useHotkeys([
		{
			hotkey: "Space",
			callback: togglePlaying,
			options: { enabled: canPlay, meta: { name: "Play or pause" } },
		},
	]);
	// A slider, a bend and a lamp keep the keyboard after they're dragged, and Space means the same there.
	const playKeys = [
		onSlider(togglePlaying),
		hotkeyWhen(
			(target) => target instanceof Element && target.matches("[data-bend], [data-placed]"),
			togglePlaying,
		),
	];
	useHotkeys(
		playKeys.map(({ callback, options }) => ({
			hotkey: "Space",
			callback,
			options: { ...options, enabled: canPlay },
		})),
		{ conflictBehavior: "allow" },
	);
	const [usesKeys] = useState(singleKeysWork);
	const screenKey = unlessTyping(isFull ? leave : enter);
	useHotkeys(
		[
			{
				hotkey: "F",
				...screenKey,
				options: { ...screenKey.options, enabled: usesKeys, meta: { name: "Full screen" } },
			},
			{
				hotkey: "Escape",
				callback: leave,
				options: { enabled: isFull, meta: { name: "Leave full screen" } },
			},
		],
		{ enabled: !hasDialog && !showsVariations, conflictBehavior: "allow" },
	);
	const { isDropping, dropHandlers } = usePictureDrop(gradient, setPicture, (file) => {
		void sound.takeSong(file);
	});
	usePastedColors(gradient, change, hasDialog || showsVariations);
	const isAsLinked =
		linked !== null && gradientToLink(atHour(linked, hour)) === gradientToLink(gradient);
	const tint = tintOf(gradient);
	const soundBar = { sound, gradient, isPlaying, onGoTo: () => live.current?.goTo(0) };

	return (
		<TooltipProvider>
			<div
				className={styles.page}
				style={tint as CSSProperties}
				data-shelf={(!isFull && shelf) || undefined}
				data-full={isFull ? (isAwake ? "awake" : "asleep") : undefined}
			>
				<div className={styles.top}>
					<GradientTop
						gradient={gradient}
						seenNow={() => live.current?.seenNow() ?? { time: 0, heard: null }}
						disabledReason={isRefused ? CANNOT_DRAW : undefined}
						song={song}
						past={past}
						steps={{ canUndo: !!undoneTo, canRedo: !!redoneTo, onUndo: undo, onRedo: redo }}
						back={linked && { isThere: isAsLinked, onBack: () => setPicture(linked) }}
						onAbout={() => setIsAboutOpen(true)}
					/>
				</div>

				<main
					ref={main}
					className={styles.main}
					data-dropping={isDropping || undefined}
					{...dropHandlers}
				>
					{isRefused ? (
						<MessageInPlace
							title={CANNOT_DRAW}
							actions={<PageButton to="/gradients">Look at the examples</PageButton>}
						>
							They're drawn by the graphics card, through WebGL 2, which is off or missing here.
							Turn on hardware acceleration, or try another browser.
						</MessageInPlace>
					) : showsVariations ? (
						<VariationsView
							gradient={gradient}
							onChange={setPicture}
							room={room}
							onClose={() => {
								setShowsVariations(false);
								// The button that had the keyboard goes along with the view.
								requestAnimationFrame(() =>
									stage.current?.querySelector<HTMLElement>("[role=application]")?.focus(),
								);
							}}
							hasShelf={shelf !== null}
						/>
					) : (
						<>
							<GradientStage
								// The whole screen is filled, whatever shape it has, and the gradient keeps its own.
								gradient={isFull ? { ...gradient, ...room } : gradient}
								onChange={(next) => setPicture(isFull ? { ...next, ...ownSize } : next)}
								hasMarks={!isFull}
								box={isFull ? { left: 0, top: 0, ...room } : boxIn(gradient, room)}
								room={stage}
								live={live}
								tool={tool}
								cloth={cloth}
								reach={reaches[reachKey]}
								onReach={(reach, kind) =>
									setReaches({ ...reaches, [reachKey === tool ? reachKey : kind]: reach })
								}
								picked={pickedNow}
								onPick={pick}
								lamp={lamp}
								onLamp={setLamp}
								showsLamps={shelf === "effects"}
								isPlaying={isPlaying}
								hear={sound.hear}
								// A hand is on one of them, so the loop can't go on to the next, nor a color sway from it.
								onHeld={() => (!isAlone || tool === "place") && setIsPlaying(false)}
								onRefused={() => setIsRefused(true)}
							/>

							{isFull ? (
								<>
									<FullScreenBar
										isAwake={isAwake}
										isPlaying={isPlaying}
										onPlay={togglePlaying}
										speed={isAlone ? gradient.speed : null}
										onSpeed={setSpeed}
										onLeave={leave}
									/>

									<SoundInFull isAwake={isAwake} {...soundBar} />
								</>
							) : (
								<>
									<div className={styles.loop} data-single={isAlone || undefined}>
										<LoopStrip
											gradient={gradient}
											onChange={change}
											onTurn={(picture) => {
												setIsPlaying(false);
												goOnFrom({ ...now, picture });
											}}
											onMotion={setPicture}
											isPlaying={isPlaying}
											timeNow={timeNow}
											onVary={() => {
												setIsPlaying(false);
												setShowsVariations(true);
											}}
										/>
									</div>

									<ToolBar
										tool={tool}
										onTool={(next) => {
											setTool(next);
											// What's written is there to be written over.
											const written = gradient.ribbons.filter(writes).at(-1);
											setPicked(next === "draw" && written ? written.id : null);
										}}
										canPlace={canPlace}
										removing={removalOf(tool, bends.length, picked !== null)}
										clearing={{
											label: `Remove all ${cleared}`,
											why: gradient[cleared].length === 0 ? `No ${cleared} yet` : undefined,
										}}
										onRemove={() => {
											const gone = picked ?? bends.at(-1)?.id;

											if (gone) {
												const without = withoutBend(holding.inHand(gradient), gone);
												setPicture(holding.put(gradient, without, cloth));
											}
										}}
										onClear={() => setPicture({ ...gradient, [cleared]: [] })}
										isPlaying={isPlaying}
										onPlay={togglePlaying}
										speed={isAlone ? gradient.speed : null}
										onSpeed={setSpeed}
										onFullScreen={enter}
										onRoam={startRoaming}
										onSong={(file) => void sound.takeSong(file)}
										isOpeningSong={song.isOpening}
										room={listened}
										over={
											<>
												{tool === "draw" && (
													<RibbonBar
														gradient={gradient}
														onChange={setPicture}
														picked={picked}
														onPick={setPicked}
														width={reaches.draw}
														onWidth={(draw) => setReaches({ ...reaches, draw })}
														cloth={cloth}
														onCloth={setCloth}
													/>
												)}

												<SoundBar {...soundBar} />
											</>
										}
										hint={hint}
									/>
								</>
							)}
						</>
					)}
				</main>

				<div className={styles.foot}>
					<ColorRail gradient={gradient} onChange={change} />

					<GradientBar
						gradient={gradient}
						onChange={(next) => {
							// Its colors are there to be put somewhere.
							if (shelf === "shape" && next.shape === "mesh" && next.spots.length === 0) {
								setTool("place");
							}

							change(next);
						}}
						lamp={lamp}
						onLamp={setLamp}
						shelf={isFull ? null : shelf}
						onShelf={setShelf}
						windowSize={windowSize}
					/>
				</div>
			</div>

			<RoamScreen
				roam={roam}
				room={listened}
				onOpen={(shown) => setPicture(inPlaceOf(gradient, shown))}
			/>

			<AboutDialog open={isAboutOpen} onOpenChange={setIsAboutOpen} />

			<Toaster />
		</TooltipProvider>
	);
};
