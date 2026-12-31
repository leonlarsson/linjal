import { markColorsOf, rampOf } from "#/doc/patterns/shared/shares";

import styles from "../PatternSettings.module.css";

const PETALS = [0, 60, 120, 180, 240, 300];

/** A bloom in its row of the list, in the color its middle has. */
export const BloomSample = ({ colorShift, colors }: { colorShift: number; colors: string[] }) => (
	<span className={styles.hotspotChip} style={{ background: colors[0] }}>
		<svg className={styles.orbSample} viewBox="-1.05 -0.6 2.1 1.2" aria-hidden="true">
			<g fill={rampOf(markColorsOf(colors), Math.abs(colorShift))}>
				{PETALS.map((turn) => (
					<ellipse key={turn} cx={0.3} rx={0.22} ry={0.13} transform={`rotate(${turn})`} />
				))}
			</g>
		</svg>
	</span>
);
