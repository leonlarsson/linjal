import type { TCarvedPillar } from "#/doc/patterns/carved/carvedSchema";

import styles from "../PatternSettings.module.css";

const TOPS: Record<TCarvedPillar["kind"], string> = {
	round: "M9 5a5 3 0 1 0 10 0a5 3 0 1 0 -10 0",
	square: "M9 3H19V7H9Z",
	triangle: "M14 1L20 7H8Z",
	star: "M14 1L15.5 4H20L16.5 6L18 9L14 7L10 9L11.5 6L8 4H12.5Z",
	heart: "M14 9L8.5 4A2.6 2.6 0 0 1 14 3A2.6 2.6 0 0 1 19.5 4Z",
	ring: "M9 5a5 3 0 1 0 10 0a5 3 0 1 0 -10 0M12 5a2 1.2 0 1 0 4 0a2 1.2 0 1 0 -4 0",
	cross: "M12 1H16V3.5H20V6.5H16V9H12V6.5H8V3.5H12Z",
	drop: "M14 0C15 4 18 4 18 6A4 3 0 0 1 10 6C10 4 13 4 14 0Z",
};

/** A pillar's top over its shade, on the pattern's ground, in its own color. */
export const CarvedPillarSample = ({
	kind,
	colorNumber,
	colors,
}: Pick<TCarvedPillar, "kind" | "colorNumber"> & { colors: string[] }) => {
	const color = colors[(colorNumber - 1) % colors.length];

	return (
		<span className={styles.hotspotChip} style={{ background: colors[0] }}>
			<svg className={styles.orbSample} viewBox="0 0 28 16" aria-hidden="true">
				<path d={TOPS[kind]} transform="translate(0 6)" fill={color} opacity={0.5} />

				<path d={TOPS[kind]} fill={color} fillRule="evenodd" />
			</svg>
		</span>
	);
};
