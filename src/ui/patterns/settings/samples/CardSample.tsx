import type { ReactNode } from "react";

import styles from "../PatternSettings.module.css";

interface ICardSampleProps {
	card: { width: number; height: number; ground: "paper" | "ink" | "accent"; colorShift: number };
	colors: string[];
	/** What's drawn on it: `round` is how far out it may go, `over` and `accent` its colors. */
	children: (on: {
		wide: number;
		tall: number;
		round: number;
		over: string;
		accent: string;
	}) => ReactNode;
}

/** A card in its row of the list: as wide and tall as it is, on its ground. */
export const CardSample = ({ card, colors, children }: ICardSampleProps) => {
	const [paper, ink = paper] = colors;
	const accents = colors.length > 2 ? colors.slice(2) : [ink];
	const accent = accents[card.colorShift % accents.length];
	const long = Math.max(card.width, card.height);
	const [wide, tall] = [(card.width / long) * 0.92, (card.height / long) * 0.52];
	const over = card.ground === "ink" ? paper : ink;

	return (
		<span className={styles.hotspotChip} style={{ background: paper }}>
			<svg className={styles.orbSample} viewBox="-1.05 -0.6 2.1 1.2" aria-hidden="true">
				<rect
					x={-wide}
					y={-tall}
					width={wide * 2}
					height={tall * 2}
					fill={{ paper, ink, accent }[card.ground]}
					stroke={over}
					strokeWidth={0.05}
				/>

				{children({
					wide,
					tall,
					round: Math.min(wide, tall) * 0.55,
					over,
					accent: card.ground === "accent" ? over : accent,
				})}
			</svg>
		</span>
	);
};
