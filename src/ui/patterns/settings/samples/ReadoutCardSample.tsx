import type { TReadoutCard } from "#/doc/patterns/readouts/readouts";

import styles from "../PatternSettings.module.css";

/** A card in its row of the list: as wide and tall as it is, on its ground, a dial on it. */
export const ReadoutCardSample = ({ card, colors }: { card: TReadoutCard; colors: string[] }) => {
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

				<circle r={round} fill="none" stroke={over} strokeWidth={0.05} />

				<path
					d={`M0 0V${-round}`}
					stroke={card.ground === "accent" ? over : accent}
					strokeWidth={0.1}
				/>
			</svg>
		</span>
	);
};
