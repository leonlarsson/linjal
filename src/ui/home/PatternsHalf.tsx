import { PATTERN_KINDS, patternKindOf } from "#/doc/patterns/kinds/kinds";
import type { TPatternKind } from "#/doc/patterns/kinds/kindTypes";
import { pictureOfExample } from "#/editor/examples/patternExamples";
import { openingOfKind } from "#/editor/patterns/kindShowcase";
import { TOP_WIDTHS, topOfKind } from "#/editor/patterns/pageFiles";

import { PatternLink } from "./PatternLink";

import styles from "./Halves.module.css";

const [LARGE, SMALL] = TOP_WIDTHS;

const PatternPicture = ({ kind }: { kind: TPatternKind }) => {
	const { name } = patternKindOf(kind);
	const { example, focus = [0.5, 0.5] } = openingOfKind(kind);

	return (
		<PatternLink
			className={styles.picture}
			label={`Open ${name} in pattern generator`}
			picture={() => pictureOfExample(example)}
		>
			<img
				src={topOfKind(kind, SMALL)}
				srcSet={`${topOfKind(kind, SMALL)} ${SMALL}w, ${topOfKind(kind, LARGE)} ${LARGE}w`}
				sizes="(max-width: 760px) 50vw, 30vw"
				alt=""
				decoding="async"
				draggable={false}
				style={{ objectPosition: focus.map((share) => `${share * 100}%`).join(" ") }}
			/>

			<span className={styles.tag}>{name}</span>
		</PatternLink>
	);
};

/** What the generator makes: four patterns, each opening as the very one it is. */
export const PatternsHalf = ({ kinds }: { kinds: TPatternKind[] }) => (
	<section className={styles.half} data-half="patterns" aria-label="Patterns">
		<div className={styles.four}>
			{kinds.map((kind) => (
				<PatternPicture key={kind} kind={kind} />
			))}
		</div>

		<div className={styles.words}>
			<h1 className={styles.name}>Patterns</h1>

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
