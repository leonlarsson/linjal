import { useRef, useState } from "react";

import { PATTERN_KINDS } from "#/doc/patterns/kinds/kinds";
import { altOfExample } from "#/editor/examples/exampleWords";
import {
	type IPatternExample,
	PATTERN_EXAMPLES,
	pictureOfExample,
} from "#/editor/examples/patternExamples";
import { tileOfExample } from "#/editor/patterns/pageFiles";
import { nextToShow, showThese } from "#/editor/patterns/startPatterns";

import { Icon, Tooltip } from "../kit";

import { PatternLink } from "./PatternLink";

import styles from "./Halves.module.css";

/** Made for this page (`scripts/bake-start-page.mjs`), each named by its example. */
const LARGE = import.meta.glob<string>("./pictures/patterns/*.webp", {
	eager: true,
	import: "default",
});

/** Which files an example's picture is in, the browser taking the one that fits. */
const filesOf = (example: IPatternExample) => ({
	// Before the file itself, or the browser would begin on that one.
	sizes: "(max-width: 760px) 50vw, 30vw",
	srcSet: `${tileOfExample(example)} 560w, ${LARGE[`./pictures/patterns/${example.id}.webp`]} 1280w`,
	src: tileOfExample(example),
});

/** Has their pictures at hand, so the four change at once and never by way of nothing. */
const fetched = (examples: IPatternExample[]) =>
	Promise.allSettled(
		examples.map((example) => {
			const { sizes, srcSet, src } = filesOf(example);

			return Object.assign(new Image(), { sizes, srcset: srcSet, src }).decode();
		}),
	);

const PatternPicture = ({ example }: { example: IPatternExample }) => (
	<PatternLink
		className={styles.picture}
		label={`Open ${example.kindName} in pattern generator`}
		picture={() => pictureOfExample(example)}
	>
		{/* Drawn with the rest of the page: it's at hand by then, and one after another would flicker. */}
		<img
			{...filesOf(example)}
			alt={altOfExample({ ...example, colors: example.settings.colors })}
			decoding="sync"
			draggable={false}
		/>

		<span className={styles.tag}>{example.kindName}</span>
	</PatternLink>
);

/** What the generator makes: four patterns, each opening as the very one it is, and four others at a press. */
export const PatternsHalf = ({ examples }: { examples: IPatternExample[] }) => {
	const [shown, setShown] = useState(examples);
	const next = useRef<{ examples: IPatternExample[]; isFetched: Promise<unknown> } | null>(null);
	const isBusy = useRef(false);
	/** The next four, on their way from when the button is pointed at. */
	const prepare = () => {
		if (!next.current) {
			const others = nextToShow(PATTERN_EXAMPLES);
			next.current = { examples: others, isFetched: fetched(others) };
		}

		return next.current;
	};

	const randomize = async () => {
		if (isBusy.current) {
			return;
		}

		isBusy.current = true;
		const others = prepare();
		await others.isFetched;
		showThese(others.examples);
		setShown(others.examples);
		next.current = null;
		isBusy.current = false;
		// Whoever presses once is likely to press again.
		prepare();
	};

	return (
		<section className={styles.half} data-half="patterns" aria-label="Patterns">
			<div className={styles.four}>
				{shown.map((example) => (
					<PatternPicture key={example.id} example={example} />
				))}
			</div>

			<div className={styles.words}>
				<div className={styles.nameRow}>
					<h1 className={styles.name}>
						<PatternLink className={styles.nameLink}>Patterns</PatternLink>
					</h1>

					<Tooltip label="Randomize">
						<button
							type="button"
							className={styles.randomize}
							aria-label="Randomize"
							onPointerEnter={prepare}
							onFocus={prepare}
							onClick={() => void randomize()}
						>
							<Icon name="dice" size={22} />
						</button>
					</Tooltip>
				</div>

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
};
