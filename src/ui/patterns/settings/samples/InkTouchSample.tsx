import type { TInkTouchKind } from "#/doc/patterns/marbling/marblingSchema";

import styles from "../PatternSettings.module.css";

const LINES: Record<TInkTouchKind, string> = {
	swirl:
		"M14 8C14 6.5 16.5 6.6 16.5 8.4C16.5 11 12 11.2 11.5 8.2C11 4.6 16 3 18.6 5.4C21 7.8 20 11.5 17.5 13",
	stroke: "M5 8H19M16 5L19 8L16 11",
	comb: "M6 3H22M8 3V13M12 3V13M16 3V13M20 3V13",
	drop: "M14 2C16.5 5.5 18 7.6 18 9.8A4 4 0 0 1 10 9.8C10 7.6 11.5 5.5 14 2Z",
	bloom:
		"M14 8C12 5 13 2 14 2S16 5 14 8C17 6 20 7 20 8S17 10 14 8C16 11 15 14 14 14S12 11 14 8C11 10 8 9 8 8S11 6 14 8",
	ripple: "M4 5C7 2 10 2 13 5S20 8 24 5M4 11C7 8 10 8 13 11S20 14 24 11",
};

/** What's done to the ink, in its row of the list. */
export const InkTouchSample = ({ kind, colors }: { kind: TInkTouchKind; colors: string[] }) => (
	<span className={styles.hotspotChip} style={{ background: colors[0] }}>
		<svg className={styles.orbSample} viewBox="0 0 28 16" aria-hidden="true">
			<path
				d={LINES[kind]}
				fill="none"
				stroke={colors[1] ?? colors[0]}
				strokeWidth={1.3}
				strokeLinecap="round"
				strokeLinejoin="round"
			/>
		</svg>
	</span>
);
