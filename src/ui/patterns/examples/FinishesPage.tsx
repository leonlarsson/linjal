import { FINISH_KINDS_WITH_PAGES } from "#/doc/finishes/finishPages";
import { PageButton } from "#/ui/kit";

import { FinishTiles } from "./FinishTiles";
import { PageToRead } from "./PageToRead";

import styles from "./KindPage.module.css";

/** Every finish, each a link to its page (`/patterns/finishes`). */
export const FinishesPage = () => (
	<PageToRead name="Finishes">
		<div className={styles.column}>
			<header className={styles.intro}>
				<div className={styles.words}>
					<h1 className={styles.title}>Finishes</h1>

					<p className={styles.about}>
						What goes over a finished pattern: typed in characters, seen through glass, printed a
						little out of place. Any of them goes on any pattern, still or moving, and several can
						lie over each other.
					</p>
				</div>

				<PageButton to="/patterns/generator" variant="primary" size="lg">
					Open pattern generator
				</PageButton>
			</header>

			<FinishTiles kinds={FINISH_KINDS_WITH_PAGES} isLarge />
		</div>
	</PageToRead>
);
