import { Link } from "@tanstack/react-router";

import { FINISH_PAGES, FINISHES_ADDRESS } from "#/doc/finishes/finishPages";
import type { TFinishKind } from "#/doc/finishes/finishSchema";
import { finishNameOf } from "#/doc/finishes/finishSettings";
import { altOfFinished, finishedExamplesOf } from "#/editor/patterns/finishShowcase";
import { TILE_WIDTH, topOfFinish } from "#/editor/patterns/pageFiles";

import { PageButton } from "../kit";

import shelf from "../home/Shelf.module.css";
import styles from "./Tiles.module.css";

const SHOWN: TFinishKind[] = ["ascii", "glass", "pixels", "split", "light", "dither"];

/** A few finishes, each a link to its own page, and the way to the rest. */
export const FinishShelf = () => (
	<section className={shelf.section} aria-labelledby="finishes">
		<div className={`${shelf.head} ${styles.head}`}>
			<h2 id="finishes" className={shelf.title}>
				Finishes
			</h2>

			<p className={shelf.about}>Looks to put over any pattern.</p>

			<div className={styles.action}>
				<PageButton to={FINISHES_ADDRESS}>All finishes</PageButton>
			</div>
		</div>

		<ul className={styles.kinds}>
			{SHOWN.map((kind) => (
				<li key={kind}>
					<Link
						to="/patterns/finishes/$finish"
						params={{ finish: FINISH_PAGES[kind].slug }}
						className={shelf.tile}
						aria-label={finishNameOf({ kind })}
						draggable={false}
					>
						<span className={shelf.picture}>
							<img
								className={styles.picture}
								src={topOfFinish(kind, TILE_WIDTH)}
								width={560}
								height={315}
								alt={altOfFinished(kind, finishedExamplesOf(kind)[0])}
								loading="lazy"
								draggable={false}
							/>
						</span>

						<span className={shelf.name}>{finishNameOf({ kind })}</span>
					</Link>
				</li>
			))}
		</ul>
	</section>
);
