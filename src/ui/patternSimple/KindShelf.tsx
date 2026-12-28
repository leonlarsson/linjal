import { useEffect, useRef, useState } from "react";

import { PATTERN_KINDS, patternKindOf } from "#/doc/patterns/kinds/kinds";
import type { TPatternKind } from "#/doc/patterns/kinds/kindTypes";
import { kindsFound } from "#/editor/patterns/kindSearch";

import { PictureTile, SearchField } from "../kit";
import { NoKindFound } from "../patterns/NoKindFound";
import { kindPictureOf } from "../patternsHome/pictures";

import styles from "./KindShelf.module.css";
import shelves from "./Shelves.module.css";

/** By name, since here they're all in one place and not under the tabs of their families. */
const KINDS_BY_NAME = [...PATTERN_KINDS]
	.sort((one, other) => one.name.localeCompare(other.name))
	.map(({ id }) => id);

interface IKindShelfProps {
	id: string;
	kind: TPatternKind;
	onPick: (kind: TPatternKind) => void;
}

/**
 * Every kind of pattern as a ready-made picture of it at its best, to pick from. It takes room of
 * its own beside the picture and stays open, so one kind after another can be tried.
 */
export const KindShelf = ({ id, kind, onPick }: IKindShelfProps) => {
	const shelf = useRef<HTMLDivElement>(null);
	const inHand = useRef<HTMLButtonElement>(null);
	const [query, setQuery] = useState("");
	const found = kindsFound(KINDS_BY_NAME, query);
	const search = (value: string) => {
		setQuery(value);
		shelf.current?.scrollTo({ left: 0, top: 0 });
	};
	// Opened, it shows the one in hand, wherever in the row of them that is.
	useEffect(() => {
		const [box, tile] = [shelf.current, inHand.current];

		if (box && tile) {
			box.scrollTo({
				left: tile.offsetLeft - (box.clientWidth - tile.offsetWidth) / 2,
				top: tile.offsetTop - (box.clientHeight - tile.offsetHeight) / 2,
			});
		}
	}, []);

	return (
		<div id={id} className={shelves.shelf}>
			<div className={shelves.search}>
				<SearchField
					isBoxed
					label="Search the patterns"
					placeholder="Search patterns"
					value={query}
					note={`${found.length} of ${KINDS_BY_NAME.length}`}
					onChange={search}
				/>
			</div>

			<div ref={shelf} className={`${shelves.list} ${styles.list}`} data-tour="kinds">
				<fieldset className={styles.kinds} aria-label="Patterns">
					{found.map((one) => (
						<PictureTile
							key={one}
							ref={one === kind ? inHand : undefined}
							name={patternKindOf(one).name}
							isPicked={one === kind}
							onPick={() => onPick(one)}
						>
							<img
								className={styles.picture}
								src={kindPictureOf(one)}
								width={540}
								height={338}
								alt=""
								loading="lazy"
								draggable={false}
							/>
						</PictureTile>
					))}

					{found.length === 0 && <NoKindFound onShowAll={() => search("")} />}
				</fieldset>
			</div>
		</div>
	);
};
