import { Link } from "@tanstack/react-router";

import { EXAMPLE_COUNT, SHOWN_EXAMPLES } from "#/editor/patternsHome";

import { PageButton } from "../kit";

import { examplePictureOf } from "./pictures";

import shelf from "../home/Shelf.module.css";
import styles from "./Tiles.module.css";

/** A few finished patterns, each a link to its own page, and the way to all of them. */
export const ExampleTiles = () => (
	<section className={shelf.section} aria-labelledby="examples">
		<div className={shelf.head}>
			<h2 id="examples" className={shelf.title}>
				Examples
			</h2>

			<p className={shelf.about}>Finished patterns to look at, and to make your own.</p>

			<div className={styles.action}>
				<PageButton to="/patterns/examples">Show all {EXAMPLE_COUNT}</PageButton>
			</div>
		</div>

		<ul className={styles.examples}>
			{SHOWN_EXAMPLES.map(({ id, name }) => (
				<li key={id}>
					<Link
						to="/patterns/examples/$id"
						params={{ id }}
						className={shelf.tile}
						draggable={false}
					>
						<span className={shelf.picture}>
							<img
								className={styles.picture}
								src={examplePictureOf(id)}
								width={808}
								height={454}
								alt=""
								loading="lazy"
								decoding="async"
								draggable={false}
							/>
						</span>

						<span className={shelf.name}>{name}</span>
					</Link>
				</li>
			))}
		</ul>
	</section>
);
