import { useHotkeys } from "@tanstack/react-hotkeys";
import { Link, useHydrated } from "@tanstack/react-router";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { STILL, settingsAt } from "#/doc/patternMotion";
import { colorSetPatch, type IColorSet, PATTERN_KINDS, patternKindOf } from "#/doc/patterns";
import { patternInHand } from "#/editor/patternInHand";
import { type IPatternPicture, wholeSizeOf } from "#/editor/patternLink";
import { homeColorSets, offeredPicture, randomized, withColorSet } from "#/editor/patternsHome";
import { pageHistory, startHistory } from "#/editor/pictureHistory";
import { unlessTyping } from "#/editor/typing";
import { useColorSetPictures } from "#/render/usePatternPieces";
import { useWholePicture } from "#/render/useWholePicture";

import { ColorSets } from "../ColorSets";
import { generatorLinkTo } from "../generatorLink";
import { ImageCanvas } from "../ImageCanvas";
import { Button, Icon, PageButton, Unseen } from "../kit";
import { UndoButtons } from "../UndoButtons";
import { usePatternKept } from "../usePatternKept";
import { usePictureHistory } from "../usePictureHistory";

import { OFFERED_FILES, offeredInColors } from "./pictures";

import styles from "./Hero.module.css";

/** How large a set's picture is drawn, in pixels: about twice what its chip shows it at. */
const CHIP = { width: 184, height: 108 };

/** The large picture is drawn no wider than this, and in steps, so a window made larger bit by bit doesn't draw it at each. */
const WIDEST_DRAWN = 2560;
const WIDTH_STEP = 320;

/** Pictures about as wide for their height as the box fill it; others are shown whole in it. */
const FILLS = { from: 1.4, to: 2.4 };

/** Colors to compare patterns without theirs by: any would do. */
const ANY_COLORS = { colors: ["#000000", "#ffffff"] };

/**
 * What tells one pattern from another, whatever their colors. One that says nothing of motion is as
 * still as one that says so, which the first set of colors pressed makes of it.
 */
const coloredAlike = ({ settings, motion = STILL, ...rest }: IPatternPicture) =>
	JSON.stringify([rest, motion, { ...settings, ...colorSetPatch(settings, ANY_COLORS) }]);

/** How wide to draw the picture for its box, which it fills or fits in, on this screen. */
const useDrawnWidth = (shape: number, isFilling: boolean) => {
	const box = useRef<HTMLAnchorElement>(null);
	const [size, setSize] = useState({ width: 0, height: 0 });
	useEffect(() => {
		if (!box.current) {
			return;
		}
		const observer = new ResizeObserver(([{ contentRect }]) =>
			setSize({ width: contentRect.width, height: contentRect.height }),
		);
		observer.observe(box.current);
		return () => observer.disconnect();
	}, []);
	const across = [size.width, size.height * shape];
	const wide = isFilling ? Math.max(...across) : Math.min(...across);
	const exact = wide * (typeof window === "undefined" ? 1 : window.devicePixelRatio);
	return { box, width: Math.min(Math.ceil(exact / WIDTH_STEP) * WIDTH_STEP, WIDEST_DRAWN) };
};

/** The sets of colors for the pattern in hand, its own first, whichever of them it's in now. */
const useHomeColorSets = (picture: IPatternPicture): IColorSet[] => {
	const { settings } = picture;
	const pattern = coloredAlike(picture);
	const [own, setOwn] = useState({ pattern, colors: settings.colors });
	if (own.pattern !== pattern) {
		setOwn({ pattern, colors: settings.colors });
	}
	return homeColorSets(settings, own.colors);
};

/**
 * The generator, already at work: a finished pattern to give other colors or throw anew right
 * there, and the way to every setting, which takes it along. It's the visitor's own where they have
 * one in hand, and otherwise one picked by eye, theirs from the first press. The server sends the
 * picked one; whether there's another is known in the browser, before anything is drawn
 * (`lib/patternArrival.ts`).
 */
