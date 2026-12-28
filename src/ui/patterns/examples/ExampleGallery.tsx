import {
	memo,
	type RefObject,
	useDeferredValue,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from "react";

import { addressOfExample } from "#/doc/patterns/pages";
import { ALL_EXAMPLES, examplesFound, type ILookedFor } from "#/editor/examples/exampleList";
import type { IPatternExample } from "#/editor/examples/patternExamples";
import { keepOnHotReload } from "#/lib/hot";
import { AddressButton, Dialog, Hint } from "#/ui/kit";
import { useIsNear } from "#/ui/shell/useIsNear";
import { useMediaQuery } from "#/ui/shell/useMediaQuery";

import { heldWords, useHeld } from "../settings/PatternHolds";

import { ExampleFilters, NoExampleFound } from "./ExampleFilters";
import { ExamplePicture, saidOfExample } from "./ExamplePicture";
import { useExampleKeys } from "./useExampleKeys";

import styles from "./ExampleGallery.module.css";

/** How long the pointer rests on a moving example before it plays, so passing over many plays none. */
const REST_MS = 120;

interface ILooking extends ILookedFor {
	scrollTop: number;
}

const FIRST_LOOK: ILooking = { ...ALL_EXAMPLES, scrollTop: 0 };

/** What was looked at last, for as long as the page is open: opened again to try the next, it's still there. */
const kept = keepOnHotReload("example-gallery", () => ({ ...FIRST_LOOK }));

interface ITileProps {
	example: IPatternExample;
	isInHand: boolean;
	/** The one the Tab key stops at. */
	isStop: boolean;
	isPlaying: boolean;
	scroller: RefObject<HTMLDivElement | null>;
	onPick: (example: IPatternExample) => void;
	onPlay: (id: string | null) => void;
	onStop: (id: string) => void;
}

/** An example in the gallery. Memoized: there may be hundreds, and pointing at one is about two of them. */
const Tile = memo(
	({ example, isInHand, isStop, isPlaying, scroller, onPick, onPlay, onStop }: ITileProps) => {
		const tile = useRef<HTMLButtonElement>(null);
		const resting = useRef(0);
		const isNear = useIsNear(tile, scroller);
		const moves = example.seconds > 0;
		useEffect(() => () => window.clearTimeout(resting.current), []);

		return (
			<AddressButton
				ref={tile}
				href={addressOfExample(example)}
				className={styles.tile}
				data-example={example.id}
				data-moves={moves || undefined}
				aria-label={saidOfExample(example)}
				aria-pressed={isInHand}
				tabIndex={isStop ? 0 : -1}
				onPick={() => onPick(example)}
				onPointerEnter={(event) => {
					if (event.pointerType !== "touch" && moves) {
						resting.current = window.setTimeout(() => onPlay(example.id), REST_MS);
					}
				}}
				onPointerLeave={(event) => {
					window.clearTimeout(resting.current);

					if (event.pointerType !== "touch") {
						onPlay(null);
					}
				}}
				onFocus={(event) => {
					onStop(example.id);

					if (moves && event.currentTarget.matches(":focus-visible")) {
						onPlay(example.id);
					}
				}}
				onBlur={() => onPlay(null)}
			>
				<span className={styles.picture}>
					<ExamplePicture example={example} isNear={isNear} isPlaying={isPlaying} saysLength />
				</span>

				<span className={styles.caption}>
					<span className={styles.name}>{example.name}</span>

					<span className={styles.kind}>{example.kindName}</span>
				</span>
			</AddressButton>
		);
	},
);

interface IGalleryProps {
	examples: IPatternExample[];
	inHand: IPatternExample | null;
	onPick: (example: IPatternExample) => void;
}

/** What the dialog holds: the filters, and the examples they leave, in a scroll of their own. */
const Gallery = ({ examples, inHand, onPick }: IGalleryProps) => {
	const [looking, setLooking] = useState<ILooking>(kept);
	const [playing, setPlaying] = useState<string | null>(null);
	const scroller = useRef<HTMLDivElement>(null);
	const search = useRef<HTMLInputElement>(null);
	const isCalm = useMediaQuery("(prefers-reduced-motion: reduce)");
	// The wall follows the filters a moment behind, so a word typed over hundreds shows at once.
	const shown = examplesFound(examples, useDeferredValue(looking));
	const { stopId, onStop } = useExampleKeys({ wall: scroller, search, shown, first: inHand?.id });
	const look = (patch: Partial<ILookedFor>) => {
		const next = { ...looking, ...patch, scrollTop: 0 };
		Object.assign(kept, next);
		setLooking(next);
		scroller.current?.scrollTo({ top: 0 });
	};
	const play = (id: string | null) => setPlaying(isCalm ? null : id);

	useLayoutEffect(() => {
		scroller.current?.scrollTo({ top: kept.scrollTop });
	}, []);

	return (
		<div className={styles.gallery}>
			<ExampleFilters
				lookedFor={looking}
				onChange={look}
				count={shown.length}
				total={examples.length}
				search={search}
			/>

			<div
				ref={scroller}
				className={styles.scroller}
				onScroll={(event) => {
					kept.scrollTop = event.currentTarget.scrollTop;
				}}
			>
				{shown.length > 0 ? (
					<fieldset className={styles.wall} aria-label="Examples">
						{shown.map((example) => (
							<Tile
								key={example.id}
								example={example}
								isInHand={example === inHand}
								isStop={example.id === stopId}
								isPlaying={example.id === playing}
								scroller={scroller}
								onPick={onPick}
								onPlay={play}
								onStop={onStop}
							/>
						))}
					</fieldset>
				) : (
					<NoExampleFound onChange={look} />
				)}
			</div>
		</div>
	);
};

interface IExampleGalleryProps extends IGalleryProps {
	/** Examples bring their motion; a grid's tile takes their settings alone. */
	canMove: boolean;
	open: boolean;
	onOpenChange: (open: boolean) => void;
}

/**
 * Every example, large enough to choose by eye: filtered by family, by still or moving and by
 * a search, one click puts one in hand and closes it. It stays as good with hundreds: a
 * picture is made (by a worker) only once it's in view and then kept, and one example plays
 * at a time.
 */
export const ExampleGallery = ({
	open,
	onOpenChange,
	canMove,
	onPick,
	...rest
}: IExampleGalleryProps) => {
	// An example is chosen, not thrown: what throws leave alone goes with the rest.
	const held = heldWords(useHeld());
	const evenHeld = held ? `, even the ${held} you hold` : "";

	return (
		<Dialog
			open={open}
			onOpenChange={onOpenChange}
			title="Examples"
			size="window"
			closeLabel="Cancel"
			aside={
				<Hint>
					{canMove
						? `Replaces the whole pattern${evenHeld || ": its kind, colors, settings and motion"}.`
						: `Replaces the tile's pattern${evenHeld}. A moving example comes still: tiles don't move.`}
				</Hint>
			}
		>
			<Gallery
				{...rest}
				onPick={(example) => {
					onOpenChange(false);
					onPick(example);
				}}
			/>
		</Dialog>
	);
};
