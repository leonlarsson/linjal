import { PATTERN_KINDS } from "#/doc/patterns";

import { Icon } from "../kit";

import { PatternLink } from "./PatternLink";

import styles from "./GeneratorSign.module.css";

/** A tile with words only, among the patterns, and filled by them: the way in to all of them. */
export const GeneratorSign = () => (
	<PatternLink className={styles.sign}>
		<span className={styles.name}>Pattern generator</span>

		<span className={styles.arrow}>
			<Icon name="chevronRight" size={28} />
		</span>

		<span className={styles.about}>
			{`An infinite art machine: ${PATTERN_KINDS.length} kinds of pattern, each yours to change, set in motion and save`}
		</span>
	</PatternLink>
);
