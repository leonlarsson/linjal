import { type CSSProperties, useState } from "react";

import { type IKeptDoc, openKeptDoc } from "#/editor/keeping/persistence";
import { matchesFilter } from "#/lib/matchesFilter";
import { timeSince } from "#/lib/timeSince";

import { DocThumbnail } from "../dialogs/DocThumbnail";
import { Button, SearchField } from "../kit";

import { KeptDocMenu } from "./KeptDocMenu";

import styles from "./OtherDocuments.module.css";

/** Up to so many are seen at a glance: a search and a way to all would only be in the way. */
const AT_A_GLANCE = 6;

/** The narrowest and widest a tile gets, across for each down: past that its ground fills what's over. */
const [NARROWEST, WIDEST] = [0.4, 3.2];

interface IDocumentTileProps {
	kept: IKeptDoc;
	onChange: () => void;
}

const DocumentTile = ({ kept, onChange }: IDocumentTileProps) => {
	const { id, name, ground, changedAt } = kept;
	const changed = timeSince(changedAt);
	const shape = Math.min(Math.max(kept.width / kept.height, NARROWEST), WIDEST);

	return (
		<li className={styles.item} style={{ "--shape": shape } as CSSProperties}>
			<button type="button" className={styles.tile} onClick={() => void openKeptDoc(id)}>
				<span className={styles.picture} style={{ background: ground ?? undefined }}>
					<DocThumbnail docId={id} changedAt={changedAt} />
				</span>

				<span className={styles.name}>{name}</span>

				<span className={styles.meta}>{changed}</span>
			</button>

			<span className={styles.more}>
				<KeptDocMenu kept={kept} onChange={onChange} />
			</span>
		</li>
	);
};

interface IOtherDocumentsProps {
	/** The one shown large above, which a search finds too. */
	last: IKeptDoc;
	others: IKeptDoc[];
	/** Called after the list changed, to read it again. */
	onChange: () => void;
}

/** The other kept documents: the latest in a row, all of them or the ones searched for in its place. */
export const OtherDocuments = ({ last, others, onChange }: IOtherDocumentsProps) => {
	const [query, setQuery] = useState("");
	const [showsAll, setShowsAll] = useState(false);
	const words = query.trim();
	const found = words ? [last, ...others].filter(({ name }) => matchesFilter(name, words)) : others;
	const isLong = others.length > AT_A_GLANCE;

	if (others.length === 0) {
		return null;
	}

	return (
		<section className={styles.documents} aria-label="Other documents">
			<div className={styles.head}>
				<h2 className={styles.title}>Other documents</h2>

				{isLong && (
					<>
						<div className={styles.search}>
							<SearchField
								isBoxed
								label="Search your documents"
								placeholder="Search"
								value={query}
								onChange={setQuery}
							/>
						</div>

						<Button
							variant="ghost"
							aria-expanded={showsAll}
							disabled={words !== ""}
							onClick={() => setShowsAll(!showsAll)}
						>
							{showsAll ? "Show fewer" : `Show all ${others.length}`}
						</Button>
					</>
				)}
			</div>

			<ul
				className={styles.row}
				data-whole={showsAll || words !== "" || undefined}
				// The keyboard goes on to those out of sight: then they're all shown.
				onFocus={({ target, currentTarget }) => {
					const tile = target.closest("li");
					const first = currentTarget.firstElementChild;

					if (tile instanceof HTMLElement && first instanceof HTMLElement) {
						if (tile.offsetTop > first.offsetTop) {
							setShowsAll(true);
							// The browser brought it into view while it was still cut off.
							requestAnimationFrame(() => tile.scrollIntoView({ block: "nearest" }));
						}
					}
				}}
			>
				{found.map((kept) => (
					<DocumentTile key={kept.id} kept={kept} onChange={onChange} />
				))}
			</ul>

			<p className={styles.none} role="status">
				{found.length === 0 && `No document is named “${words}”`}
			</p>
		</section>
	);
};
