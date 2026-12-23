import { useHotkey, useHotkeys } from "@tanstack/react-hotkeys";
import {
	memo,
	type RefObject,
	useDeferredValue,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from "react";

import { PATTERN_FAMILIES, type TPatternFamily } from "#/doc/patterns";
import { type IPatternExample, mixedExamples } from "#/editor/patternExamples";
import { keepOnHotReload } from "#/lib/hot";
import { arePicturesWaiting } from "#/render/usePatternPicture";

import { ExamplePicture, saidOfExample } from "./ExamplePicture";
import { Button, Dialog, Hint, matchesFilter, SearchField, Segmented, Tabs } from "./kit";
import { heldWords, useHeld } from "./PatternHolds";
import { useIsNear } from "./useIsNear";
import { useMediaQuery } from "./useMediaQuery";

import styles from "./ExampleGallery.module.css";

/** How long the pointer rests on a moving example before it plays, so passing over many plays none. */
const REST_MS = 120;

/** How long the gallery is still under a finger before the one in the middle plays. */
const SCROLL_REST_MS = 350;

type TFamilyShown = TPatternFamily | "all";
type TMotionShown = "all" | "still" | "moving";

interface ILooking {
	family: TFamilyShown;
	motion: TMotionShown;
	query: string;
	scrollTop: number;
}

const FIRST_LOOK: ILooking = { family: "all", motion: "all", query: "", scrollTop: 0 };

/** What was looked at last, for as long as the page is open: opened again to try the next, it's still there. */
const kept = keepOnHotReload("example-gallery", () => ({ ...FIRST_LOOK }));

const FAMILY_TABS: { value: TFamilyShown; label: string }[] = [
	{ value: "all", label: "All kinds" },
	...PATTERN_FAMILIES.map(({ id, name }) => ({ value: id, label: name })),
];

const MOTIONS: { value: TMotionShown; label: string }[] = [
	{ value: "all", label: "All" },
	{ value: "still", label: "Still" },
	{ value: "moving", label: "Moving" },
];

/** The examples a look at the gallery shows: all kinds mixed as on a wall, a family's or a search's by kind. */
const shownIn = (examples: IPatternExample[], { family, motion, query }: ILooking) => {
	const wanted = query.trim().toLowerCase();
	const found = examples.filter(
		(one) =>
			(family === "all" || one.family === family) &&
			(motion === "all" || one.seconds > 0 === (motion === "moving")) &&
			matchesFilter(one.words, wanted),
	);
	return family === "all" && wanted === "" ? mixedExamples(found) : found;
};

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
			<button
				ref={tile}
				type="button"
				className={styles.tile}
				data-example={example.id}
				data-moves={moves || undefined}
				aria-label={saidOfExample(example)}
				aria-pressed={isInHand}
				tabIndex={isStop ? 0 : -1}
				onClick={() => onPick(example)}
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
			</button>
		);
	},
);

/** The moving example nearest the middle of what's seen, whole enough to look at. */
const nearestToMiddle = (scroller: HTMLElement): string | null => {
	const seen = scroller.getBoundingClientRect();
	const middle = (seen.top + seen.bottom) / 2;
	let nearest: { id: string | null; away: number } = { id: null, away: Number.POSITIVE_INFINITY };
	for (const tile of scroller.querySelectorAll<HTMLElement>("[data-moves]")) {
		const { top, bottom } = tile.getBoundingClientRect();
		const away = Math.abs((top + bottom) / 2 - middle);
		if (top >= seen.top && bottom <= seen.bottom && away < nearest.away) {
			nearest = { id: tile.dataset.example ?? null, away };
		}
	}
	return nearest.id;
};

interface IGalleryProps {
	examples: IPatternExample[];
	inHand: IPatternExample | null;
	onPick: (example: IPatternExample) => void;
}

