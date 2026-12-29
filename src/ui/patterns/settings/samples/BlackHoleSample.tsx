import type { THole } from "#/doc/patterns/blackHole/blackHoleSchema";
import { degToRad } from "#/lib/math";

import styles from "../PatternSettings.module.css";

/** A black hole's dark and its disk, as tilted and turned as it is. */
export const BlackHoleSample = ({
	tilt,
	turn,
	light,
	colors,
}: Pick<THole, "tilt" | "turn" | "light"> & { colors: string[] }) => {
	const high = 9 * Math.max(Math.abs(Math.cos(degToRad(tilt))), 0.12);
	const color = colors[colors.length - 1];

	return (
		<span className={styles.hotspotChip} style={{ background: colors[0] }}>
			<svg className={styles.orbSample} viewBox="0 0 28 16" aria-hidden="true">
				<circle cx={14} cy={8} r={4} fill="none" stroke={color} strokeWidth={1} />

				{light > 0 && (
					<ellipse
						cx={14}
						cy={8}
						rx={9}
						ry={high}
						fill="none"
						stroke={color}
						strokeWidth={2}
						transform={`rotate(${turn} 14 8)`}
					/>
				)}
			</svg>
		</span>
	);
};
