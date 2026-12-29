import type { TWireThing } from "#/doc/patterns/wireframe/wireframeSchema";
import {
	THING_SETTINGS,
	thingsAsShown,
	WIRE_SHAPE_NAMES,
} from "#/doc/patterns/wireframe/wireframeSettings";
import { percentOf } from "#/lib/words";

import { BackToAuto } from "../BackToAuto";
import { PlacedRows } from "../Placing";
import { WireSample } from "../samples/WireSample";

import type { IOrbsProps } from "./RidgelineLists";

/** The shapes in a wireframe, as a list, and the settings of the one picked. */
export const WireThings = ({ settings, picture: _picture, ...rest }: IOrbsProps) => {
	const { colors, wireframe } = settings;
	const withThings = (dealsThings: boolean, things: TWireThing[]) =>
		rest.onChange({ wireframe: { ...wireframe, dealsThings, things } });

	return (
		<>
			<PlacedRows
				{...rest}
				keyOf={wireframe.dealsThings ? () => null : rest.keyOf}
				items={thingsAsShown(settings)}
				path="wireframe.things"
				itemSettings={THING_SETTINGS}
				hint="Puts one more shape in the picture."
				nameOf={({ shape }) => WIRE_SHAPE_NAMES[shape]}
				textOf={({ size }) => `${percentOf(size)}%`}
				sampleOf={(thing) => <WireSample thing={thing} colors={colors} />}
				onItemsChange={(things) => withThings(false, things)}
			/>

			{!wireframe.dealsThings && (
				<BackToAuto
					hint="Drops these and lets the seed put shapes in the picture again."
					onClick={() => withThings(true, [])}
				/>
			)}
		</>
	);
};
