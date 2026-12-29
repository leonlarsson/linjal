import type { TFilling, TFillingKind, TFold } from "#/doc/patterns/folded/foldedSchema";

import styles from "../PatternSettings.module.css";

const FOLDS: Record<TFold, string> = {
	zigzag:
		"M4 5L10 8L13 3L20 7L24 4M4 12L10 15L13 10L20 14L24 11M4 5V12M10 8V15M13 3V10M20 7V14M24 4V11",
	ring: "M6 5L14 2L22 5L14 8ZM6 5V11L14 14L22 11V5M14 8V14",
	spiral: "M14 9C16 9 17 7 14 6C9 5 7 10 13 12C21 14 25 8 21 5C17 2 10 2 6 4",
	fan: "M14 9L4 5V11L14 15ZM14 9L24 5V11L14 15M14 9L14 2",
	wave: "M3 5C7 0 9 0 13 5S20 10 25 5M3 11C7 6 9 6 13 11S20 16 25 11M3 5V11M25 5V11",
};

const FILLINGS: Record<TFillingKind, string> = {
	none: "",
	uprights: "M9 3V13M12 3V13M15 3V13M18 3V13",
	levels: "M6 5.5H22M6 8H22M6 10.5H22",
	grid: "M10 3V13M14 3V13M18 3V13M6 6.3H22M6 9.6H22",
	diagonals: "M6 9L12 3M6 13L16 3M10 13L20 3M14 13L22 5M18 13L22 9",
	fan: "M6 13L22 10M6 13L22 6M6 13L20 3M6 13L13 3M6 13L8 3",
	arches: "M8 13V10A6 6 0 0 1 20 10V13M11 13V10A3 3 0 0 1 17 10V13",
	dots: "M10 6H10.1M14 6H14.1M18 6H18.1M10 10H10.1M14 10H14.1M18 10H18.1",
};

interface ILineSampleProps {
	path: string;
	ground: string;
	color: string;
	isDotted?: boolean;
}

const LineSample = ({ path, ground, color, isDotted = false }: ILineSampleProps) => (
	<span className={styles.hotspotChip} style={{ background: ground }}>
		<svg className={styles.orbSample} viewBox="0 0 28 16" aria-hidden="true">
			<path
				d={path}
				fill="none"
				stroke={color}
				strokeWidth={isDotted ? 2 : 1}
				strokeLinecap="round"
			/>
		</svg>
	</span>
);

export const FoldSample = ({ fold, colors }: { fold: TFold; colors: string[] }) => (
	<LineSample path={FOLDS[fold]} ground={colors[0]} color={colors[1] ?? colors[0]} />
);

export const FillingSample = ({ filling, colors }: { filling: TFilling; colors: string[] }) => (
	<LineSample
		path={`${FILLINGS[filling.kind]}M6 3H22V13H6Z`}
		ground={colors[0]}
		color={
			colors[1 + (Math.max(filling.colorNumber - 2, 0) % Math.max(colors.length - 1, 1))] ??
			colors[0]
		}
		isDotted={filling.kind === "dots"}
	/>
);
