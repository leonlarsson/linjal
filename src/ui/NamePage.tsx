import { useHotkeys } from "@tanstack/react-hotkeys";
import { useNavigate } from "@tanstack/react-router";
import {
	type CSSProperties,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
	useSyncExternalStore,
} from "react";

import { docOfPlan, patternOfPlan } from "#/editor/names/doc";
import { FIRST_WORDS } from "#/editor/names/firstWords";
import { nameFromLink, nameToLink, type TNameLink } from "#/editor/names/link";
import { type INamePicture, pictureOf } from "#/editor/names/make";
import { type INameAsked, lookOf, type TNameLook } from "#/editor/names/plan";
import { clearestNear, nameShapeOf, shapeForWindow, type TNameShapeId } from "#/editor/names/view";
import { wordOf } from "#/editor/names/word";
import { patternToLink } from "#/editor/patternLink";
import { openOnArrival, readKeptSoon } from "#/editor/persistence";
import { notify } from "#/editor/toasts";

import { BottomBar } from "./BottomBar";
import {
	Button,
	IconButton,
	MenuItem,
	Segmented,
	SplitButton,
	type TIconName,
	Toaster,
	Tooltip,
	TooltipProvider,
	useDialogInFront,
	useDone,
} from "./kit";
import { NameField } from "./NameField";
import { NamePicture } from "./NamePicture";
import { NameSaveMenu } from "./NameSaveMenu";
import { createNameClock, type TNameClock } from "./nameClock";
import { PageSwitch } from "./PageSwitch";
import { PlayBar } from "./PlayBar";
import { SupportLink } from "./SupportLink";
import { TopBar } from "./TopBar";
import { useMediaQuery, useNarrowLayout } from "./useMediaQuery";
import { useNamePicture } from "./useNamePicture";
import { useVisibleArea } from "./useVisibleArea";

import styles from "./NamePage.module.css";

/** How long the address waits after a change, so typing doesn't write it at every letter. */
const ADDRESS_MS = 400;

const LOOKS: { value: TNameLook; label: string; about: string }[] = [
	{ value: "filled", label: "Filled", about: "The pattern fills the letters." },
	{ value: "clear", label: "Clear", about: "The pattern lies round letters left clear of it." },
	{ value: "repeated", label: "Repeated", about: "The word, set small, makes the pattern." },
];

const SHAPES = [
	{ value: "phone", label: "Phone", icon: "phone" },
	{ value: "desktop", label: "Desktop", icon: "desktop" },
	{ value: "square", label: "Square", icon: "rect" },
] satisfies { value: TNameShapeId; label: string; icon: TIconName }[];

/** A list as it's said: "a", "a and b", "a, b and c". */
const listed = (items: string[]) =>
	items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;

/** What the page says about letters it can't draw, or null when it draws them all. */
const missingWords = ({ missing, isPatternAlone }: INamePicture) =>
	isPatternAlone
		? "There are no letters for this here yet, so this is its pattern alone."
		: missing.length > 0
			? `${listed(missing)} can't be drawn here, so the picture goes without.`
			: null;

/** The picture's play bar, which alone follows the clock. */
const NamePlayBar = ({
	clock,
	duration,
	isPlaying,
	onPlayingChange,
}: {
	clock: TNameClock;
	duration: number;
	isPlaying: boolean;
	onPlayingChange: (isPlaying: boolean) => void;
}) => {
	// Playing, it doesn't need every frame. Stopped, it has the time exactly: an arrow key moves it
	// on from there by less than that.
	const time = useSyncExternalStore(clock.onChange, () =>
		isPlaying ? Math.floor(clock.time() * 20) / 20 : clock.time(),
	);
	return (
		<PlayBar
			isPlaying={isPlaying}
			onPlayingChange={onPlayingChange}
			time={Math.min(time, duration)}
			duration={duration}
			onScrub={(time) => clock.set(Math.min(time, duration - 0.001))}
		/>
	);
};

/** Whether what has the keyboard goes from one of its parts to the next with the arrow keys itself. */
const takesArrows = () =>
	!!document.activeElement?.closest('[role="group"], [role="radiogroup"], [role="toolbar"]');

/** What the page opens on: the word its address names, or one of its own. */
const openingOf = (): TNameLink & { isLinked: boolean } => {
	const linked = nameFromLink(window.location.hash);
	return linked
		? { ...linked, isLinked: true }
		: {
				word: FIRST_WORDS[Math.floor(Math.random() * FIRST_WORDS.length)],
				turn: 0,
				look: null,
				isLinked: false,
			};
};

const windowSize = () => ({ width: window.innerWidth, height: window.innerHeight });

/**
 * A word made into a picture: a name typed in one large box, and a picture of it that's always
 * that word's own. The word goes nowhere but into the address, after the `#`, which a browser
 * sends to nobody.
 */
