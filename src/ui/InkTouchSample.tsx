import type { TInkTouch } from "#/doc/schema";

import styles from "./PatternSettings.module.css";

/** What each touch does, as a line: a curl, a stroke, rings, petals or waves. */
const LINES: Record<TInkTouch["kind"], string> = {
	swirl:
		"M0.02 0.04C0.12-0.06 0.24 0.12 0.06 0.2C-0.18 0.28-0.32-0.06-0.08-0.24C0.2-0.42 0.5-0.1 0.4 0.24",
	stroke: "M-0.6 0H0.5M0.28-0.22L0.52 0L0.28 0.22",
	drop: "M-0.42 0A0.42 0.42 0 1 0 0.42 0A0.42 0.42 0 1 0-0.42 0ZM-0.2 0A0.2 0.2 0 1 0 0.2 0A0.2 0.2 0 1 0-0.2 0Z",
	bloom:
		"M0 0C-0.24-0.2-0.16-0.44 0-0.46C0.16-0.44 0.24-0.2 0 0C0.26-0.2 0.46-0.1 0.44 0.06C0.36 0.22 0.16 0.2 0 0C0.16 0.26 0.1 0.44-0.02 0.44C-0.16 0.4-0.16 0.2 0 0C-0.2 0.2-0.4 0.2-0.46 0.04C-0.44-0.12-0.24-0.18 0 0Z",
	ripple: "M-0.7 0.05C-0.55-0.25-0.4-0.25-0.25 0.05S0.05 0.35 0.2 0.05S0.55-0.25 0.7 0.05",
};

/** A touch in its row of the list. */
export const InkTouchSample = ({ kind, colors }: { kind: TInkTouch["kind"]; colors: string[] }) => (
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
