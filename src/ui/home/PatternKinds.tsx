import { PATTERN_KINDS, patternKindOf } from "#/doc/patterns";
import { openPatternPage } from "#/editor/persistence";
import { pictureOfKind, SHOWN_KINDS } from "#/editor/startPatterns";

import { Button } from "../kit";

import { PatternLink } from "./PatternLink";

import styles from "./Shelf.module.css";

const PICTURES = import.meta.glob<string>("./pictures/kinds/*.webp", {
	eager: true,
	import: "default",
});

/** The pattern generator by itself: what it is, a way in, and kinds to press. */
export const PatternKinds = () => (
	<section className={styles.section} aria-label="Pattern generator">
		<div className={styles.head}>
			<h2 className={styles.title}>Pattern generator</h2>

			<p className={styles.about}>
				{`${PATTERN_KINDS.length} kinds, each to change and set in motion. Save as PNG, SVG, GIF or video, or open in the editor.`}
			</p>

			<div className={styles.open}>
				<Button variant="primary" onClick={() => void openPatternPage()}>
					Open pattern generator
				</Button>
			</div>
		</div>

		<ul className={styles.kinds}>
			{SHOWN_KINDS.map((shown) => (
				<li key={`${shown.kind}-${shown.seed}`}>
					<PatternLink className={styles.tile} picture={() => pictureOfKind(shown)}>
						<span className={styles.kindPicture}>
							<img
								src={PICTURES[`./pictures/kinds/${shown.kind}-${shown.seed}.webp`]}
								width={720}
								height={450}
								alt=""
								loading="lazy"
								decoding="async"
								draggable={false}
							/>
						</span>

						<span className={styles.name}>{patternKindOf(shown.kind).name}</span>
					</PatternLink>
				</li>
			))}
		</ul>
	</section>
);
