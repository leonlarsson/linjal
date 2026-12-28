import type { TGlassLight } from "#/doc/patterns/glassLights/glassLayout";
import { outlineOf, type TGlassShape } from "#/doc/patterns/glassLights/glassShapes";
import { TAU } from "#/lib/math";

import styles from "../PatternSettings.module.css";

interface IGlassLightSampleProps {
	piece: TGlassLight;
	shape: TGlassShape;
	colors: string[];
}

/** How many points an outline this small needs. */
const POINTS = 60;

const pathOf = (shape: TGlassShape, turn: number, radius: number) => {
	const outAt = outlineOf(shape);
	const points = Array.from({ length: POINTS }, (_, i) => {
		const way = (i / POINTS) * TAU;
		const out = outAt(way) * radius;
		const at = way + (turn / 360) * TAU;

		return `${(Math.cos(at) * out).toFixed(3)} ${(Math.sin(at) * out).toFixed(3)}`;
	});

	return `M${points.join("L")}Z`;
};

/** A piece of glass in its row of the list: its rim in the pattern's colors, as large as it is. */
export const GlassLightSample = ({ piece, shape, colors }: IGlassLightSampleProps) => {
	const radius = 0.16 + 0.3 * Math.min(piece.size, 1);
	const lights = colors.length > 1 ? colors.slice(1) : colors;

	return (
		<span className={styles.hotspotChip} style={{ background: colors[0] }}>
			<svg className={styles.orbSample} viewBox="-1.05 -0.6 2.1 1.2" aria-hidden="true">
				{lights.map((color, i) => (
					<path
						key={`${color} ${i.toString()}`}
						d={pathOf(shape, piece.turn, radius - 0.05 * i)}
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
