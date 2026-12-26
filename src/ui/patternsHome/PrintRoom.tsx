import { formatForDisplay } from "@tanstack/react-hotkeys";
import { Link } from "@tanstack/react-router";
import {
	type MouseEvent,
	type PointerEvent,
	type ReactNode,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import { flushSync } from "react-dom";

import { PATTERN_KINDS } from "#/doc/patterns";
import { nextPrint } from "#/editor/handpicked";
import type { IPatternPicture } from "#/editor/patternLink";
import { makingAddress } from "#/editor/patternsPlace";
import { shapeOfSheet, type TSheet } from "#/editor/prints";
import type { IKeptLook, IKeptSets, IPrintFiles } from "#/lib/keptLook";

import { Icon, Tooltip, Unseen } from "../kit";

import { ColorStrip } from "./ColorStrip";
import { PlayedSliders } from "./PlayedSliders";
import { PrintSides } from "./PrintSides";
import { PRINT_SIZES, WIDE_SHEET } from "./pictures";
import { stretchOf } from "./stretched";
import type { TInHand } from "./useInHand";
import { usePlayed } from "./usePlayed";
import { fetchPrint, hang, type IHung } from "./usePrint";
import { useStretch } from "./useStretch";

import styles from "./PrintRoom.module.css";

/** How long after a print is there the next one is fetched, in ms: once the page has settled. */
const NEXT_AFTER = 100;

/** The print the next press gives is fetched before it, once the one on show is there. */
const useNextFetched = ({ picture }: TInHand, sheet: TSheet, isWanted: boolean) => {
	useEffect(() => {
		const next = isWanted ? nextPrint(picture, sheet) : null;
		if (!next) {
			return;
		}
		let wait = 0;
		const begin = () => {
			wait = window.setTimeout(() => fetchPrint(hang(next), sheet), NEXT_AFTER);
		};
		// While the page itself is loading, what's on it comes first.
		if (document.readyState === "complete") {
			begin();
		} else {
			window.addEventListener("load", begin, { once: true });
		}
		return () => {
			window.clearTimeout(wait);
			window.removeEventListener("load", begin);
		};
	}, [picture, sheet, isWanted]);
};

interface IWallPictureProps {
	sheets: IPrintFiles | null;
	copy?: string;
	className?: string;
	onGone?: () => void;
}

/** A ready-made picture, on the sheet the window has room for, or a small copy of one drawn here. */
const WallPicture = ({ sheets, copy, className, onGone }: IWallPictureProps) => (
	<picture>
		<source
			media={WIDE_SHEET}
			srcSet={sheets?.wide}
			sizes={PRINT_SIZES.wide}
			suppressHydrationWarning
		/>

		<img
			className={className}
			src={copy || undefined}
			srcSet={sheets?.upright}
			sizes={PRINT_SIZES.upright}
			alt=""
			draggable={false}
			decoding={onGone ? undefined : "sync"}
			fetchPriority={onGone ? undefined : "high"}
			hidden={!sheets && !copy}
			suppressHydrationWarning
			onAnimationEnd={onGone}
		/>
	</picture>
);

interface IShown {
	sheets: IPrintFiles | null;
	copy: string;
}

const NOTHING: IShown = { sheets: null, copy: "" };

/**
 * The ready-made picture on the wall, which stays under what's drawn in its place, and the one
 * before it until that has faded away.
 */
const useHungPictures = (
	hung: IHung | null,
	before: IKeptLook | null,
	{ isKnown, picture }: TInHand,
	isCovered: boolean,
) => {
	const last = useRef(NOTHING);
	const shown: IShown = hung
		? { sheets: hung.sheets, copy: "" }
		: (before ?? (picture.grid.enabled ? NOTHING : last.current));
	const { sheets, copy } = shown;
	const files = sheets?.wide;
	const [leaving, setLeaving] = useState<IPrintFiles | null>(null);
	useLayoutEffect(() => {
		// The one the server sent isn't one that was here, where the browser knows of another.
		if (!isKnown) {
			return;
		}
		const left = last.current.sheets;
		last.current = { sheets, copy };
		if (left && left.wide !== files && !isCovered) {
			setLeaving(left);
		}
	}, [files, copy, isKnown]);
	return { sheets, copy, leaving, hasLeft: () => setLeaving(null) };
};

interface IPrintRoomProps {
	hand: TInHand;
	/** What the window has room for. */
	sheet: TSheet;
	/** The ready-made print that's in hand, or null for any other pattern. */
	hung: IHung | null;
	/** That print's picture is on its way (and `hung` null till it's there). */
	isComing: boolean;
	/** How it looked the last time it was here, until it's drawn. */
	before: IKeptLook | null;
	sets: IKeptSets;
	/** Told each picture as it's shown, before it is. */
	onShow: (image: ImageBitmap, picture: IPatternPicture) => void;
	/** Told what's in hand as it's drawn, and null while it isn't. */
	onDrawn: (image: ImageBitmap | null) => void;
	/** The last thing in it, which finds its way from there. */
	children?: ReactNode;
}

/** One print on a wall, with its label beside it. A hand over the print is the lamp it's seen by. */
export const PrintRoom = ({
	hand,
	sheet,
	hung,
	isComing,
	before,
	sets,
	onShow,
	onDrawn,
	children,
}: IPrintRoomProps) => {
	const { isKnown, isKept, picture, name } = hand;
	const isGrid = picture.grid.enabled;
	const isReady = hung !== null || !isKnown;
	const isStretched = sheet === "wide" && stretchOf(picture) !== null;
	const shape = isStretched ? picture.width / picture.height : shapeOfSheet(sheet);
	const played = usePlayed(hand, { shape, isReady, isComing, onShow });
	const { canvas, axes, target, isHeldByHand, isDrawn, drawn, moveTo, leave, keep } = played;
	const stretch = useStretch(hand, played);
	const { sheets, copy, leaving, hasLeft } = useHungPictures(hung, before, hand, isDrawn);
	useLayoutEffect(() => onDrawn(drawn), [drawn]);
	const isWaiting = !isReady && !drawn;
	useNextFetched(hand, sheet, isKnown && !isWaiting);
	const follow = (event: PointerEvent<HTMLElement>) => {
		const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
		// The sheet covers its place, going a little over its sides or its top and foot.
		const wide = Math.max(width, height * shape);
		const tall = wide / shape;
		moveTo({
			x: Math.min(Math.max((event.clientX - left - (width - wide) / 2) / wide, 0), 1),
			y: Math.min(Math.max((event.clientY - top - (height - tall) / 2) / tall, 0), 1),
		});
	};
	// What the way on says while it's gone by: keeping the pattern for it makes it one to continue
	// with, and the words would change under the hand.
	const [saysOwn, setSaysOwn] = useState<boolean | null>(null);
	const isOwn = isKnown && isKept;
	const isCalledOwn = saysOwn ?? isOwn;
	/** What the hand has made of it goes along with whatever's pressed, before that's done. */
	const keepFirst = (event: MouseEvent<HTMLElement>) => {
		const isPlain = event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey;
		const pressed = isPlain && (event.target as Element).closest("a, button");
		if (pressed) {
			flushSync(() => {
				setSaysOwn(pressed instanceof HTMLAnchorElement ? isOwn : null);
				keep();
			});
		}
	};
	const goOn = {
		// Which of the two was used last is known in the browser alone.
		to: isKnown ? makingAddress() : ("/patterns/generator" as const),
		state: { isNewHere: !hand.isReturning },
		activeOptions: { exact: true },
	};
	const goOnWords = (
		<span>
			Continue
			<span className={styles.withThis}> with this pattern</span>
		</span>
	);
	return (
		<section className={styles.room} aria-label="Pattern generator">
			<div
				ref={stretch.frame}
				className={styles.frame}
				style={sheet === "wide" ? stretch.style : undefined}
				suppressHydrationWarning
			>
				<Link
					{...hand.link}
					className={styles.print}
					aria-label={`Open this pattern: ${name}`}
					draggable={false}
					data-is-grid={isGrid ? "" : undefined}
					suppressHydrationWarning
					onPointerMove={isHeldByHand ? follow : undefined}
					onPointerLeave={leave}
					onClickCapture={keepFirst}
				>
					{/* It stays under what's drawn in its place, so there's never nothing. */}
					<WallPicture sheets={sheets} copy={copy} />

					{leaving && (
						<WallPicture
							key={leaving.wide}
							className={styles.leaving}
							sheets={leaving}
							onGone={hasLeft}
						/>
					)}

					<canvas ref={canvas} data-shown={isDrawn || undefined} />
				</Link>

				{sheet === "wide" && !isGrid && <PrintSides {...stretch} />}
			</div>

			<div className={styles.label} onClickCapture={keepFirst}>
				<h1>An infinite art machine</h1>

				<p>{`Vector art from ${PATTERN_KINDS.length} kinds of pattern, each yours to change. Free, in your browser.`}</p>

				<div className={styles.acts}>
					{/* One and the same link whatever it says: one that's swapped for another as it's pressed
					    loads the page anew, and whoever comes that way isn't known to be new there. */}
					<Link
						{...hand.link}
						className={`${styles.main} ${isCalledOwn ? styles.forOwn : styles.forNew}`}
						draggable={false}
					>
						{isCalledOwn ? goOnWords : "Open pattern generator"}
					</Link>

					{/* The page as sent has both ways on: its first paint shows the visitor's own. */}
					{!isKnown && (
						<Link {...goOn} className={`${styles.main} ${styles.forOwn}`} draggable={false}>
							{goOnWords}
						</Link>
					)}

					<button type="button" className={styles.random} onClick={hand.randomize}>
						<span className={styles.die} data-waiting={isWaiting || undefined}>
							<Icon name="dice" size={18} />

							<Icon name="loader" size={18} />
						</span>
						Randomize
					</button>

					{/* In its place whether there's anything to undo or not, so nothing moves. */}
					<Tooltip label="Undo" shortcut={formatForDisplay("Mod+Z")}>
						<button
							type="button"
							className={styles.undo}
							aria-label="Undo"
							disabled={!hand.canUndo}
							onClick={hand.undo}
						>
							<Icon name="undo" size={18} />
						</button>
					</Tooltip>
				</div>

				<div className={styles.after}>
					<ColorStrip sets={hand.sets} painted={sets} isHidden={isGrid} onPick={hand.pick} />
				</div>
			</div>

			{isHeldByHand && (
				<PlayedSliders
					axes={axes}
					place={target}
					onMove={(place) => moveTo(place, true)}
					onDone={keep}
				/>
			)}

			<span role="status">
				<Unseen>{isKept && !isWaiting ? `${name}, ready` : ""}</Unseen>
			</span>

			{children}
		</section>
	);
};
