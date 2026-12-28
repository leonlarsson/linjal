import type { TReadoutCard } from "#/doc/patterns/readouts/readouts";

import { CardSample } from "./CardSample";

/** A card of Readouts in its row of the list, a dial on it. */
export const ReadoutCardSample = ({ card, colors }: { card: TReadoutCard; colors: string[] }) => (
	<CardSample card={card} colors={colors}>
		{({ round, over, accent }) => (
			<>
				<circle r={round} fill="none" stroke={over} strokeWidth={0.05} />

				<path d={`M0 0V${-round}`} stroke={accent} strokeWidth={0.1} />
			</>
		)}
	</CardSample>
);
