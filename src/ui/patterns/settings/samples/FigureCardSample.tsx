import type { TFigureCard } from "#/doc/patterns/figures/figures";

import { CardSample } from "./CardSample";

/** A card of Figures in its row of the list, a ring and a word on it. */
export const FigureCardSample = ({ card, colors }: { card: TFigureCard; colors: string[] }) => (
	<CardSample card={card} colors={colors}>
		{({ wide, tall, round, over, accent }) => (
			<>
				<circle cy={-tall * 0.2} r={round} fill="none" stroke={accent} strokeWidth={0.12} />

				<path d={`M${-wide * 0.7} ${tall * 0.72}H${wide * 0.1}`} stroke={over} strokeWidth={0.13} />
			</>
		)}
	</CardSample>
);
