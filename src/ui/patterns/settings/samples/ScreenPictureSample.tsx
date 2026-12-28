import type { TScanlinesPicture } from "#/doc/patterns/scanlines/scanlinePictures";

import styles from "../PatternSettings.module.css";

const DISC = "M14 2A6 6 0 1 1 14 14A6 6 0 1 1 14 2Z";

/** What each picture on a screen looks like, small: areas filled, or lines. */
const PATHS: Record<TScanlinesPicture["picture"], { path: string; isLine?: boolean }> = {
	sun: { path: "M8.1 7A6 6 0 0 1 19.9 7ZM8 8.5H20L19.6 10H8.4ZM9.4 12H18.6A6 6 0 0 1 9.4 12Z" },
	moon: { path: "M16 2A6 6 0 1 0 19.5 11A5 5 0 0 1 16 2Z" },
	ball: { path: DISC },
	ring: { path: `${DISC}M14 4.5A3.5 3.5 0 1 0 14 11.5A3.5 3.5 0 1 0 14 4.5Z` },
	globe: { path: `${DISC}M8 8H20M14 2C10 5 10 11 14 14M14 2C18 5 18 11 14 14`, isLine: true },
	cross: { path: "M12 2H16V6H20V10H16V14H12V10H8V6H12Z" },
	polygon: { path: "M14 2L21 14H7ZM14 6.5L11 12H17Z" },
	star: { path: "M14 1.5L16 6H21L17 9.2L18.4 14L14 11.2L9.6 14L11 9.2L7 6H12Z" },
	heart: {
		path: "M14 14C5 9 7 2.5 11 2.5C13 2.5 14 4.5 14 5C14 4.5 15 2.5 17 2.5C21 2.5 23 9 14 14Z",
	},
	letter: { path: "M8 14L12.5 2H15.5L20 14H17L16 11H12L11 14ZM12.8 8.6H15.2L14 5Z" },
	spiral: { path: "M14 8A1.5 1.5 0 0 1 17 8A3.5 3.5 0 0 1 10 8A5 5 0 0 1 20 8", isLine: true },
	tunnel: { path: "M3 2H25V14H3ZM8 4.5H20V11.5H8ZM12 6.8H16V9.2H12Z", isLine: true },
	boxes: { path: "M14 2L20 5V11L14 14L8 11V5ZM8 5L14 8L20 5M14 8V14", isLine: true },
	floor: { path: "M2 5H26M2 8H26M2 13H26M14 5V15M11 5L5 15M17 5L23 15", isLine: true },
	hills: { path: "M2 14V10L8 4L13 9L18 6L26 11V14Z" },
	trace: { path: "M2 8H7L10 3L14 13L18 4L20 8H26", isLine: true },
	waves: { path: "M2 6C6 1 10 11 14 6S22 1 26 6M2 12C6 7 10 17 14 12S22 7 26 12", isLine: true },
	ramp: { path: "M4 13H24V11.5H4ZM4 9.5H24V8.5H4ZM4 6H24V5.5H4Z" },
	bars: { path: "M4 2H7V14H4ZM9 2H12V14H9ZM14 2H17V14H14ZM19 2H22V14H19Z" },
	slashes: { path: "M4 14L9 2H12L7 14ZM12 14L17 2H20L15 14Z" },
	stars: { path: "M5 4H7M12 8H14M20 3H22M8 12H10M22 11H24M16 13H18M14 2H15", isLine: true },
	clock: { path: "M4 3H9V13H4ZM12 6H14M12 10H14M17 3V8H22M22 3V13", isLine: true },
	grid: { path: "M6 2V14M11 2V14M17 2V14M22 2V14M4 4H24M4 8H24M4 12H24", isLine: true },
};

/** A picture's own picture in its row, on the pattern's ground, in the color it's lit in. */
export const ScreenPictureSample = ({
	picture: { picture, color },
	colors,
}: {
	picture: Pick<TScanlinesPicture, "picture" | "color">;
	colors: string[];
}) => {
	const { path, isLine } = PATHS[picture];
	const ink = color ?? colors[1] ?? colors[0];

	return (
		<span className={styles.hotspotChip} style={{ background: colors[0] }}>
			<svg className={styles.orbSample} viewBox="0 0 28 16" aria-hidden="true">
				<path
					d={path}
					fill={isLine ? "none" : ink}
					fillRule="evenodd"
					stroke={isLine ? ink : "none"}
				/>
			</svg>
		</span>
	);
};
