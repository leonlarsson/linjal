import type { TCoralPiece } from "#/doc/patterns/coral/coralSchema";

import styles from "../PatternSettings.module.css";

/** Each piece, as a line drawing. */
const LINES: Record<TCoralPiece["kind"], string> = {
	circle: "M-0.42 0A0.42 0.42 0 1 0 0.42 0A0.42 0.42 0 1 0-0.42 0Z",
	ring: "M-0.46 0A0.46 0.46 0 1 0 0.46 0A0.46 0.46 0 1 0-0.46 0ZM-0.22 0A0.22 0.22 0 1 0 0.22 0A0.22 0.22 0 1 0-0.22 0Z",
	square: "M-0.38-0.38H0.38V0.38H-0.38Z",
	triangle: "M0-0.45L0.46 0.36H-0.46Z",
	star: "M0-0.48L0.13-0.15L0.47-0.14L0.2 0.08L0.29 0.41L0 0.22L-0.29 0.41L-0.2 0.08L-0.47-0.14L-0.13-0.15Z",
	heart:
		"M0 0.44C-0.7-0.02-0.42-0.45-0.18-0.42C-0.08-0.41 0-0.32 0-0.24C0-0.32 0.08-0.41 0.18-0.42C0.42-0.45 0.7-0.02 0 0.44Z",
	bar: "M-0.75-0.13H0.75V0.13H-0.75Z",
	stone: "M-0.6 0.3C-0.7-0.1-0.35-0.36 0-0.34C0.4-0.32 0.68-0.02 0.58 0.3Z",
};

/** A piece in its row of the list. */
export const CoralPieceSample = ({
	kind,
	colors,
}: {
	kind: TCoralPiece["kind"];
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
