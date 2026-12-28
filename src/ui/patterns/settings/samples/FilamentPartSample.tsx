import type { TFilamentPart } from "#/doc/patterns/filaments/filamentsSchema";

import styles from "../PatternSettings.module.css";

const PATHS: Record<TFilamentPart["kind"], string> = {
	sweep: "M4 14C8 6 14 3 24 3M4 14C9 8 15 6 24 7M4 14C10 11 16 10 24 11",
	rings: "M14 2a6 6 0 1 0 0 12a6 6 0 1 0 0 -12M14 5a3 3 0 1 0 0 6a3 3 0 1 0 0 -6",
	beam: "M4 8L24 2V14ZM10 6V10M15 5V11M20 3V13",
	slab: "M4 3H18M4 6H24M4 9H15M4 12H21",
	curtain: "M5 3V10M8 2V12M11 3V13M14 2V11M17 3V10M20 2V12M23 3V13",
	strings: "M3 8Q8.5 0 14 8T25 8M3 8Q8.5 16 14 8T25 8M3 8H25",
	knot: "M4 4C10 4 18 12 24 12S18 4 14 8S10 12 4 12S0 4 4 4",
	signal: "M2 8H6L8 5L11 12L14 2L17 13L20 6L22 8H26",
	magnet: "M14 8C8 0 3 4 14 8C3 12 8 16 14 8C20 0 25 4 14 8C25 12 20 16 14 8",
	loops: "M4 14C4 0 24 0 24 14M8 14C8 5 20 5 20 14M11 14C11 9 17 9 17 14",
	globe: "M14 2a6 6 0 1 0 0 12a6 6 0 1 0 0 -12M14 2C10 5 10 11 14 14C18 11 18 5 14 2M8 8H20",
	streaks: "M17 8H26M11 8H3M15 5L19 1M13 11L9 15M16 10L22 14M12 6L6 2",
	orbit: "M3 10C3 4 25 2 25 6S3 16 3 10M20 3H22",
};

/** A part's picture in its row, on the pattern's ground, in the color it starts in. */
export const FilamentPartSample = ({
	kind,
	colorNumber,
	colors,
}: Pick<TFilamentPart, "kind" | "colorNumber"> & { colors: string[] }) => (
	<span className={styles.hotspotChip} style={{ background: colors[0] }}>
		<svg className={styles.orbSample} viewBox="0 0 28 16" aria-hidden="true">
			<path d={PATHS[kind]} fill="none" stroke={colors[(colorNumber - 1) % colors.length]} />
		</svg>
	</span>
);
