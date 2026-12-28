import type { TMapPiece } from "#/doc/patterns/map/mapSchema";

import styles from "../PatternSettings.module.css";

/** Each thing put on a map, as a line drawing. */
const LINES: Record<TMapPiece["kind"], string> = {
	hill: "M-0.7 0.35C-0.4 0.3-0.3-0.35 0-0.35C0.3-0.35 0.4 0.3 0.7 0.35",
	volcano: "M-0.7 0.38L-0.2-0.32H0.2L0.7 0.38M-0.2-0.32L0-0.14L0.2-0.32",
	crater: "M-0.6 0A0.6 0.36 0 1 0 0.6 0A0.6 0.36 0 1 0-0.6 0ZM-0.32 0.06A0.32 0.16 0 0 1 0.32 0.06",
	town: "M-0.6 0.36V-0.05H-0.15V0.36M-0.15 0.1V-0.4H0.25V0.36M0.25 0.05H0.6V0.36M-0.7 0.36H0.7",
	airfield: "M-0.36 0A0.36 0.36 0 1 0 0.36 0A0.36 0.36 0 1 0-0.36 0ZM-0.5 0.3L0.5-0.3",
	flag: "M-0.25 0.42V-0.42L0.4-0.2L-0.25 0.04",
	cross: "M-0.34-0.34L0.34 0.34M-0.34 0.34L0.34-0.34",
	target:
		"M-0.28 0A0.28 0.28 0 1 0 0.28 0A0.28 0.28 0 1 0-0.28 0ZM0-0.46V-0.14M0 0.46V0.14M-0.46 0H-0.14M0.46 0H0.14",
	zone: "M-0.6-0.15L0.05-0.42L0.6-0.05L0.35 0.38L-0.4 0.34Z",
	compass: "M0-0.48L0.12-0.12L0.48 0L0.12 0.12L0 0.48L-0.12 0.12L-0.48 0L-0.12-0.12Z",
};

/** One in its row of the list. */
export const MapPieceSample = ({ kind, colors }: { kind: TMapPiece["kind"]; colors: string[] }) => (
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
