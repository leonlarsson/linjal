import type { THole } from "#/doc/patterns/blackHole/blackHoleSchema";
import { HOLE_SETTINGS } from "#/doc/patterns/blackHole/blackHoleSettings";
import { holesIn } from "#/doc/patterns/blackHole/holes";
import { percentOf } from "#/lib/words";

import { BackToAuto } from "../BackToAuto";
import { PlacedRows } from "../Placing";
import { BlackHoleSample } from "../samples/BlackHoleSample";

import type { IOrbsProps } from "./RidgelineLists";

/** The black holes of a picture, as a list, and the settings of the one picked. */
export const BlackHoles = ({ settings, picture: _picture, ...rest }: IOrbsProps) => {
	const { colors, blackHole } = settings;
	const withHoles = (dealsHoles: boolean, holes: THole[]) =>
		rest.onChange({ blackHole: { ...blackHole, dealsHoles, holes } });

	return (
		<>
			<PlacedRows
				{...rest}
				keyOf={blackHole.dealsHoles ? () => null : rest.keyOf}
				items={holesIn(settings)}
				path="blackHole.holes"
				itemSettings={HOLE_SETTINGS}
				hint="Puts one more black hole in the picture."
				nameOf={() => "Black hole"}
				textOf={({ size, light }) => `${percentOf(size)}% wide${light === 0 ? ", no disk" : ""}`}
				sampleOf={(hole) => <BlackHoleSample {...hole} colors={colors} />}
				onItemsChange={(holes) => withHoles(false, holes)}
			/>

			{!blackHole.dealsHoles && (
				<BackToAuto
					hint="Drops these and lets the seed put black holes in the picture again."
					onClick={() => withHoles(true, [])}
				/>
			)}
		</>
	);
};
