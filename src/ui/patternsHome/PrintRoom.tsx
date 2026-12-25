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
import type { IKeptLook, IKeptSets } from "#/lib/keptLook";

import { Icon, Unseen } from "../kit";

import { ColorStrip } from "./ColorStrip";
import { PlayedSliders } from "./PlayedSliders";
import { PRINT_SIZES } from "./pictures";
import type { TInHand } from "./useInHand";
import { usePlayed } from "./usePlayed";
import { fetchPrint, hang, type IHung } from "./usePrint";

import styles from "./PrintRoom.module.css";

/** How long after a print is there the next one is fetched, in ms: once the page has settled. */
const NEXT_AFTER = 100;

/** The print the next press gives is fetched before it, once the one on show is there. */
const useNextFetched = ({ picture }: TInHand, isWanted: boolean) => {
	useEffect(() => {
		const next = isWanted ? nextPrint(picture) : null;
		if (!next) {
			return;
		}
		let wait = 0;
		const begin = () => {
			wait = window.setTimeout(() => fetchPrint(hang(next)), NEXT_AFTER);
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
	}, [picture, isWanted]);
};

const NOTHING = { files: "", copy: "" };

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
	const shown = hung
		? { files: hung.files, copy: "" }
		: (before ?? (picture.grid.enabled ? NOTHING : last.current));
	const { files, copy } = shown;
	const [leaving, setLeaving] = useState("");
	useLayoutEffect(() => {
		// The one the server sent isn't one that was here, where the browser knows of another.
		if (!isKnown) {
			return;
		}
		const left = last.current.files;
		last.current = { files, copy };
		if (left && left !== files && !isCovered) {
			setLeaving(left);
		}
	}, [files, copy, isKnown]);
	return { files, copy, leaving, hasLeft: () => setLeaving("") };
};

interface IPrintRoomProps {
	hand: TInHand;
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
	const { canvas, axes, target, isHeldByHand, isDrawn, drawn, moveTo, leave, keep } = usePlayed(
		hand,
		{ isReady, isComing, onShow },
	);
	const { files, copy, leaving, hasLeft } = useHungPictures(hung, before, hand, isDrawn);
	useLayoutEffect(() => onDrawn(drawn), [drawn]);
	const isWaiting = !isReady && !drawn;
	useNextFetched(hand, isKnown && !isWaiting);
	const follow = (event: PointerEvent<HTMLElement>) => {
		const box = event.currentTarget.getBoundingClientRect();
		moveTo({
			x: Math.min(Math.max((event.clientX - box.left) / box.width, 0), 1),
			y: Math.min(Math.max((event.clientY - box.top) / box.height, 0), 1),
		});
	};
	/** What the hand has made of it goes along with whatever's pressed, before that's done. */
	const keepFirst = (event: MouseEvent<HTMLElement>) => {
		const isPlain = event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey;
		if (isPlain && (event.target as Element).closest("a, button")) {
			flushSync(keep);
		}
	};
	return (
		<section className={styles.room} aria-label="Pattern generator">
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
				<img
					src={copy || undefined}
					srcSet={files || undefined}
					sizes={PRINT_SIZES}
					alt=""
					draggable={false}
					decoding="sync"
					fetchPriority="high"
					hidden={!files && !copy}
					suppressHydrationWarning
				/>

				{leaving && (
					<img
						key={leaving}
						className={styles.leaving}
						srcSet={leaving}
						sizes={PRINT_SIZES}
						alt=""
						draggable={false}
						onAnimationEnd={hasLeft}
					/>
				)}

				<canvas ref={canvas} data-shown={isDrawn || undefined} />
			</Link>

			<div className={styles.label} onClickCapture={keepFirst}>
				<h1>An infinite art machine</h1>

				<p>{`Vector art from ${PATTERN_KINDS.length} kinds of pattern, each yours to change. Free, in your browser.`}</p>

				<div className={styles.acts}>
					{/* The page as sent has both ways on: its first paint shows the visitor's own. */}
					{(!isKnown || !isKept) && (
						<Link {...hand.link} className={`${styles.main} ${styles.forNew}`} draggable={false}>
							Open pattern generator
						</Link>
					)}

					{(!isKnown || isKept) && (
						<Link
							to="/patterns/edit"
							activeOptions={{ exact: true }}
							className={`${styles.main} ${styles.forOwn}`}
							draggable={false}
						>
							<span>
								Continue
								<span className={styles.withThis}> with this pattern</span>
							</span>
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
					<button
						type="button"
						className={styles.undo}
						aria-label="Undo"
						disabled={!hand.canUndo}
						onClick={hand.undo}
					>
						<Icon name="undo" size={18} />
					</button>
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
