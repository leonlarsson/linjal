import { useRef, useState } from "react";

import type { TPatternKind } from "#/doc/patterns/kinds/kindTypes";
import { addressOfExample } from "#/doc/patterns/pages";
import { ALL_EXAMPLES, examplesFound } from "#/editor/examples/exampleList";
import { type IPatternExample, PATTERN_EXAMPLES } from "#/editor/examples/patternExamples";
import { tileOfExample } from "#/editor/patterns/pageFiles";

import { Icon, PictureTile, SearchField } from "../kit";
import { NoExampleFound } from "../patterns/examples/ExampleFilters";
import { saidOfExample } from "../patterns/examples/ExamplePicture";

import { SHELF_ID } from "./shelves";

import styles from "./Shelves.module.css";

interface IExampleShelfProps {
	kind: TPatternKind;
	/** The one in hand just as it came, if it's one. */
	inHand: IPatternExample | null;
	onPick: (example: IPatternExample) => void;
}

/**
 * Every example by its ready-made picture: those of the kind in hand first.
 * Then all the others, mixed.
 * It stays open, so one after another can be tried, in the order it opened with.
 */
export const ExampleShelf = ({ kind, inHand, onPick }: IExampleShelfProps) => {
	const [first] = useState(kind);
	const [query, setQuery] = useState("");
	const list = useRef<HTMLDivElement>(null);
	const found = examplesFound(PATTERN_EXAMPLES, { ...ALL_EXAMPLES, query });
	const shown = [
		...found.filter((one) => one.kind === first),
		...found.filter((one) => one.kind !== first),
	];
	const search = (value: string) => {
		setQuery(value);
		list.current?.scrollTo({ left: 0, top: 0 });
	};

	return (
		<div id={SHELF_ID} className={styles.shelf}>
			<div className={styles.search}>
				<SearchField
					isBoxed
					label="Search the examples"
					placeholder="Name, kind or color"
					value={query}
					note={`${found.length} of ${PATTERN_EXAMPLES.length}`}
					onChange={search}
				/>
			</div>

			{shown.length > 0 ? (
				<div ref={list} className={styles.list}>
					<fieldset className={styles.examples} aria-label="Examples">
						{shown.map((example) => (
							<PictureTile
								key={example.id}
								name={example.name}
								label={saidOfExample(example)}
								isPicked={example === inHand}
								href={addressOfExample(example)}
								onPick={() => onPick(example)}
							>
								<span className={styles.example} style={{ background: example.groundColor }}>
									<img
										className={styles.picture}
										src={tileOfExample(example)}
										width={560}
										height={315}
										alt=""
										loading="lazy"
										draggable={false}
									/>

									{example.seconds > 0 && (
										<span className={styles.mark}>
											<Icon name="play" size={10} />
										</span>
									)}
								</span>
							</PictureTile>
						))}
					</fieldset>
				</div>
			) : (
				<NoExampleFound onChange={() => search("")} />
			)}
		</div>
	);
};
