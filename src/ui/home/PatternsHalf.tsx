import { PATTERN_KINDS } from "#/doc/patterns/kinds/kinds";
import { type IPatternExample, pictureOfExample } from "#/editor/examples/patternExamples";
import { tileOfExample } from "#/editor/patterns/pageFiles";

import { PatternLink } from "./PatternLink";

import styles from "./Halves.module.css";

/** Made for this page (`scripts/bake-start-page.mjs`), each named by its example. */
const LARGE = import.meta.glob<string>("./pictures/patterns/*.webp", {
	eager: true,
	import: "default",
});

const PatternPicture = ({ example }: { example: IPatternExample }) => (
	<PatternLink
		className={styles.picture}
		label={`Open ${example.kindName} in pattern generator`}
		picture={() => pictureOfExample(example)}
	>
		<img
			src={tileOfExample(example)}
			srcSet={`${tileOfExample(example)} 560w, ${LARGE[`./pictures/patterns/${example.id}.webp`]} 1280w`}
			sizes="(max-width: 760px) 50vw, 30vw"
			alt=""
			decoding="async"
			draggable={false}
		/>

		<span className={styles.tag}>{example.kindName}</span>
	</PatternLink>
);

/** What the generator makes: four patterns, each opening as the very one it is. */
export const PatternsHalf = ({ examples }: { examples: IPatternExample[] }) => (
	<section className={styles.half} data-half="patterns" aria-label="Patterns">
		<div className={styles.four}>
			{examples.map((example) => (
				<PatternPicture key={example.id} example={example} />
			))}
		</div>

		<div className={styles.words}>
			<h1 className={styles.name}>
				<PatternLink className={styles.nameLink}>Patterns</PatternLink>
			</h1>

			<p className={styles.about}>
				{`${PATTERN_KINDS.length} kinds, each yours to change, set in motion and save.`}
			</p>

			<div className={styles.acts}>
				<PatternLink to="/patterns/generator" className={styles.main}>
					Make a pattern
				</PatternLink>

				<PatternLink className={styles.other}>See them all</PatternLink>
			</div>
		</div>
	</section>
);
