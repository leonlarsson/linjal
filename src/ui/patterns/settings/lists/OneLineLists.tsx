import {
	COMPANION_SETTINGS,
	companionListOf,
	companionNameOf,
	lineShapeNameOf,
	lineShapeSettingsOf,
	type TLineCompanion,
	type TLineShape,
} from "#/doc/patterns/oneLine/oneLineSettings";
import { markColorsOf } from "#/doc/patterns/shared/parts";

import { PlacedRows } from "../Placing";
import { inPercent } from "../sharedWords";

import { type IOrbsProps } from "./RidgelineLists";

import styles from "../PatternSettings.module.css";

/** What each shape in a line looks like, small. */
const LINE_SHAPE_PATHS: Record<TLineShape["shape"], string> = {
	heart: "M14 14L8.6 8.4A3.2 3.2 0 0 1 14 4.6A3.2 3.2 0 0 1 19.4 8.4Z",
	star: "M14 1.5L15.6 6H20.4L16.5 8.8L18 13.4L14 10.6L10 13.4L11.5 8.8L7.6 6H12.4Z",
	ball: "M20 8A6 6 0 1 1 8 8A6 6 0 1 1 20 8M10.5 7A4 4 0 0 1 13.5 4.4",
	disc: "M20 8A6 6 0 1 1 8 8A6 6 0 1 1 20 8",
	ring: "M20 8A6 6 0 1 1 8 8A6 6 0 1 1 20 8M16.8 8A2.8 2.8 0 1 1 11.2 8A2.8 2.8 0 1 1 16.8 8",
	moon: "M17 2.6A6 6 0 1 0 19.6 10.4A5 5 0 0 1 17 2.6",
	band: "M0 5H28M0 11H28",
	hills: "M0 10C4 10 5 4 9.5 4S15 10 18 10S23 6 28 6",
};

/** The lines beside a line, small: the first one's middle, sides, shadow, or its way ahead. */
const COMPANION_PATHS: Record<TLineCompanion["style"], string> = {
	inline: "M0 3H28M0 8H28M0 13H28",
	casing: "M0 2H28M0 5H28M0 11H28M0 14H28",
	shadow: "M0 4H28M0 9H28M4 13H28",
	track: "M0 8H14M17 8H19M22 8H24M27 8H28",
};

interface ILineSampleProps {
	path: string;
	colors: string[];
	/** What it's drawn in, where that isn't the first color. */
	ink?: string;
}

export const LineSample = ({ path, colors, ink = markColorsOf(colors)[0] }: ILineSampleProps) => (
	<span className={styles.hotspotChip} style={{ background: colors[0] }}>
		<svg className={styles.orbSample} viewBox="0 0 28 16" aria-hidden="true">
			<path d={path} fill="none" stroke={ink} strokeLinejoin="round" />
		</svg>
	</span>
);

/** The shapes in a line, as a list, and the settings of the one picked. */
export const LineShapes = ({ settings, ...rest }: IOrbsProps) => {
	const { colors, oneLine } = settings;

	return (
		<PlacedRows
			{...rest}
			items={oneLine.focuses}
			path="oneLine.focuses"
			itemSettings={lineShapeSettingsOf(settings)}
			hint="Draws a shape with the line, which never breaks: it runs finer and thicker there."
			nameOf={lineShapeNameOf}
			textOf={({ shape, size }) =>
				shape === "hills"
					? "all over"
					: `${inPercent(size)}% ${shape === "band" ? "wide" : "large"}`
			}
			sampleOf={({ shape }) => <LineSample path={LINE_SHAPE_PATHS[shape]} colors={colors} />}
			onItemsChange={(focuses) => rest.onChange({ oneLine: { ...oneLine, focuses } })}
		/>
	);
};

/** The lines beside One line's, as a list, and the settings of the one picked. */
export const LinesBeside = ({
	settings,
	...rest
}: Pick<IOrbsProps, "settings" | "keyOf" | "onChange">) => {
	const { colors, oneLine } = settings;

	return (
		<PlacedRows
			{...rest}
			list={companionListOf(settings)}
			items={oneLine.companions}
			path="oneLine.companions"
			itemSettings={COMPANION_SETTINGS}
			hint="Another line that keeps to this one all the way. A casing with an inline in it looks like a road."
			nameOf={companionNameOf}
			textOf={({ width, strength }) =>
				`${inPercent(width)}% wide${strength < 1 ? `, ${inPercent(strength)}% strong` : ""}`
			}
			sampleOf={({ style }) => <LineSample path={COMPANION_PATHS[style]} colors={colors} />}
			onItemsChange={(companions) => rest.onChange({ oneLine: { ...oneLine, companions } })}
		/>
	);
};
