import type { TFigureCard } from "#/doc/patterns/figures/figures";

import styles from "../PatternSettings.module.css";

/** A card in its row of the list: as wide and tall as it is, on its ground, a ring and a word on it. */
export const FigureCardSample = ({ card, colors }: { card: TFigureCard; colors: string[] }) => {
	const [paper, ink = paper] = colors;
	const accents = colors.length > 2 ? colors.slice(2) : [ink];
	const accent = accents[card.colorShift % accents.length];
	const long = Math.max(card.width, card.height);
	const [wide, tall] = [(card.width / long) * 0.92, (card.height / long) * 0.52];
	const ground = { paper, ink, accent }[card.ground];
	const over = card.ground === "ink" ? paper : ink;
	const round = Math.min(wide, tall) * 0.55;

	return (
		<span className={styles.hotspotChip} style={{ background: paper }}>
			<svg className={styles.orbSample} viewBox="-1.05 -0.6 2.1 1.2" aria-hidden="true">
				<rect
					x={-wide}
					y={-tall}
					width={wide * 2}
					height={tall * 2}
					fill={ground}
					stroke={over}
					strokeWidth={0.05}
				/>

				<circle
					cy={-tall * 0.2}
					r={round}
					fill="none"
					stroke={card.ground === "accent" ? over : accent}
					strokeWidth={0.12}
				/>

				<path d={`M${-wide * 0.7} ${tall * 0.72}H${wide * 0.1}`} stroke={over} strokeWidth={0.13} />
			</svg>
		</span>
	);
};
