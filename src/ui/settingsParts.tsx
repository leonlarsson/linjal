import {
	type ComponentProps,
	createContext,
	type ReactNode,
	useContext,
	useEffect,
	useState,
} from "react";

import { buildDisplayList } from "#/doc/displayList";
import type { TDoc } from "#/doc/schema";
import { renderToCanvas } from "#/render/drawCanvas";

import {
	Field,
	FieldRow,
	FoldedFieldsContext,
	Icon,
	IconButton,
	matchesFilter,
	PanelFilter,
	Section,
	SegmentedField,
	SelectField,
	useFieldFilter,
	usePanelFilter,
} from "./kit";

import styles from "./PatternSettings.module.css";

/** What the groups of a pattern's settings are built from (`PatternSettings`, `WordSettings`). */

/** A kind's picture: its size on the page, and how many times finer it's drawn. */
export const PICTURE = { width: 128, height: 80, scale: 2 };

/**
 * Pictures waiting to be drawn, one a frame, so a change that redraws them all (new colours,
 * Randomize) shows the pattern itself first and doesn't hold the page up.
 */
const pictureQueue = { draws: new Map<HTMLCanvasElement, () => void>(), frame: 0 };

const drawNextPicture = () => {
	pictureQueue.frame = 0;
	const [first] = pictureQueue.draws;
	if (!first) {
		return;
	}
	pictureQueue.draws.delete(first[0]);
	first[1]();
	pictureQueue.frame = requestAnimationFrame(drawNextPicture);
};

/** Draws a picture soon, in its turn; asked again before then, only the latest is drawn. */
export const drawPictureSoon = (canvas: HTMLCanvasElement, draw: () => void) => {
	pictureQueue.draws.set(canvas, draw);
	if (pictureQueue.frame === 0) {
		pictureQueue.frame = requestAnimationFrame(drawNextPicture);
	}
	return () => {
		pictureQueue.draws.delete(canvas);
	};
};

/** Draws a document's first frame into a picture's canvas, at `scale`. */
export const showPicture = (shown: HTMLCanvasElement, doc: TDoc, scale: number) => {
	const drawn = renderToCanvas(buildDisplayList(doc, 0), scale);
	shown.width = drawn.width;
	shown.height = drawn.height;
	shown.getContext("2d")?.drawImage(drawn, 0, 0);
};

interface ISearchableProps {
	/** What a search finds it by: its name and the names of what's in it. */
	words: string;
	children: ReactNode;
}

/** A block of the settings that isn't a field (the kinds, the presets), which a search finds by `words`. */
export const Searchable = ({ words, children }: ISearchableProps) => (
	<div className={styles.searchable} {...useFieldFilter(words)}>
		{children}
	</div>
);

interface IGroupProps {
	title: string;
	/** Under All: a section that folds, remembered in this browser. Under Simple: its fields alone. */
	isFolding: boolean;
	/** Where its fold is remembered, when not by its title alone; `patterns.<id>`. */
	foldId?: string;
	/** Open until it's first folded. */
	isOpenAtFirst?: boolean;
	/** The switch of what the whole group is about, in its header (the kit `Section`'s). */
	toggle?: ComponentProps<typeof Section>["toggle"];
	/** What's inside, said after the title while it's folded. */
	summary?: string;
	/** Other words the search finds it by, whole (the kit `Section`'s). */
	keywords?: string;
	children: ReactNode;
}

/** A group of the settings: a section that folds under All, just its fields under Simple. */
export const Group = ({
	title,
	isFolding,
	foldId = title.toLowerCase(),
	isOpenAtFirst = true,
	toggle,
	summary,
	keywords,
	children,
}: IGroupProps) =>
	isFolding ? (
		<div className={styles.section}>
			<Section
				title={title}
				id={`patterns.${foldId}`}
				defaultOpen={isOpenAtFirst}
				toggle={toggle}
				summary={summary}
				keywords={keywords}
			>
				{children}
			</Section>
		</div>
	) : (
		<>{children}</>
	);

/**
 * A field with more choices than this, or more letters in them, has them in a list, since they'd be
 * cut short side by side.
 */
const MOST_SEGMENTS = 5;
const MOST_SEGMENT_LETTERS = 25;

interface IChoiceFieldProps {
	label: string;
	hint: string;
	value: string;
	options: { value: string; label: string }[];
	disabled?: boolean;
	onChange: (value: string) => void;
}

