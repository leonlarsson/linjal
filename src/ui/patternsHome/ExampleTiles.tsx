import { Link, useHydrated } from "@tanstack/react-router";
import { useLayoutEffect, useState } from "react";

import {
	EXAMPLES_SHOWN,
	type IListedExample,
	LISTED_EXAMPLES,
	pickExamples,
	shownExamples,
} from "#/editor/shownExamples";

import { PageButton } from "../kit";

import shelf from "../home/Shelf.module.css";
import styles from "./Tiles.module.css";

/** An example by its own preview, which it has for links to it, so there's nothing to make for this. */
const ExampleTile = ({ id, name }: IListedExample) => (
	<li>
		<Link to="/patterns/examples/$id" params={{ id }} className={shelf.tile} draggable={false}>
			<span className={`${shelf.picture} ${styles.room}`}>
				<img
					className={styles.preview}
					src={`/og-examples/${id}.jpg`}
					width={1200}
					height={630}
					alt=""
					loading="lazy"
					decoding="async"
					draggable={false}
				/>
			</span>

			<span className={shelf.name}>{name}</span>
		</Link>
	</li>
);

const ROOMS = Array.from({ length: EXAMPLES_SHOWN }, (_, index) => `room-${index}`);

/** The room of one that isn't known yet, as tall. */
const RoomOfTile = () => (
	<li aria-hidden="true">
		<span className={`${shelf.picture} ${styles.room}`} />

		<span className={shelf.name}>&nbsp;</span>
	</li>
);

/**
 * A few finished patterns, others each time the page is loaded, each a link to its own page, and
 * the way to all of them. Which ones is the browser's to say, so the server sends their room alone
 * and nothing is shown to be swapped for something else.
 */
export const ExampleTiles = () => {
	const isInBrowser = useHydrated();
	const [examples, setExamples] = useState(() => (isInBrowser ? shownExamples(false) : null));
	useLayoutEffect(() => {
		if (!examples) {
			setExamples(shownExamples(true));
		}
	}, []);
	return (
		<section className={shelf.section} aria-labelledby="examples">
			<div className={shelf.head}>
				<h2 id="examples" className={shelf.title}>
					Examples
				</h2>

				<p className={shelf.about}>Finished patterns to look at, and to make your own.</p>

				<div className={styles.action}>
					<PageButton to="/patterns/examples">Show all {LISTED_EXAMPLES.length}</PageButton>
				</div>
			</div>

			<ul id="some-examples" className={styles.examples}>
				{examples
					? examples.map((example) => <ExampleTile key={example.id} {...example} />)
					: ROOMS.map((room) => <RoomOfTile key={room} />)}
			</ul>

			{/* Without scripts nothing picks any, so there it's the same few each time. */}
			<noscript>
				<style>{"#some-examples { display: none; }"}</style>

				<ul className={styles.examples}>
					{pickExamples(LISTED_EXAMPLES, () => 0).map((example) => (
						<ExampleTile key={example.id} {...example} />
					))}
				</ul>
			</noscript>
		</section>
	);
};
