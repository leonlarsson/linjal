import type { TLightBubble } from "#/doc/patternLightFroth";

import styles from "./PatternSettings.module.css";

/** A bubble in its row of the list: its rim in the pattern's colors, large or small as it is. */
export const LightBubbleSample = ({
	bubble,
	colors,
}: {
	bubble: TLightBubble;
	colors: string[];
}) => {
	const radius = 0.16 + 0.34 * Math.min(bubble.size, 1);
	const lights = colors.length > 1 ? colors.slice(1) : colors;
	return (
		<span className={styles.hotspotChip} style={{ background: colors[0] }}>
			<svg className={styles.orbSample} viewBox="-1.05 -0.6 2.1 1.2" aria-hidden="true">
				{lights.map((color, i) => (
					<circle
						key={`${color} ${i.toString()}`}
						r={radius - 0.05 * i}
						fill="none"
						stroke={color}
						strokeWidth={0.07}
						strokeOpacity={0.8}
					/>
				))}
			</svg>
		</span>
	);
};
