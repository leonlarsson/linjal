import { Link } from "@tanstack/react-router";

import { FINISH_PAGES } from "#/doc/finishes/finishPages";
import type { TFinishKind } from "#/doc/finishes/finishSchema";
import { finishNameOf } from "#/doc/finishes/finishSettings";
import { altOfFinished, finishedExamplesOf } from "#/editor/patterns/finishShowcase";
import { TILE_WIDTH, topOfFinish } from "#/editor/patterns/pageFiles";

import { StillPicture } from "./ExamplePicture";

import styles from "./KindPage.module.css";

interface IFinishTilesProps {
	kinds: TFinishKind[];
	/** Larger ones, three in a row: where they're all the page is about. */
	isLarge?: boolean;
}

/** Finishes to look at, each a link to its page. */
export const FinishTiles = ({ kinds, isLarge = false }: IFinishTilesProps) => (
	<div className={isLarge ? styles.shown : styles.kinds}>
		{kinds.map((kind) => {
			const [shown] = finishedExamplesOf(kind);
			const name = finishNameOf({ kind });

			return (
				<Link
					key={kind}
					to="/patterns/finishes/$finish"
					params={{ finish: FINISH_PAGES[kind].slug }}
					className={styles.tile}
					aria-label={name}
					draggable={false}
				>
					<StillPicture
						file={topOfFinish(kind, TILE_WIDTH)}
						groundColor={shown.example.groundColor}
						alt={altOfFinished(kind, shown)}
					/>

					<span className={styles.kindName}>{name}</span>
				</Link>
			);
		})}
	</div>
);
