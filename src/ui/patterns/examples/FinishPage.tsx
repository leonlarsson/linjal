import { useMemo } from "react";

import {
	FINISH_KINDS_WITH_PAGES,
	FINISH_PAGES,
	FINISHES_ADDRESS,
} from "#/doc/finishes/finishPages";
import type { TFinishKind } from "#/doc/finishes/finishSchema";
import { finishNameOf } from "#/doc/finishes/finishSettings";
import { pictureOfExample } from "#/editor/examples/patternExamples";
import {
	altOfFinished,
	finishedExamplesOf,
	showcaseOfFinish,
} from "#/editor/patterns/finishShowcase";
import { topOfFinish } from "#/editor/patterns/pageFiles";
import { PageButton } from "#/ui/kit";

import { generatorLinkTo } from "../generatorLink";

import { FinishTiles } from "./FinishTiles";
import { PageHero } from "./PageHero";
import { PageToRead } from "./PageToRead";
import { PictureLink, ShownTiles } from "./ShownTiles";

import styles from "./KindPage.module.css";

/** The page about one finish (`/patterns/finishes/ascii`), made as a kind's page is. */
export const FinishPage = ({ kind }: { kind: TFinishKind }) => {
	const name = finishNameOf({ kind });
	const [opening] = useMemo(() => finishedExamplesOf(kind), [kind]);
	const shown = useMemo(() => showcaseOfFinish(kind), [kind]);
	const link = useMemo(
		() => generatorLinkTo(pictureOfExample(opening.example), opening.opensAt),
		[opening],
	);

	return (
		<PageToRead name={name}>
			<PageHero
				shown={opening}
				fileOf={(width) => topOfFinish(kind, width)}
				alt={altOfFinished(kind, opening)}
			>
				{(picture) => (
					<PictureLink
						link={link}
						className={styles.heroLink}
						aria-label={`Make your own from ${opening.example.name}`}
					>
						{picture}
					</PictureLink>
				)}
			</PageHero>

			<div className={styles.column}>
				<header className={styles.intro}>
					<div className={styles.words}>
						<h1 className={styles.title}>{name}</h1>

						<p className={styles.about}>{FINISH_PAGES[kind].about}</p>
					</div>

					<PageButton to={link.to} hash={link.hash} state={link.state} variant="primary" size="lg">
						Make your own
					</PageButton>
				</header>

				<section aria-label={`Patterns with the ${name} finish`}>
					<ShownTiles shown={shown} />
				</section>

				<nav className={styles.others} aria-labelledby="other-finishes">
					<div className={styles.othersHead}>
						<h2 id="other-finishes" className={styles.heading}>
							Other finishes
						</h2>

						<PageButton to={FINISHES_ADDRESS}>All finishes</PageButton>
					</div>

					<FinishTiles kinds={FINISH_KINDS_WITH_PAGES.filter((one) => one !== kind)} />
				</nav>
			</div>
		</PageToRead>
	);
};
