import { goOnFromFailedLink, useLinkArrival } from "#/editor/linkArrival";

import { Button } from "./kit";

import styles from "./LinkScreen.module.css";

interface ILinkScreenProps {
	/** What the link holds: "document", "pattern". */
	noun: string;
	/** Seconds left to keep asking while it isn't there yet, or null. */
	secondsLeft: number | null;
	/** Why it can't be opened, or null while it's read. */
	failure: string | null;
	/** Where the button under a failure goes: "Go to the editor". */
	goOnLabel: string;
	onGoOn: () => void;
}

/**
 * While a share link's document or pattern is read, before it's shown: that it's coming, how
 * long is left when it isn't there yet, or why it can't be opened, with a way on.
 */
export const LinkScreen = ({ noun, secondsLeft, failure, goOnLabel, onGoOn }: ILinkScreenProps) => (
	<main className={styles.page} data-link-screen="">
		{failure ? (
			<>
				<h1 className={styles.title}>This link doesn't open</h1>

				<p className={styles.text}>{failure}</p>

				<Button variant="primary" onClick={onGoOn}>
					{goOnLabel}
				</Button>
			</>
		) : (
			<>
				<h1 className={styles.title}>{`Opening the shared ${noun}…`}</h1>

				{secondsLeft !== null && (
					<p className={styles.text}>
						{`Not here yet: a link shared moments ago can take up to a minute to reach everywhere. Trying again (${secondsLeft} s left).`}
					</p>
				)}
			</>
		)}
	</main>
);

/** The editor's: a shared document's link, as `editor/linkArrival.ts` reads it. */
export const DocumentLinkScreen = () => {
	const secondsLeft = useLinkArrival((s) => s.secondsLeft);
	const failure = useLinkArrival((s) => s.failure);
	return (
		<LinkScreen
			noun="document"
			secondsLeft={secondsLeft}
			failure={failure}
			goOnLabel="Go to the editor"
			onGoOn={goOnFromFailedLink}
		/>
	);
};
