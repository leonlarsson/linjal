import { Link } from "@tanstack/react-router";

import { PLAY_PAGES } from "../playPages";

import { playPictureOf } from "./pictures";

import shelf from "../home/Shelf.module.css";
import styles from "./Tiles.module.css";

/** What else there is to do with patterns: a page each, by a picture of it. */
export const PlayTiles = () => (
	<section className={shelf.section} aria-labelledby="play">
		<div className={shelf.head}>
			<h2 id="play" className={shelf.title}>
				Play with patterns
			</h2>

			<p className={shelf.about}>Other ways to make and find them.</p>
		</div>

		<ul className={styles.play}>
			{PLAY_PAGES.map(({ id, name, line, address }) => (
				<li key={id}>
					<Link to={address} className={shelf.tile} draggable={false}>
						<span className={`${shelf.picture} ${styles.room}`}>
							<img
								className={styles.picture}
								src={playPictureOf(id)}
								alt=""
								loading="lazy"
								draggable={false}
							/>
						</span>

						<span className={shelf.name}>{name}</span>

						<span className={styles.line}>{line}</span>
					</Link>
				</li>
			))}
		</ul>
	</section>
);