/** What the dialog holds: the filters, and the examples they leave, in a scroll of their own. */
const Gallery = ({ examples, inHand, onPick }: IGalleryProps) => {
	const [looking, setLooking] = useState<ILooking>(kept);
	const [playing, setPlaying] = useState<string | null>(null);
	const [stop, setStop] = useState<string | null>(inHand?.id ?? null);
	const scroller = useRef<HTMLDivElement>(null);
	const search = useRef<HTMLInputElement>(null);
	const isCalm = useMediaQuery("(prefers-reduced-motion: reduce)");
	const hasPointer = useMediaQuery("(hover: hover)");
	// The wall follows the filters a moment behind, so a word typed over hundreds shows at once.
	const shown = shownIn(examples, useDeferredValue(looking));
	// Tab stops at the example last held, or the first where that isn't shown.
	const stopId = shown.some((one) => one.id === stop) ? stop : shown[0]?.id;
	const look = (patch: Partial<ILooking>) => {
		const next = { ...looking, ...patch, scrollTop: 0 };
		Object.assign(kept, next);
		setLooking(next);
		scroller.current?.scrollTo({ top: 0 });
	};
	const play = (id: string | null) => setPlaying(isCalm ? null : id);

	useLayoutEffect(() => {
		scroller.current?.scrollTo({ top: kept.scrollTop });
	}, []);

	// With a finger there's nothing to point with: once the scroll rests, the moving one nearest
	// the middle plays, one at a time all the same.
	const resting = useRef(0);
	const playMiddleSoon = () => {
		window.clearTimeout(resting.current);
		if (hasPointer || isCalm) {
			return;
		}
		resting.current = window.setTimeout(() => {
			// The pictures in view first: a loop's frames would keep the workers from them.
			if (arePicturesWaiting()) {
				playMiddleSoon();
			} else if (scroller.current) {
				setPlaying(nearestToMiddle(scroller.current));
			}
		}, SCROLL_REST_MS);
	};
	useEffect(() => {
		playMiddleSoon();
		return () => window.clearTimeout(resting.current);
	}, [looking, hasPointer, isCalm]);

	const tiles = () => [
		...(scroller.current?.querySelectorAll<HTMLElement>("[data-example]") ?? []),
	];
	const hold = (tile: HTMLElement | undefined) => {
		tile?.focus({ preventScroll: true });
		tile?.scrollIntoView({ block: "nearest" });
	};
	const step = (by: number) => {
		const all = tiles();
		const at = all.indexOf(document.activeElement as HTMLElement);
		hold(all[at + by]);
	};
	/** How many there are across: those as high as the first. */
	const across = () => {
		const all = tiles();
		const below = all.findIndex((tile) => tile.offsetTop > all[0].offsetTop);
		return below === -1 ? all.length : below;
	};
	useHotkeys(
		[
			{ hotkey: "ArrowLeft", callback: () => step(-1), options: { meta: { name: "Previous" } } },
			{ hotkey: "ArrowRight", callback: () => step(1), options: { meta: { name: "Next" } } },
			{ hotkey: "ArrowUp", callback: () => step(-across()), options: { meta: { name: "Up" } } },
			{ hotkey: "ArrowDown", callback: () => step(across()), options: { meta: { name: "Down" } } },
			{ hotkey: "Home", callback: () => hold(tiles()[0]), options: { meta: { name: "First" } } },
			{ hotkey: "End", callback: () => hold(tiles().at(-1)), options: { meta: { name: "Last" } } },
		],
		{ target: scroller },
	);
	// Down out of the search, to what it found.
	useHotkey("ArrowDown", () => hold(tiles()[0]), {
		target: search,
		ignoreInputs: false,
		meta: { name: "To the examples" },
	});

	return (
		<div className={styles.gallery}>
			<div className={styles.filters}>
				<div className={styles.families}>
					<Tabs value={looking.family} tabs={FAMILY_TABS} onChange={(family) => look({ family })} />
				</div>

				<div className={styles.motions}>
					<Segmented
						label="Still or moving"
						value={looking.motion}
						options={MOTIONS}
						onChange={(motion) => look({ motion })}
					/>
				</div>

				<div className={styles.search}>
					<SearchField
						label="Search the examples"
						placeholder="Name, kind or color"
						value={looking.query}
						note={`${shown.length} of ${examples.length}`}
						inputRef={search}
						onChange={(query) => look({ query })}
					/>
				</div>
			</div>

			<div
				ref={scroller}
				className={styles.scroller}
				onScroll={(event) => {
					kept.scrollTop = event.currentTarget.scrollTop;
					playMiddleSoon();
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
								onStop={setStop}
							/>
						))}
					</fieldset>
				) : (
					<div className={styles.none}>
						<Hint>No examples match.</Hint>

						<Button onClick={() => look(FIRST_LOOK)}>Show all examples</Button>
					</div>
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
