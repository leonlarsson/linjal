import { Link } from "@tanstack/react-router";

import { nameToLink } from "#/editor/names/link";
import { openNamePage } from "#/editor/persistence";

import { Button } from "./kit";
import giulia from "./names/giulia.webp";
import noah from "./names/noah.webp";
import zoe from "./names/zoe.webp";

import styles from "./NamesFeature.module.css";

/** Names whose own pictures are of three looks, ready-made by `scripts/bake-names.mjs`. */
const NAMES = [
	{ word: "Noah", picture: noah },
	{ word: "Zoë", picture: zoe },
	{ word: "Giulia", picture: giulia },
];

/** The names page on the start page, in one row: three names as pictures, what it is, and the way in. */
export const NamesFeature = () => (
	<section className={styles.feature} aria-label="Names">
		<div className={styles.tiles}>
			{NAMES.map(({ word, picture }) => (
				<Link
					key={word}
					to="/name"
					hash={nameToLink({ word, turn: 0, look: null })}
					className={styles.tile}
				>
					<img src={picture} alt={word} width={320} height={180} />
				</Link>
			))}
		</div>

		<div className={styles.words}>
			<h2 className={styles.title}>Turn your name into art</h2>

			<p className={styles.about}>
				Type a name or any word and get a picture of its own, always the same for that word.
			</p>
		</div>

		<Button onClick={() => void openNamePage()}>Try a name</Button>
	</section>
);
