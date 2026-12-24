import { useEffect, useRef, useState } from "react";

import type { TPatternMotion } from "#/doc/patternMotion";
import {
	EXAMPLES_SHOWN,
	exampleInHand,
	type IPatternExample,
	PATTERN_EXAMPLES,
	shownExamples,
	showOtherExamples,
} from "#/editor/patternExamples";
import type { TPatternSettings } from "#/editor/patterns";

import { ExampleGallery } from "./ExampleGallery";
import { ExamplePicture, saidOfExample } from "./ExamplePicture";
import { IconButton, matchesFilter, PictureTile, usePanelFilter } from "./kit";
import { Group, Searchable, ShowAll } from "./PatternGroup";
import { useIsNear } from "./useIsNear";

import styles from "./PatternExamples.module.css";

/** What the settings' search finds them by: the word, and every example's name. */
const WORDS = ["Examples", ...PATTERN_EXAMPLES.map((one) => one.name)].join(" ");

interface IExampleTileProps {
	example: IPatternExample;
	isInHand: boolean;
	onPick: (example: IPatternExample) => void;
}

const ExampleTile = ({ example, isInHand, onPick }: IExampleTileProps) => {
	const tile = useRef<HTMLButtonElement>(null);
	const isNear = useIsNear(tile);
	return (
		<PictureTile
			ref={tile}
			name={example.name}
			isNameless
			label={saidOfExample(example)}
			isPicked={isInHand}
			onPick={() => onPick(example)}
		>
			<ExamplePicture example={example} isNear={isNear} />
		</PictureTile>
	);
};

interface IPatternExamplesProps {
	/** The pattern in hand, at rest. */
	settings: TPatternSettings;
	/** How it moves; left out where nothing can (a grid's tile), and examples then come without theirs. */
	motion?: TPatternMotion;
	onPick: (example: IPatternExample) => void;
	/** Told while the gallery covers the page, so what plays behind it can wait. */
	onHold?: (isHeld: boolean) => void;
}

/**
 * Pictures to begin with, above everything there is to set: six of them, six others by the die, and
 * the way to the gallery of them all. Searched, it's those found instead.
 */
export const PatternExamples = ({ settings, motion, onPick, onHold }: IPatternExamplesProps) => {
	const [six, setSix] = useState(shownExamples);
	const [isOpen, setIsOpen] = useState(false);
	const query = usePanelFilter();
	const inHand = exampleInHand(PATTERN_EXAMPLES, settings, motion);
	const found =
		query === "" ? [] : PATTERN_EXAMPLES.filter((one) => matchesFilter(one.name, query));
	const shown = found.length > 0 ? found.slice(0, EXAMPLES_SHOWN) : six;
	useEffect(() => {
		if (isOpen) {
			onHold?.(true);
			return () => onHold?.(false);
		}
	}, [isOpen]);
	return (
		<Group
			title="Examples"
			action={
				<>
					<ShowAll
						of="examples"
						count={PATTERN_EXAMPLES.length}
						isAll={false}
						onChange={() => setIsOpen(true)}
					/>

					<IconButton
						icon="dice"
						size="sm"
						label="Six other examples"
						onClick={() => setSix(showOtherExamples())}
					/>
				</>
			}
		>
			<Searchable words={WORDS}>
				<fieldset className={styles.examples} aria-label="Examples">
					{shown.map((example) => (
						<ExampleTile
							key={example.id}
							example={example}
							isInHand={example === inHand}
							onPick={onPick}
						/>
					))}
				</fieldset>
			</Searchable>

			<ExampleGallery
				examples={PATTERN_EXAMPLES}
				inHand={inHand}
				canMove={motion !== undefined}
				open={isOpen}
				onOpenChange={setIsOpen}
				onPick={onPick}
			/>
		</Group>
	);
};
