import { PRINT_STILL_ID } from "#/lib/keptPrint";

import offered from "./offered.webp";

import pageStyles from "./OverprintPage.module.css";
import styles from "./PrintStill.module.css";

interface IPrintStillProps {
	/** The page is under it already, and only the print is still to come. */
	isOverPage: boolean;
}

/**
 * The print a newcomer is offered, ready-made (`node scripts/bake-previews.mjs overprint`), where
 * the page will draw it: the server sends it, so the first thing seen is a print, and nothing jumps
 * when the page has its own. For someone with a print in hand it's a small picture of that
 * (`lib/keptPrint.ts`).
 */
export const PrintStill = ({ isOverPage }: IPrintStillProps) => (
	<div className={`${pageStyles.page} ${styles.still}`} data-over={isOverPage || undefined}>
		<div className={styles.top} />

		<div className={pageStyles.shop} data-still="">
			<div className={styles.room}>
				<img
					id={PRINT_STILL_ID}
					className={styles.picture}
					src={offered}
					alt="A print of patterns in see-through inks, one over another"
				/>
			</div>

			<div className={styles.choices} />
		</div>
	</div>
);
