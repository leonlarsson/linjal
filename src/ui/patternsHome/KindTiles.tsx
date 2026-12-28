import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";

import { patternKindOf } from "#/doc/patterns/kinds/kinds";
import { PATTERN_KIND_PAGES } from "#/doc/patterns/pages";
import { kindsFound } from "#/editor/patterns/kindSearch";
import { FIRST_KINDS, KINDS_IN_ORDER } from "#/editor/patterns/patternsHome";

import { Button, SearchField, Unseen } from "../kit";
import { NoKindFound } from "../patterns/NoKindFound";

import { kindPictureOf } from "./pictures";

import shelf from "../home/Shelf.module.css";
import styles from "./Tiles.module.css";

/** What was out when the page was left, so coming back to it finds the one looked at. */
const lastSeen = { showsAll: false, query: "" };

/** The kinds of pattern, each a link to its own page: a dozen, and the rest at a press or by a search. */
export const KindTiles = () => {
	const [showsAll, setShowsAll] = useState(lastSeen.showsAll);
	const [query, setQuery] = useState(lastSeen.query);
	const isSearched = query.trim() !== "";
	const found = kindsFound(KINDS_IN_ORDER, query);
	const search = (value: string) => {
		lastSeen.query = value;
		setQuery(value);
	};
	const field = useRef<HTMLInputElement>(null);
	useEffect(() => {
		// A word typed before the page's scripts were there is looked for once they are.
		if (field.current?.value) {
			search(field.current.value);
		}
	}, []);
	const toggle = () => {
		// Searched, it's the way from those found to all of them.
		const next = isSearched || !showsAll;
		lastSeen.showsAll = next;
		setShowsAll(next);
		search("");
	};

	return (
		<section className={shelf.section} aria-labelledby="kinds">
			<div className={shelf.head}>
				<h2 id="kinds" className={shelf.title}>
					Kinds
				</h2>

				<p className={shelf.about}>Each has a page of its own, with patterns to start from.</p>

				<div className={`${styles.action} ${styles.actions}`}>
					<div className={`${styles.fields} ${styles.kindSearch}`}>
						<SearchField
							isBoxed
							size="lg"
							label="Search the kinds"
							placeholder="Search kinds"
							value={query}
							note={`${found.length}`}
							inputRef={field}
							onChange={search}
						/>
					</div>

					<Button
						aria-expanded={showsAll && !isSearched}
						aria-controls="all-kinds"
						onClick={toggle}
					>
						{showsAll && !isSearched ? "Show fewer" : `Show all ${KINDS_IN_ORDER.length}`}
					</Button>
				</div>
			</div>

			<ul id="all-kinds" className={styles.kinds}>
				{found.map((kind, index) => (
					<li key={kind} hidden={!showsAll && !isSearched && index >= FIRST_KINDS.length}>
						<Link
							to="/patterns/$kind"
							params={{ kind: PATTERN_KIND_PAGES[kind].slug }}
							className={shelf.tile}
							draggable={false}
						>
							<span className={shelf.picture}>
								<img
									className={styles.picture}
									src={kindPictureOf(kind)}
									width={540}
									height={338}
									alt=""
									// Those that aren't shown yet aren't asked for either.
									loading={index < FIRST_KINDS.length ? undefined : "lazy"}
									draggable={false}
								/>
							</span>

							<span className={shelf.name}>{patternKindOf(kind).name}</span>
						</Link>
					</li>
				))}
			</ul>

			{found.length === 0 && <NoKindFound onShowAll={() => search("")} />}

			<span role="status">
				<Unseen>{isSearched && `${found.length} of ${KINDS_IN_ORDER.length} kinds`}</Unseen>
			</span>

			{/* Without scripts nothing can show the rest, so there they're out from the start. */}
			<noscript>
				<style>{`#all-kinds > li[hidden] { display: list-item; } .${styles.kindSearch} { display: none; }`}</style>
			</noscript>
		</section>
	);
};
