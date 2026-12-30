import type { TMidCenturyCut, TMidCenturyPiece } from "#/doc/patterns/midCentury/midCenturySchema";
import {
	MID_CENTURY_CUT_SETTINGS,
	MID_CENTURY_PIECE_SETTINGS,
	midCenturyCutsAt,
	midCenturyPiecesAt,
	PIECE_SHAPE_NAMES,
} from "#/doc/patterns/midCentury/midCenturySettings";
import { percentOf } from "#/lib/words";

import { BackToAuto } from "../BackToAuto";
import { PlacedRows } from "../Placing";
import { MidCenturyCutSample, MidCenturyPieceSample } from "../samples/MidCenturySamples";

import type { IOrbsProps } from "./RidgelineLists";

/** The shapes of Mid-century, the last one in front, and the settings of the one picked. */
export const MidCenturyPieces = ({ settings, picture, ...rest }: IOrbsProps) => {
	const { colors, midCentury } = settings;
	const withPieces = (dealsPieces: boolean, pieces: TMidCenturyPiece[]) =>
		rest.onChange({ midCentury: { ...midCentury, dealsPieces, pieces } });

	return (
		<>
			<PlacedRows
				{...rest}
				// The seed's own can't be keyframed: they're no settings until one is changed.
				keyOf={midCentury.dealsPieces ? () => null : rest.keyOf}
				items={midCenturyPiecesAt(settings, picture)}
				path="midCentury.pieces"
				itemSettings={MID_CENTURY_PIECE_SETTINGS}
				hint="Puts one more shape in the picture, in front of the others."
				nameOf={({ shape }) => PIECE_SHAPE_NAMES[shape]}
				textOf={({ size }) => `${percentOf(size)}%`}
				sampleOf={(piece) => <MidCenturyPieceSample piece={piece} colors={colors} />}
				onItemsChange={(pieces) => withPieces(false, pieces)}
			/>

			{!midCentury.dealsPieces && (
				<BackToAuto
					hint="Drops these and lets the seed compose the shapes again."
					onClick={() => withPieces(true, [])}
				/>
			)}
		</>
	);
};

/** The straight lines where the color behind changes, and the settings of the one picked. */
export const MidCenturyCuts = ({ settings, picture, ...rest }: IOrbsProps) => {
	const { colors, midCentury } = settings;
	const withCuts = (dealsCuts: boolean, cuts: TMidCenturyCut[]) =>
		rest.onChange({ midCentury: { ...midCentury, dealsCuts, cuts } });

	return (
		<>
			<PlacedRows
				{...rest}
				keyOf={midCentury.dealsCuts ? () => null : rest.keyOf}
				items={midCenturyCutsAt(settings, picture)}
				path="midCentury.cuts"
				itemSettings={MID_CENTURY_CUT_SETTINGS}
				hint="Puts a straight line across the picture, with another color past it."
				nameOf={() => "Cut"}
				textOf={({ turn }) => `${Math.round(turn)}°`}
				sampleOf={(cut) => <MidCenturyCutSample cut={cut} colors={colors} />}
				onItemsChange={(cuts) => withCuts(false, cuts)}
			/>

			{!midCentury.dealsCuts && (
				<BackToAuto
					hint="Drops these and lets the seed cut the picture again."
					onClick={() => withCuts(true, [])}
				/>
			)}
		</>
	);
};
