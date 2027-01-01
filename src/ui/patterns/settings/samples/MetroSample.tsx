import styles from "../PatternSettings.module.css";

const PATHS = {
	hub: "M-1.05 0.25H-0.3L0.3-0.25H1.05",
	line: "M-1.05 0.25H-0.3L0.3-0.25H1.05",
	river: "M-1.05-0.25H-0.4L0.1 0.2H1.05",
};

interface IMetroSampleProps {
	what: keyof typeof PATHS;
	colors: string[];
	color?: string | null;
}

/** A hub, a line or a river of a Metro in its row of the list. */
export const MetroSample = ({ what, colors, color }: IMetroSampleProps) => (
	<span className={styles.hotspotChip} style={{ background: colors[0] }}>
		<svg className={styles.orbSample} viewBox="-1.05 -0.6 2.1 1.2" aria-hidden="true">
			<path
				d={PATHS[what]}
				fill="none"
				stroke={what === "river" ? "#6fb3dc" : (color ?? colors[1] ?? colors[0])}
				strokeWidth={what === "river" ? 0.34 : 0.18}
				strokeLinejoin="round"
			/>

			{what === "hub" && (
				<circle r={0.28} fill={colors[0]} stroke={colors[1] ?? colors[0]} strokeWidth={0.13} />
			)}
		</svg>
	</span>
);