export const NamePage = () => {
	const navigate = useNavigate();
	const [opening] = useState(openingOf);
	const [asking, setAsking] = useState<TNameLink>(opening);
	const [typed, setTyped] = useState(opening.word);
	const [hasTyped, setHasTyped] = useState(false);
	const { word, turn, look: pickedLook } = asking;
	const look = pickedLook ?? lookOf(word, turn);
	const input = useRef<HTMLInputElement>(null);
	const [clock] = useState(createNameClock);
	const isNarrow = useNarrowLayout();
	const isSmall = useMediaQuery("(max-width: 600px)");
	const isTiny = useMediaQuery("(max-width: 340px)");
	const area = useVisibleArea();

	// The shape the window shows it in by itself, unless another is picked to look at.
	const [windowShape, setWindowShape] = useState(() => shapeForWindow(windowSize()));
	const [pickedShape, setPickedShape] = useState<TNameShapeId | null>(null);
	const [isAlone, setIsAlone] = useState(false);
	const shape = isAlone ? windowShape : (pickedShape ?? windowShape);
	useEffect(() => {
		const follow = () => setWindowShape(shapeForWindow(windowSize()));
		window.addEventListener("resize", follow);
		return () => window.removeEventListener("resize", follow);
	}, []);

	const askedFor = useCallback(
		(of: TNameShapeId): INameAsked => {
			const { width, height } = nameShapeOf(of);
			return { word, turn, look, width, height };
		},
		[word, turn, look],
	);
	const asked = useMemo(() => askedFor(shape), [askedFor, shape]);
	const picture = useNamePicture(asked);
	const docFor = useCallback(
		async (of: TNameShapeId) => docOfPlan((await pictureOf(askedFor(of))).plan),
		[askedFor],
	);

	const isStill = useMediaQuery("(prefers-reduced-motion: reduce)");
	const [wantsPlaying, setWantsPlaying] = useState<boolean | null>(null);
	const [isHeld, setHeld] = useState(false);
	const isPlaying = wantsPlaying ?? !isStill;
	/** The moment a still is of: where it was stopped, or while it plays the clearest one near by. */
	const stillTime = () =>
		isPlaying && picture ? clearestNear(picture.plan, clock.time()) : clock.time();
	const latestStillTime = useRef(stillTime);
	latestStillTime.current = stillTime;
	// Held while someone picks what to save, it shows the moment they'd get.
	useEffect(() => {
		if (isHeld) {
			clock.set(latestStillTime.current());
		}
	}, [isHeld, clock]);

	const type = (text: string) => {
		setTyped(text);
		setHasTyped(true);
		const next = wordOf(text);
		// An emptied box keeps the picture it had until there's another word.
		if (next && next !== word) {
			setAsking({ word: next, turn: 0, look: pickedLook });
		}
	};
	const goTo = (nextTurn: number) => setAsking({ ...asking, turn: Math.max(nextTurn, 0) });
	const isItsOwn = turn === 0 && (pickedLook === null || pickedLook === lookOf(word, 0));

	const link = nameToLink(asking);
	const latestLink = useRef(link);
	latestLink.current = link;
	// The address is always the picture that's up: copied or loaded again, it's that one.
	useEffect(() => {
		const timer = window.setTimeout(() => {
			window.history.replaceState(
				window.history.state,
				"",
				`${window.location.pathname}#${latestLink.current}`,
			);
		}, ADDRESS_MS);
		return () => window.clearTimeout(timer);
	}, [link]);
	// Another link put in the address bar of this page, which doesn't load it again.
	useEffect(() => {
		const arrive = () => {
			const linked = nameFromLink(window.location.hash);
			if (linked && nameToLink(linked) !== latestLink.current) {
				setAsking(linked);
				setTyped(linked.word);
			}
		};
		window.addEventListener("hashchange", arrive);
		return () => window.removeEventListener("hashchange", arrive);
	}, []);

	// Ready to type in, where that doesn't bring up a keyboard over the picture.
	useEffect(() => {
		if (!opening.isLinked && window.matchMedia("(pointer: fine)").matches) {
			input.current?.focus();
		}
		readKeptSoon();
	}, [opening]);

	const { isDone, markDone } = useDone();
	const copyLink = async () => {
		try {
			await navigator.clipboard.writeText(`${window.location.origin}/name#${link}`);
			markDone("link");
			notify("Link copied", "Anyone who opens it sees this picture.");
		} catch {
			notify("Couldn't copy the link", "This browser didn't allow it.", "error");
		}
	};
	const openInEditor = async () => {
		openOnArrival(await docFor(shape));
		void navigate({ to: "/" });
	};
	const pattern = picture && patternOfPlan(picture.plan);
	const openPattern = () => {
		if (pattern) {
			void navigate({ to: "/patterns", hash: patternToLink(pattern) });
		}
	};

	// The picture alone, over the whole screen where the browser can.
	const setAlone = (next: boolean) => {
		setIsAlone(next);
		if (next) {
			input.current?.blur();
			document.documentElement.requestFullscreen?.().catch(() => {});
		} else if (document.fullscreenElement) {
			void document.exitFullscreen();
		}
	};
	useEffect(() => {
		const follow = () => {
			if (!document.fullscreenElement) {
				setIsAlone(false);
			}
		};
		document.addEventListener("fullscreenchange", follow);
		return () => document.removeEventListener("fullscreenchange", follow);
	}, []);
	useHotkeys(
		[
			{
				hotkey: "ArrowRight",
				callback: () => !takesArrows() && goTo(turn + 1),
				options: { meta: { name: "Another look" } },
			},
			{
				hotkey: "ArrowLeft",
				callback: () => !takesArrows() && goTo(turn - 1),
				options: { meta: { name: "The look before" } },
			},
			{
				hotkey: "Escape",
				callback: () => setAlone(false),
				options: { enabled: isAlone, meta: { name: "Exit full screen" } },
			},
		],
		{ enabled: useDialogInFront() === null },
	);

	const missing = picture && missingWords(picture);
	const hasKeyboard = area !== null;
	return (
		<TooltipProvider>
			<div
				className={styles.page}
				data-alone={isAlone || undefined}
				data-typing={hasKeyboard || undefined}
				style={
					area
						? ({ height: area.height, transform: `translateY(${area.top}px)` } as CSSProperties)
						: undefined
				}
			>
				{!isAlone && (
					<>
						<TopBar
							keepsName
							linksToEditor
							narrow="stacked"
							lead={
								<>
									<h1 className={styles.title}>Turn your name into art</h1>

									<PageSwitch current="names" />

									{isNarrow && (
										<span className={styles.cup}>
											<SupportLink isCompact={isSmall} />
										</span>
									)}
								</>
							}
							trail={
								!hasKeyboard && (
									<div className={styles.actions}>
										{isTiny ? (
											<IconButton
												icon="link"
												label="Copy link"
												isDone={isDone("link")}
												onClick={() => void copyLink()}
											/>
										) : (
											<Button icon="link" isDone={isDone("link")} onClick={() => void copyLink()}>
												Copy link
											</Button>
										)}

										{!isNarrow && <SupportLink />}

										<SplitButton
											icon="edit"
											onClick={() => void openInEditor()}
											moreLabel="More ways to open it"
											menu={
												<MenuItem
													label="Open pattern in Patterns"
													description="The pattern without the word, with all its settings"
													disabled={!pattern}
													onClick={openPattern}
												/>
											}
										>
											Open in editor
										</SplitButton>

										<NameSaveMenu
											docFor={docFor}
											shape={shape}
											timeNow={stillTime}
											onHold={setHeld}
										/>
									</div>
								)
							}
						/>

						<div className={styles.ask}>
							<NameField
								ref={input}
								value={typed}
								onChange={type}
								onLeave={() => !wordOf(typed) && setTyped(word)}
								invites={!hasTyped}
							/>

							{!hasKeyboard && (
								<div className={styles.looks}>
									<Segmented
										label="How the word is in its picture"
										value={look}
										keepsLabelsWhole
										disabled={picture?.isPatternAlone}
										options={LOOKS}
										onChange={(next) => setAsking({ ...asking, look: next })}
									/>

									<Button icon="dice" onClick={() => goTo(turn + 1)}>
										Another look
									</Button>

									<IconButton
										icon="undo"
										label="Back to its own look"
										about="The picture this word has by itself."
										disabled={isItsOwn}
										onClick={() => setAsking({ word, turn: 0, look: null })}
									/>
								</div>
							)}
						</div>

						{missing && (
							<p className={styles.missing} role="status">
								{missing}
							</p>
						)}
					</>
				)}

				<main className={styles.main}>
					<NamePicture
						plan={picture?.plan ?? null}
						clock={clock}
						isPlaying={isPlaying && !isHeld}
						isWhole={!isAlone && pickedShape !== null && pickedShape !== windowShape}
						label={`A picture made from ${word}`}
						onSwipe={(by) => goTo(turn + by)}
						onPress={() => (isAlone ? setAlone(false) : input.current?.blur())}
					/>
				</main>

				{!isAlone && !hasKeyboard && (
					<BottomBar
						start={
							picture && (
								<NamePlayBar
									clock={clock}
									duration={picture.plan.duration}
									isPlaying={isPlaying}
									onPlayingChange={setWantsPlaying}
								/>
							)
						}
						end={
							<>
								<Tooltip label="The shape the picture is shown, copied and opened in">
									<span className={styles.shapes}>
										<Segmented
											size="sm"
											label="Shape"
											value={shape}
											options={
												isSmall ? SHAPES : SHAPES.map(({ value, label }) => ({ value, label }))
											}
											onChange={setPickedShape}
										/>
									</span>
								</Tooltip>

								<IconButton
									icon="fit"
									label="Full screen"
									about="The picture alone. A click or Escape brings the page back."
									tooltipSide="top"
									onClick={() => setAlone(true)}
								/>
							</>
						}
					/>
				)}
			</div>

			<Toaster />
		</TooltipProvider>
	);
};
