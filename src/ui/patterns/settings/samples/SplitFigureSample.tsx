import { DEFAULT_PATTERN } from "#/doc/patterns/defaults";
import { sketchOfFigure } from "#/doc/patterns/splitColor/splitColor";
import type { TSplitKind } from "#/doc/patterns/splitColor/splitFigures";

import styles from "../PatternSettings.module.css";

const UNIT = { minX: 0, minY: 0, maxX: 1, maxY: 1 };

/** A figure in its row, drawn as the pattern draws it, on the pattern's ground. */
export const SplitFigureSample = ({ figure, colors }: { figure: TSplitKind; colors: string[] }) => (
	<span className={styles.hotspotChip} style={{ background: colors[0] }}>
		<svg className={styles.orbSample} viewBox="-1.05 -0.6 2.1 1.2" aria-hidden="true">
			<path
				d={sketchOfFigure({ ...DEFAULT_PATTERN, box: UNIT }, figure)}
				fill="none"
				stroke={colors[1] ?? colors[0]}
				strokeWidth={0.05}
			/>
		</svg>
	</span>
);
