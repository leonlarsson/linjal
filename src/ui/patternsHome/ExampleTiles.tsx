import { Link } from "@tanstack/react-router";
import { useEffect } from "react";

import { type IListedExample, keepShownExamples, LISTED_EXAMPLES } from "#/editor/shownExamples";

import { PageButton } from "../kit";

import shelf from "../home/Shelf.module.css";
import styles from "./Tiles.module.css";

/**
 * An example by its own preview, which it has for links to it, so there's nothing to make for this.
 * Its ground is there before that is.
 */
const ExampleTile = ({ id, name, colors }: IListedExample) => (
	<li>
		<Link to="/patterns/examples/$id" params={{ id }} className={shelf.tile} draggable={false}>
			<span className={`${shelf.picture} ${styles.room}`} style={{ backgroundColor: colors[0] }}>
				<img
					className={styles.preview}
					src={`/og-examples/${id}.jpg`}
					width={1200}
					height={630}
					alt=""
					draggable={false}
				/>
			</span>

			<span className={shelf.name}>{name}</span>
		</Link>
	</li>
);

/**
 * A few finished patterns, others each time the page is loaded, each a link to its own page, and
 * the way to all of them.
 */
export const ExampleTiles = ({ examples }: { examples: IListedExample[] }) => {
	useEffect(() => keepShownExamples(examples), [examples]);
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
				{examples.map((example) => (
					<ExampleTile key={example.id} {...example} />
				))}
			</ul>
		</section>
	);
};
