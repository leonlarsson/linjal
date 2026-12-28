import { type ReactNode, useEffect, useRef, useState } from "react";

import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { Button, IconButton, Popover, SearchField, Tooltip } from "#/ui/kit";
import { type IUndoButtonsProps, UndoButtons } from "#/ui/shell/UndoButtons";

import { HoldButtons, heldWords, useHeld } from "./PatternHolds";
import { type ISeedWord, SeedField } from "./SeedField";

import styles from "./PatternSettings.module.css";

interface IColumnHeadProps {
	/** Undo and Redo are in it as well, so the throws give up some of their width. */
	hasUndo?: boolean;
	/** Under its row and pinned with it: what the throws leave alone. */
	under?: ReactNode;
	children: ReactNode;
}

/**
 * The column's header, pinned at its top as it scrolls: what throws the pattern (Randomize,
 * Remix, Shuffle and Reset; a grid's Randomize all). Above the settings, not in any group of them,
 * since it changes every one; the picture's size isn't in the column, so nothing above it can
 * look as if it's thrown too.
 */
export const ColumnHead = ({ hasUndo = false, under, children }: IColumnHeadProps) => (
	<div className={styles.head} data-with-undo={hasUndo ? "" : undefined}>
		<div className={styles.throws}>{children}</div>

		{under}
	</div>
);

interface IThrowsProps {
	/** For a grid's tiles all at once: "Randomize all" and the like. */
	isForAll?: boolean;
	onRandomize: () => void;
	onRemix: () => void;
	onShuffle: () => void;
	/** Left out where there's no starting point to go back to (a grid). */
	onReset?: () => void;
	/** Undo and Redo, where there's no bar for them (the dialog, or the page on a phone). */
	undo?: IUndoButtonsProps;
	/** The seed Shuffle steps, typed in a popup a right-click on Shuffle opens (one pattern's). */
	seed?: ISeedProps;
	/** A search over every setting, its magnifier at the end of the row (one pattern's). */
	search?: ISettingsSearch;
	/** The pattern the holds under the row are of (one pattern's: a grid has none). */
	settings?: TPatternSettings;
}

/** What's typed into the settings' search, and where it goes. */
interface ISettingsSearch {
	query: string;
	onQuery: (query: string) => void;
}

/** A seed to type, as the Seed field takes it. */
interface ISeedProps {
	value: number;
	onChange: (seed: number) => void;
	word: ISeedWord;
}

/** What the Seed field says, wherever it shows. */
export const SEED_HINT =
	"Any word or number. The same one always gives the same pattern, so you can share it or come back to it.";

/**
 * Shuffle, which steps the seed; with a seed to type, a right-click on it (a long press where
 * that's what a right-click is) opens the Seed field in a popup, a quicker way to a seed than
 * showing All.
 */
const ShuffleButton = ({
	isForAll,
	onShuffle,
	seed,
}: {
	isForAll: boolean;
	onShuffle: () => void;
	seed?: ISeedProps;
}) => {
	const anchor = useRef<HTMLButtonElement>(null);
	const [isTyping, setIsTyping] = useState(false);
	const label = isForAll
		? "Shuffle all: the same settings, arranged anew in every tile"
		: `Shuffle: the same settings, arranged anew${seed ? ". Right-click to type a seed" : ""}`;

	return (
		<>
			<IconButton
				ref={anchor}
				icon="dice"
				label={label}
				size="sm"
				onClick={onShuffle}
				data-tour="shuffle"
				onContextMenu={
					seed &&
					((event) => {
						event.preventDefault();
						setIsTyping(true);
					})
				}
			/>

			{seed && (
				<Popover
					anchor={anchor}
					open={isTyping}
					onOpenChange={setIsTyping}
					label="Seed"
					align="end"
				>
					<div className={styles.seedPopup}>
						<SeedField hint={SEED_HINT} {...seed} />
					</div>
				</Popover>
			)}
		</>
	);
};

/**
 * The throws, in the column's header: Randomize (a new kind too), Remix (the same kind),
 * Shuffle (the same settings) and Reset, for one pattern or every tile of a grid alike.
 */
export const Throws = ({
	isForAll = false,
	onRandomize,
	onRemix,
	onShuffle,
	onReset,
	undo,
	seed,
	search,
	settings,
}: IThrowsProps) => {
	// What's held goes for one pattern's throws, and shows in what each says it does.
	const held = useHeld();
	const kept = isForAll ? null : heldWords(held);
	const keptByRemix = isForAll ? null : heldWords({ ...held, kind: false });
	const [isSearching, setSearching] = useState(false);
	const box = useRef<HTMLInputElement>(null);
	// The box takes the keyboard as soon as it's drawn in the row's place.
	useEffect(() => {
		if (isSearching) {
			box.current?.focus();
		}
	}, [isSearching]);
	const holds = <HoldButtons settings={isForAll ? undefined : settings} />;

	// Searching, the box takes the row; left empty, it gives the row back to the throws. The holds
	// stay under both: were the header to grow as the box is left, what's pressed under it would move
	// away before the press is let go, and the click be lost.
	if (search && (isSearching || search.query !== "")) {
		return (
			<div
				className={styles.head}
				onBlur={() => {
					if (search.query === "") {
						setSearching(false);
					}
				}}
			>
				<SearchField
					label="Search settings"
					placeholder="Search every setting"
					value={search.query}
					inputRef={box}
					onChange={search.onQuery}
				/>

				{holds}
			</div>
		);
	}

	return (
		<ColumnHead hasUndo={!!undo} under={holds}>
			<Tooltip
				label={
					kept
						? `A new pattern that keeps its ${kept}`
						: `${isForAll ? "A whole new pattern in every tile" : "A whole new pattern"}: its kind, its colors and every setting`
				}
			>
				<Button size="sm" icon="wand" block onClick={onRandomize} data-tour="randomize">
					{isForAll ? (
						"Randomize all"
					) : (
						<>
							{/* Short where the row has no room for the whole word. */}
							<span className={styles.long}>Randomize</span>

							<span className={styles.short}>Random</span>
						</>
					)}
				</Button>
			</Tooltip>

			<Tooltip
				label={
					isForAll
						? "New colors, style and settings for every tile, each keeping its kind"
						: keptByRemix
							? `Another take on this kind that keeps its ${keptByRemix}`
							: "New colors, style and settings for this kind"
				}
			>
				<Button size="sm" icon="palette" block onClick={onRemix} data-tour="remix">
					{isForAll ? "Remix all" : "Remix"}
				</Button>
			</Tooltip>

			<ShuffleButton isForAll={isForAll} onShuffle={onShuffle} seed={seed} />

			{onReset && (
				<IconButton
					icon="reset"
					label={
						kept
							? "Reset to the starting settings and hold nothing, keeping the kind"
							: "Reset to the starting settings, keeping the kind"
					}
					size="sm"
					onClick={onReset}
				/>
			)}

			{undo && <UndoButtons {...undo} size="sm" />}

			{search && (
				<IconButton
					icon="search"
					label="Search every setting"
					size="sm"
					onClick={() => setSearching(true)}
				/>
			)}
		</ColumnHead>
	);
};
