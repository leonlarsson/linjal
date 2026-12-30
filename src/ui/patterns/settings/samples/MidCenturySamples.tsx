import type { TMidCenturyCut, TMidCenturyPiece } from "#/doc/patterns/midCentury/midCenturySchema";
import { curvesOf, outlineOf } from "#/doc/patterns/midCentury/pieceOutlines";

import styles from "../PatternSettings.module.css";

/** Which color a sample is in: its own if it has one, else the pattern's second. */
const colorIn = (colors: string[], colorNumber: number) =>
	colors[(colorNumber || 2) - 1] ?? colors.at(-1) ?? "currentColor";

interface IMidCenturyPieceSampleProps {
	piece: TMidCenturyPiece;
	colors: string[];
}

/** A shape in its row of the list, turned as it is. */
export const MidCenturyPieceSample = ({ piece, colors }: IMidCenturyPieceSampleProps) => {
	const isWide = piece.shape === "ribbon" || piece.shape === "hill";
	const outline = outlineOf({
		piece: { ...piece, proportion: isWide ? piece.proportion / 4 : piece.proportion },
		size: isWide ? 0.4 : 0.96 / Math.max(piece.proportion, 1),
		share: 1,
		rolls: [0.2, 0.5, 0.8],
		phase: 0,
		diagonal: 2,
	});
	const curves = curvesOf(outline, (place) => place, false);
	const path = `M${curves[0][0].join(" ")}${curves
		.map(([, ...rest]) => `C${rest.map((place) => place.join(" ")).join(" ")}`)
		.join("")}Z`;

	return (
		<span className={styles.hotspotChip} style={{ background: colors[0] }}>
			<svg className={styles.orbSample} viewBox="-1.05 -0.6 2.1 1.2" aria-hidden="true">
				<path
					d={path}
					fill={colorIn(colors, piece.colorNumber)}
					transform={`rotate(${piece.turn})`}
				/>
			</svg>
		</span>
	);
};

interface IMidCenturyCutSampleProps {
	cut: TMidCenturyCut;
	colors: string[];
}

export const MidCenturyCutSample = ({ cut, colors }: IMidCenturyCutSampleProps) => (
	<span className={styles.hotspotChip} style={{ background: colors[0] }}>
		<svg className={styles.orbSample} viewBox="-1.05 -0.6 2.1 1.2" aria-hidden="true">
			<rect
				width={4}
				height={8}
				y={-4}
				fill={colorIn(colors, cut.colorNumber)}
				transform={`rotate(${cut.turn})`}
			/>
		</svg>
	</span>
);
