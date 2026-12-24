import { useLocation } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";

import type { TPatternMotion } from "#/doc/patternMotion";
import { patternKindOf } from "#/doc/patterns";
import { addressOfExample } from "#/editor/exampleLinks";
import {
	EXAMPLES_IN_ROW,
	exampleInHand,
	type IPatternExample,
	PATTERN_EXAMPLES,
	rowOfExamples,
} from "#/editor/patternExamples";
import type { TPatternSettings } from "#/editor/patterns";

import { ExampleGallery } from "./ExampleGallery";
import { ExamplePicture, saidOfExample } from "./ExamplePicture";
import { Button, matchesFilter, PictureTile, useFieldFilter, usePanelFilter } from "./kit";
import { useIsNear } from "./useIsNear";

import styles from "./PatternExamples.module.css";

/** What the settings' search finds them by: the word, and every example's name. */
const WORDS = ["Examples", ...PATTERN_EXAMPLES.map((one) => one.name)].join(" ");

interface IRowTileProps {
	example: IPatternExample;
	isInHand: boolean;
	onPick: (example: IPatternExample) => void;
}

const RowTile = ({ example, isInHand, onPick }: IRowTileProps) => {
	const tile = useRef<HTMLButtonElement>(null);
	const isNear = useIsNear(tile);
	return (
		<PictureTile
			ref={tile}
			name={example.name}
			label={saidOfExample(example)}
			isPicked={isInHand}
			href={addressOfExample(example)}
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
 * Examples beside the kinds: a row of the kind in hand's own, never more than four, and the way
 * to the gallery of them all. Searched, it's those found instead. It's no setting, so it's a band of
 * its own between lines, titled as a section is.
 */
export const PatternExamples = ({ settings, motion, onPick, onHold }: IPatternExamplesProps) => {
	// Open at once where the address asked for all of them (`/patterns/examples`).
	const [isOpen, setIsOpen] = useState(
		useLocation({ select: ({ state }) => state.opensExamples ?? false }),
	);
	const query = usePanelFilter();
	const kind = patternKindOf(settings.kind);
	const inHand = exampleInHand(PATTERN_EXAMPLES, settings, motion);
	const found =
		query === "" ? [] : PATTERN_EXAMPLES.filter((one) => matchesFilter(one.name, query));
	const shown =
		found.length > 0
			? found.slice(0, EXAMPLES_IN_ROW)
			: rowOfExamples(
					PATTERN_EXAMPLES.filter((one) => one.kind === kind.id),
					inHand,
				);
	useEffect(() => {
		if (isOpen) {
			onHold?.(true);
			return () => onHold?.(false);
		}
	}, [isOpen]);
	return (
		<div className={styles.searchable} {...useFieldFilter(WORDS)}>
			<fieldset className={styles.examples} aria-label="Examples">
				<div className={styles.head}>
					<h3 className={styles.title}>Examples</h3>

					{shown.length === 0 && <span className={styles.none}>None of {kind.name} yet</span>}

					<Button size="sm" icon="grid" onClick={() => setIsOpen(true)}>
						Show all {PATTERN_EXAMPLES.length}
					</Button>
				</div>

				{shown.length > 0 && (
					<div className={styles.row}>
						{shown.map((example) => (
							<RowTile
								key={example.id}
								example={example}
								isInHand={example === inHand}
								onPick={onPick}
							/>
						))}
					</div>
				)}
			</fieldset>

			<ExampleGallery
				examples={PATTERN_EXAMPLES}
				inHand={inHand}
				canMove={motion !== undefined}
				open={isOpen}
				onOpenChange={setIsOpen}
				onPick={onPick}
			/>
		</div>
	);
};
