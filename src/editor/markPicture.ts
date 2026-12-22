import { PatternSchema } from "#/doc/schema";
import { APP_BRAND_COLOR, APP_CHROME_COLOR } from "#/lib/app";

import { DEFAULT_GRID, type IPatternPicture } from "./patternLink";

/** The mark's three points as `ui/Brand.tsx` draws them, in its box of 20, and their middle. */
const MARK_POINTS = [
	{ id: "left", x: 3.5, y: 15.5 },
	{ id: "top", x: 9, y: 4.5 },
	{ id: "right", x: 16.5, y: 12 },
];
const MARK_MIDDLE = { x: 10, y: 10 };
const MARK_SPAN = 13;

/** How much of the picture's shorter side the mark spans. */
const SHARE = 0.66;

/** Short, as every second of it is more to download. */
const LOOP_SECONDS = 8;

/**
 * The app's mark as a heat map: a hotspot at each of its points and paths of light between them,
 * at any size and shape of picture. It's a pattern like any made on the patterns page, moving by
 * the settings that move those. The About window shows it ready-made: after a change here, run
 * `node scripts/bake-mark.mjs`.
 */
export const markPicture = (width: number, height: number): IPatternPicture => {
	const scale = (Math.min(width, height) * SHARE) / MARK_SPAN;
	const points = MARK_POINTS.map(({ id, x, y }) => ({
		id,
		x: 0.5 + ((x - MARK_MIDDLE.x) * scale) / width,
		y: 0.5 + ((y - MARK_MIDDLE.y) * scale) / height,
		pull: 0.9,
	}));
	const connections = points.map((point, index) => ({
		id: `from-${point.id}`,
		pointIds: [point.id, points[(index + 1) % points.length].id],
		route: "straight",
		pathCount: 30,
		fan: 0.45,
	}));
	const turning = (property: string, turns: number) => ({
		property,
		keys: [
			{ id: `${property}-start`, time: 0, value: 0, ease: "linear" as const },
			{ id: `${property}-end`, time: LOOP_SECONDS, value: turns, ease: "linear" as const },
		],
	});
	return {
		settings: PatternSchema.omit({ box: true }).parse({
			kind: "heatmap",
			variant: "trails",
			seed: 40,
			size: 30,
			count: points.length,
			stray: 0.55,
			height: 0.85,
			lineWidth: 1,
			colors: [APP_CHROME_COLOR, "#0a4a3c", "#12a37c", APP_BRAND_COLOR, "#eafff8"],
			fieldShiftReach: 0.04,
			heat: {
				pathCount: 60,
				bundling: 0.7,
				pulseStrength: 0.75,
				specks: [{ id: "s1", count: 500, twinkle: 0.7 }],
				points,
				connections,
			},
		}),
		grid: DEFAULT_GRID,
		width,
		height,
		motion: {
			duration: LOOP_SECONDS,
			tracks: [turning("flowShift", 1), turning("fieldShift", 1)],
		},
	};
};
