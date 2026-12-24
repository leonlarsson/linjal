import { Link } from "@tanstack/react-router";

import { pictureOfHeld } from "#/editor/patternLink";
import { offeredPicture, SHOWN_EXAMPLES } from "#/editor/patternsHome";

import { generatorLinkTo } from "../generatorLink";

import { examplePictureOf } from "./pictures";

import shelf from "../home/Shelf.module.css";
import styles from "./Tiles.module.css";

/** Those shown alone: the whole list of them would be the largest part of the page. */
const FILES = import.meta.glob<unknown>(
	[
		"../../../examples/patterns/canyon.json",
		"../../../examples/patterns/mirrorball.json",
		"../../../examples/patterns/night-crossing.json",
		"../../../examples/patterns/wildflowers.json",
	],
	{ eager: true, import: "default" },
);

const linkOf = (id: string) => {
	const file = FILES[`../../../examples/patterns/${id}.json`];
	return generatorLinkTo(pictureOfHeld(file, offeredPicture()) ?? offeredPicture());
};

const SHOWN = SHOWN_EXAMPLES.map((example) => ({ ...example, link: linkOf(example.id) }));

/** A few finished patterns, each the way to it. */
export const ExampleTiles = () => (
	<section className={shelf.section} aria-labelledby="examples">
		<div className={shelf.head}>
			<h2 id="examples" className={shelf.title}>
				Examples
			</h2>

			<p className={shelf.about}>Finished patterns to look at, and to make your own.</p>
		</div>

		<ul className={styles.examples}>
			{SHOWN.map(({ id, name, link }) => (
				<li key={id}>
					<Link {...link} className={shelf.tile} draggable={false}>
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