export const Hero = () => {
	const isInBrowser = useHydrated();
	const offered = offeredPicture();
	const [inHand, setInHand] = useState(() => (isInBrowser ? patternInHand(offered) : null));
	const [isKnown, setKnown] = useState(isInBrowser);
	/** Whether what's shown is the visitor's to keep: theirs before, or since they pressed something. */
	const [isKept, setKept] = useState(inHand !== null);
	const { picture, setPicture, undoneTo, redoneTo, undo, redo, past, future, goOnFrom } =
		usePictureHistory(inHand?.history ?? startHistory(offered), isKept ? pageHistory : undefined);
	useLayoutEffect(() => {
		if (isKnown) {
			return;
		}
		const found = patternInHand(offered);
		if (found) {
			goOnFrom(found.history);
			setInHand(found);
			setKept(true);
		}
		setKnown(true);
	}, []);
	usePatternKept({ past, picture, future, linked: inHand?.linked ?? null, isKept });

	const { settings, grid, motion = STILL } = picture;
	const shownColors = settingsAt(settings, motion, 0).colors;
	const isOffered = coloredAlike(picture) === coloredAlike(offered);
	const isAsOffered = isOffered && shownColors.join() === offered.settings.colors.join();
	const whole = wholeSizeOf(picture);
	const shape = whole.width / whole.height;
	const isFilling = shape >= FILLS.from && shape <= FILLS.to;
	const { box, width } = useDrawnWidth(shape, isFilling);
	const drawn = useWholePicture(isAsOffered || !isKnown ? null : picture, width);

	const sets = useHomeColorSets(picture);
	const drawnSets = useColorSetPictures(
		settings,
		sets,
		picture,
		CHIP,
		isKnown && !isOffered && !grid.enabled,
	);
	const change = (next: IPatternPicture) => {
		setKept(true);
		setPicture(next);
	};
	const undoKey = unlessTyping(undo);
	const redoKey = unlessTyping(redo);
	useHotkeys([
		{ hotkey: "Mod+Z", ...undoKey, options: { ...undoKey.options, meta: { name: "Undo" } } },
		{ hotkey: "Mod+Shift+Z", ...redoKey, options: { ...redoKey.options, meta: { name: "Redo" } } },
		{ hotkey: "Mod+Y", ...redoKey, options: { ...redoKey.options, meta: { name: "Redo" } } },
	]);
	// What's in hand is there when the generator opens; the picked one goes along in the address.
	const link = isKept
		? { to: "/patterns/edit" as const, activeOptions: { exact: true } }
		: generatorLinkTo(offered);
	const name = grid.enabled ? "Grid" : patternKindOf(settings.kind).name;
	return (
		<section
			className={styles.hero}
			aria-label="Pattern generator"
			data-unknown={!isKnown || undefined}
		>
			<div className={styles.panel}>
				<h1 className={styles.title}>Pattern generator</h1>

				<p className={styles.line}>
					{`An infinite art machine. Generate vector art from ${PATTERN_KINDS.length} kinds of pattern, each yours to change and set in motion. Free, in your browser. Save as PNG, SVG, GIF or video.`}
				</p>

				<div className={styles.work}>
					<div className={styles.row}>
						{!grid.enabled && <span className={styles.label}>Colors</span>}

						{(undoneTo || redoneTo) && (
							<span className={styles.undo}>
								<UndoButtons
									size="sm"
									canUndo={!!undoneTo}
									canRedo={!!redoneTo}
									onUndo={undo}
									onRedo={redo}
								/>
							</span>
						)}
					</div>

					{!grid.enabled && (
						<div className={styles.sets}>
							<ColorSets
								label="Colors"
								sets={sets}
								colors={shownColors}
								pictures={isOffered ? offeredInColors() : drawnSets}
								onPick={(_, set) => set && change(withColorSet(picture, set))}
							/>
						</div>
					)}

					<div className={styles.acts}>
						<PageButton {...link} variant="primary" size="lg">
							{inHand ? "Continue" : "Open pattern generator"}
						</PageButton>

						<Button size="lg" icon="dice" onClick={() => change(randomized(picture))}>
							Randomize
						</Button>
					</div>
				</div>
			</div>

			<Link
				{...link}
				ref={box}
				className={styles.picture}
				style={{ background: isFilling ? shownColors[0] : undefined }}
				aria-label={`Open this pattern: ${name}`}
				draggable={false}
				data-fills={isFilling || undefined}
			>
				{/* Under what's drawn, so it's there until the first press has its picture. */}
				{(isAsOffered || !inHand) && (
					<img
						src={OFFERED_FILES[1].src}
						srcSet={OFFERED_FILES.map((file) => `${file.src} ${file.width}w`).join(", ")}
						sizes="(max-width: 760px) 100vw, calc(100vw - 440px)"
						width={1920}
						height={1080}
						alt=""
						fetchPriority="high"
						draggable={false}
					/>
				)}

				{drawn.image && <ImageCanvas image={drawn.image} className={styles.drawn} />}

				{drawn.isWaiting && (
					<span className={styles.busy}>
						<Icon name="loader" size={16} />
					</span>
				)}
			</Link>

			<span role="status">
				<Unseen>{isKept && !drawn.isWaiting ? `${name}, ready` : ""}</Unseen>
			</span>
		</section>
	);
};
