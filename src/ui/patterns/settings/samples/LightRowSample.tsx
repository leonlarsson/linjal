import { sketchOfRow } from "#/doc/patterns/lightBars/lightBars";
import type { TLightRow } from "#/doc/patterns/lightBars/lightLook";

import styles from "../PatternSettings.module.css";

/** A row of light in its row of the list: a few of its copies, in the pattern's colors. */
export const LightRowSample = ({ row, colors }: { row: TLightRow; colors: string[] }) => {
	const copies = sketchOfRow(row);

	return (
		<span className={styles.hotspotChip} style={{ background: colors[0] }}>
			<svg className={styles.orbSample} viewBox="-1.05 -0.6 2.1 1.2" aria-hidden="true">
				{copies.map((d, i) => (
					<path
						key={d}
						d={d}
						fill={colors[1 + (i % Math.max(colors.length - 1, 1))] ?? colors[0]}
						fillOpacity={0.6}
						fillRule="evenodd"
					/>
				))}
			</svg>
		</span>
	);
};
