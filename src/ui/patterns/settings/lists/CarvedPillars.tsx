import { PILLAR_NAMES, pillarsOf } from "#/doc/patterns/carved/carvedPillars";
import type { TCarvedPillar } from "#/doc/patterns/carved/carvedSchema";
import { CARVED_PILLAR_SETTINGS } from "#/doc/patterns/carved/carvedSettings";
import { percentOf } from "#/lib/words";

import { BackToAuto } from "../BackToAuto";
import { PlacedRows } from "../Placing";
import { CarvedPillarSample } from "../samples/CarvedPillarSample";

import type { IOrbsProps } from "./RidgelineLists";

/** What stands in a Carved, as a list, and the settings of the one picked. */
export const CarvedPillars = ({ settings, picture: _picture, ...rest }: IOrbsProps) => {
	const { colors, carved } = settings;
	const withPillars = (dealsPillars: boolean, pillars: TCarvedPillar[]) =>
		rest.onChange({ carved: { ...carved, dealsPillars, pillars } });

	return (
		<>
			<PlacedRows
				{...rest}
				keyOf={carved.dealsPillars ? () => null : rest.keyOf}
				items={pillarsOf(settings)}
				path="carved.pillars"
				itemSettings={CARVED_PILLAR_SETTINGS}
				hint="Puts one more pillar in the picture."
				nameOf={({ kind }) => PILLAR_NAMES[kind]}
				textOf={({ size }) => `${percentOf(size)}% wide`}
				sampleOf={(pillar) => <CarvedPillarSample {...pillar} colors={colors} />}
				onItemsChange={(pillars) => withPillars(false, pillars)}
			/>

			{!carved.dealsPillars && (
				<BackToAuto
					hint="Drops these and lets the seed put pillars in the picture again."
					onClick={() => withPillars(true, [])}
				/>
			)}
		</>
	);
};
