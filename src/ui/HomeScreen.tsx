import { useState } from "react";

import { APP_NAME, APP_TAGLINE } from "#/lib/app";

import { Button } from "./kit";
import { NamesFeature } from "./NamesFeature";
import { FIRST_SIZE, StartOptions, startBlank } from "./NewDialog";
import { PatternsFeature } from "./PatternsFeature";
import { SupportLink } from "./SupportLink";

import styles from "./HomeScreen.module.css";

/**
 * The start page: what the editor shows when no document is open (a first visit, the open
 * document deleted, File → Close). The same ways to start as File → New, as a page.
 */
export const HomeScreen = () => {
	const [size, setSize] = useState(FIRST_SIZE);
	return (
		<main className={styles.home} data-home>
			<div className={styles.column}>
				<header className={styles.intro}>
					<div className={styles.name}>
						<h1 className={styles.title}>{APP_NAME}</h1>

						<p className={styles.tagline}>{APP_TAGLINE}</p>
					</div>

					{/* The maker's own corner: free, no ads, who makes it, and where to support it. */}
					<div className={styles.thanks}>
						<p
							className={styles.thanksLine}
						>{`${APP_NAME} is free, has no ads, and is made by one developer.`}</p>

						<SupportLink />
					</div>
				</header>

				<PatternsFeature />

				<NamesFeature />

				<StartOptions
					size={size}
					onSizeChange={setSize}
					isShown
					isPage
					onPick={() => {}}
					create={
						<div className={styles.create}>
							<Button variant="primary" onClick={() => startBlank(size)}>
								{`Create ${size.width} × ${size.height}`}
							</Button>
						</div>
					}
				/>
			</div>
		</main>
	);
};
