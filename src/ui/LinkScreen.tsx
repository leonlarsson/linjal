import { goOnFromFailedLink, useLinkArrival } from "#/editor/linkArrival";

import { Button } from "./kit";

import styles from "./LinkScreen.module.css";

/**
 * While a shared link's document is read, before the editor shows it: that it's coming, how
 * long is left when it isn't there yet, or why it can't be opened, with Go to the editor.
 */
export const LinkScreen = () => {
	const secondsLeft = useLinkArrival((s) => s.secondsLeft);
	const failure = useLinkArrival((s) => s.failure);
	return (
		<main className={styles.page} data-link-screen="">
			{failure ? (
				<>
					<h1 className={styles.title}>This link doesn't open</h1>

					<p className={styles.text}>{failure}</p>

					<Button variant="primary" onClick={goOnFromFailedLink}>
						Go to the editor
					</Button>
				</>
			) : (
				<>
					<h1 className={styles.title}>Opening the shared document…</h1>

					{secondsLeft !== null && (
						<p className={styles.text}>
							{`Not here yet: a link shared moments ago can take up to a minute to reach everywhere. Trying again (${secondsLeft} s left).`}
						</p>
					)}
				</>
			)}
		</main>
	);
};
