import type { TTuringPlace } from "#/doc/patterns/turing/turingSchema";

import styles from "../PatternSettings.module.css";

/** What each place does, as a line: more, less, wide ridges, fine ones or rings. */
const LINES: Record<TTuringPlace["kind"], string> = {
	ink: "M-0.5 0H0.5M0-0.5V0.5",
	bare: "M-0.5 0H0.5",
	coarse:
		"M-0.6-0.2C-0.3-0.5-0.2 0.1 0.1-0.2S0.5-0.1 0.6-0.3M-0.6 0.35C-0.3 0.05-0.2 0.65 0.1 0.35S0.5 0.45 0.6 0.25",
	fine: "M-0.5-0.4H0.5M-0.5-0.13H0.2M-0.2 0.13H0.5M-0.5 0.4H0.5",
	whorl:
		"M-0.46 0A0.46 0.46 0 1 0 0.46 0A0.46 0.46 0 1 0-0.46 0ZM-0.2 0A0.2 0.2 0 1 0 0.2 0A0.2 0.2 0 1 0-0.2 0Z",
};

/** A place in its row of the list. */
export const TuringPlaceSample = ({
	kind,
	colors,
}: {
	kind: TTuringPlace["kind"];
	colors: string[];
}) => (
	<span className={styles.hotspotChip} style={{ background: colors[0] }}>
		<svg className={styles.orbSample} viewBox="-1.05 -0.6 2.1 1.2" aria-hidden="true">
			<path
				d={LINES[kind]}
				fill="none"
				stroke={colors[1] ?? colors[0]}
				strokeWidth={0.12}
				strokeLinecap="round"
				strokeLinejoin="round"
			/>
		</svg>
	</span>
);
