import styles from "../PatternSettings.module.css";

const ROWS = ["  :+o  ", " -*#%= ", " :o@#+ ", "  -*:  "];

/** A scene in its row of the list: a small ball of characters, larger or smaller as it is. */
export const AsciiSceneSample = ({ size, colors }: { size: number; colors: string[] }) => {
	const fontSize = 0.18 + 0.16 * Math.min(size, 1);

	return (
		<span className={styles.hotspotChip} style={{ background: colors[0] }}>
			<svg className={styles.orbSample} viewBox="-1.05 -0.6 2.1 1.2" aria-hidden="true">
				{ROWS.map((row, i) => (
					<text
						key={row}
						y={(i - 1.1) * fontSize * 0.95}
						fill={colors[1 + (i % Math.max(colors.length - 1, 1))] ?? colors[0]}
						fontSize={fontSize}
						fontFamily="monospace"
						textAnchor="middle"
						xmlSpace="preserve"
					>
						{row}
					</text>
				))}
			</svg>
		</span>
	);
};