/** A choice of a few: side by side while they fit, else a list. */
export const ChoiceField = (props: IChoiceFieldProps) =>
	props.options.length > MOST_SEGMENTS ||
	(props.options.length === MOST_SEGMENTS &&
		props.options.reduce((sum, one) => sum + one.label.length, 0) > MOST_SEGMENT_LETTERS) ? (
		<SelectField {...props} />
	) : (
		<SegmentedField {...props} />
	);

/** Whether a list's rows show their settings, which its rows and their grips change. */
interface IPickFold {
	isFolded: boolean;
	setIsFolded: (isFolded: boolean) => void;
	/** While a row is dragged, the settings are out of the way whether folded or not. */
	setIsDragging: (isDragging: boolean) => void;
}

export const PickFoldContext = createContext<IPickFold | null>(null);

interface IPickRowProps {
	name: string;
	/** A small drawing of it. */
	sample: ReactNode;
	text: string;
	isPicked: boolean;
	onPick: () => void;
	onRemove: () => void;
}

/**
 * One of several (a border, a placed hotspot) in a list: a click shows its settings under it, and
 * another folds them away.
 */
export const PickRow = ({ name, sample, text, isPicked, onPick, onRemove }: IPickRowProps) => {
	const fold = useContext(PickFoldContext);
	const setIsFolded = fold?.setIsFolded;
	// One picked elsewhere (on the picture, or just added) opens too.
	useEffect(() => {
		if (isPicked) {
			setIsFolded?.(false);
		}
	}, [isPicked, setIsFolded]);
	return (
		<div className={styles.pickRow} data-picked={isPicked || undefined}>
			<button
				type="button"
				className={styles.pickButton}
				aria-pressed={isPicked}
				aria-expanded={fold ? isPicked && !fold.isFolded : undefined}
				aria-label={name}
				onClick={() => (isPicked ? setIsFolded?.(!fold?.isFolded) : onPick())}
			>
				{fold && (
					<span className={styles.pickChevron}>
						<Icon name="chevronRight" size={12} />
					</span>
				)}

				{sample}

				<span className={styles.pickText}>{text}</span>
			</button>

			<IconButton
				icon="trash"
				label={`Remove ${name.toLowerCase()}`}
				size="sm"
				onClick={onRemove}
			/>
		</div>
	);
};

interface IPickListProps {
	/** What the list is of, where its section holds more than the list. */
	label?: string;
	hint?: string;
	/** Other words a search finds it by: its items' settings, while it has no items to find. */
	keywords?: string;
	/** The button that adds one: at the right of the label, or a row above a list without one. */
	add: ReactNode;
	/** Whether a row's settings are under it, folded by another click; else they're outside the list. */
	opensRows?: boolean;
	/** The panel stays where it's scrolled to while another is picked elsewhere, on the picture. */
	holdsStill?: boolean;
	/** A row each, with the settings of the one picked under it: `OwnedFields` owned by a `PickRow`. */
	children: ReactNode;
}

/** Several of a thing as a list as wide as the column: its name and Add, then a row each. */
export const PickList = ({
	label = "",
	hint,
	keywords = "",
	add,
	opensRows = true,
	holdsStill,
	children,
}: IPickListProps) => {
	const query = usePanelFilter();
	const isFound = query !== "" && matchesFilter(`${label} ${keywords}`, query);
	const [isFolded, setIsFolded] = useState(false);
	const [isDragging, setIsDragging] = useState(false);
	return (
		<div
			className={styles.pickSection}
			data-filtering={query !== "" || undefined}
			data-holds-still={holdsStill || undefined}
		>
			{/* Found by its name, it's shown whole; by one of its fields, with that field. */}
			<PanelFilter query={isFound ? "" : query}>
				<div data-filter-match={isFound || undefined}>
					<PanelFilter query="">
						{label === "" ? (
							<FieldRow>{add}</FieldRow>
						) : (
							<Field label={label} hint={hint}>
								<div className={styles.pickAdd}>{add}</div>
							</Field>
						)}
					</PanelFilter>
				</div>

				<PickFoldContext.Provider
					value={opensRows ? { isFolded, setIsFolded, setIsDragging } : null}
				>
					<FoldedFieldsContext.Provider value={isFolded || isDragging}>
						{children}
					</FoldedFieldsContext.Provider>
				</PickFoldContext.Provider>
			</PanelFilter>
		</div>
	);
};
