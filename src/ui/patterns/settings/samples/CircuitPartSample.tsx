import type { TCircuitPart } from "#/doc/patterns/circuitBoard/circuitSchema";

import styles from "../PatternSettings.module.css";

/** Each part, as a line drawing. */
const LINES: Record<TCircuitPart["kind"], string> = {
	chip: "M-0.42-0.3H0.42V0.3H-0.42ZM-0.25-0.3V-0.52M0.05-0.3V-0.52M-0.25 0.3V0.52M0.05 0.3V0.52",
	round: "M-0.4 0A0.4 0.4 0 1 0 0.4 0A0.4 0.4 0 1 0-0.4 0ZM0.4 0H0.65M-0.4 0H-0.65",
	strip: "M-0.7-0.14H0.7V0.14H-0.7ZM-0.45 0.14V0.4M-0.15 0.14V0.4M0.15 0.14V0.4M0.45 0.14V0.4",
	hole: "M-0.46 0A0.46 0.46 0 1 0 0.46 0A0.46 0.46 0 1 0-0.46 0ZM-0.2 0A0.2 0.2 0 1 0 0.2 0A0.2 0.2 0 1 0-0.2 0Z",
	bare: "M-0.5-0.35H-0.2M0.2-0.35H0.5M-0.5 0.35H-0.2M0.2 0.35H0.5M-0.5-0.35V-0.12M-0.5 0.12V0.35M0.5-0.35V-0.12M0.5 0.12V0.35",
};

/** A part in its row of the list. */
export const CircuitPartSample = ({
	kind,
	colors,
}: {
	kind: TCircuitPart["kind"];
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
