import { Link } from "@tanstack/react-router";
import { useMemo } from "react";

import { PATTERN_KIND_PAGES } from "#/doc/patterns/kindPages";
import { patternKindOf } from "#/doc/patterns/kinds/kinds";
import type { TPatternKind } from "#/doc/patterns/kinds/kindTypes";
import { altOfExample } from "#/editor/examples/exampleWords";
import { pictureOfExample } from "#/editor/examples/patternExamples";
import { openingOfKind, otherKindsOf, showcaseOfKind } from "#/editor/patterns/kindShowcase";
import { topOfKind } from "#/editor/patterns/pageFiles";
import { PageButton } from "#/ui/kit";

import { generatorLinkTo } from "../generatorLink";

import { ExamplePicture } from "./ExamplePicture";
import { PageHero } from "./PageHero";
import { PageToRead } from "./PageToRead";
import { PictureLink, ShownTiles } from "./ShownTiles";

import styles from "./KindPage.module.css";

const KindTile = ({ kind, slug }: { kind: TPatternKind; slug: string }) => {
	const { example } = openingOfKind(kind);

	return (
		<Link
			to="/patterns/$kind"
			params={{ kind: slug }}
			className={styles.tile}
			aria-label={patternKindOf(kind).name}
			draggable={false}
		>
			<ExamplePicture
				example={example}
				hasMark={false}
				alt={altOfExample({ ...example, colors: example.settings.colors })}
			/>

			<span className={styles.kindName}>{patternKindOf(kind).name}</span>
		</Link>
	);
};

/**
 * The page about one kind of pattern (`/patterns/weave`).
 * Its words and links are there without scripts.
 * So are its pictures, which are files: a pattern is drawn only once something is played.
 */
export const KindPage = ({ kind }: { kind: TPatternKind }) => {
	const { name } = patternKindOf(kind);
	const opening = openingOfKind(kind);
	const link = useMemo(
		() => generatorLinkTo(pictureOfExample(opening.example), opening.opensAt),
		[kind],
	);
	const shown = useMemo(() => showcaseOfKind(kind), [kind]);
	const { example } = opening;

	return (
		<PageToRead name={name}>
			<PageHero
				shown={opening}
				fileOf={(width) => topOfKind(kind, width)}
				alt={altOfExample({ ...example, colors: example.settings.colors })}
			>
				{(picture) => (
					<PictureLink
						link={link}
						example={example}
						className={styles.heroLink}
						aria-label={example.name}
					>
						{picture}
					</PictureLink>
				)}
			</PageHero>

			<div className={styles.column}>
				<header className={styles.intro}>
					<div className={styles.words}>
						<h1 className={styles.title}>{name}</h1>

						{PATTERN_KIND_PAGES[kind].paragraphs.map((words) => (
							<p key={words} className={styles.about}>
								{words}
							</p>
						))}
					</div>

					<PageButton to={link.to} hash={link.hash} state={link.state} variant="primary" size="lg">
						Make your own
					</PageButton>
				</header>

				<section aria-label={`${name} patterns to start from`}>
					<ShownTiles shown={shown} />
				</section>

				<nav className={styles.others} aria-labelledby="other-kinds">
					<div className={styles.othersHead}>
						<h2 id="other-kinds" className={styles.heading}>
							Other kinds
						</h2>

						<PageButton to="/patterns/generator">Open pattern generator</PageButton>
					</div>

					<div className={styles.kinds}>
						{otherKindsOf(kind).map((one) => (
							<KindTile key={one.kind} kind={one.kind} slug={one.slug} />
						))}
					</div>
				</nav>
			</div>
		</PageToRead>
	);
};
