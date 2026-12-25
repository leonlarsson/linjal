import { Link } from "@tanstack/react-router";
import { useState } from "react";

import { PATTERN_KIND_PAGES } from "#/doc/patternPages";
import { patternKindOf } from "#/doc/patterns";
import { FIRST_KINDS, KINDS_IN_ORDER } from "#/editor/patternsHome";

import { Button } from "../kit";

import { kindPictureOf } from "./pictures";

import shelf from "../home/Shelf.module.css";
import styles from "./Tiles.module.css";

/** Whether every kind was out when the page was left, so coming back to it finds the one looked at. */
const lastSeen = { showsAll: false };

/** The kinds of pattern, each a link to its own page: a dozen, and the rest at a press. */
export const KindTiles = () => {
	const [showsAll, setShowsAll] = useState(lastSeen.showsAll);
	const toggle = () => {
		lastSeen.showsAll = !showsAll;
		setShowsAll(!showsAll);
	};
	return (
		<section className={shelf.section} aria-labelledby="kinds">
			<div className={shelf.head}>
				<h2 id="kinds" className={shelf.title}>
					Kinds
				</h2>

				<p className={shelf.about}>Each has a page of its own, with patterns to start from.</p>

				<div className={styles.action}>
					<Button aria-expanded={showsAll} aria-controls="all-kinds" onClick={toggle}>
						{showsAll ? "Show fewer" : `Show all ${KINDS_IN_ORDER.length}`}
					</Button>
				</div>
			</div>

			<ul id="all-kinds" className={styles.kinds}>
				{KINDS_IN_ORDER.map((kind, index) => (
					<li key={kind} hidden={!showsAll && index >= FIRST_KINDS.length}>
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

			{/* Without scripts nothing can show the rest, so there they're out from the start. */}
			<noscript>
				<style>{"#all-kinds > li[hidden] { display: list-item; }"}</style>
			</noscript>
		</section>
	);
};
