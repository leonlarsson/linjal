import { speciesNamed, type TSpecies } from "#/doc/patterns/botanical/botanicalLooks";
import {
	PLANT_SETTINGS,
	plantNameOf,
	SPECIES_SETTINGS,
	speciesListOf,
	speciesNameOf,
} from "#/doc/patterns/botanical/botanicalSettings";
import { inksOf } from "#/doc/patterns/botanical/plantInks";

import { PlacedRows } from "../Placing";
import { inPercent } from "../sharedWords";

import type { IOrbsProps } from "./RidgelineLists";

import styles from "../PatternSettings.module.css";

/** What a species looks like, small: a sprig in its leaves' color, with its flower's. */
const SpeciesSample = ({ species, colors }: { species: TSpecies; colors: string[] }) => {
	const { of: colorOf } = inksOf({ colors });
	const petals = species.flowers[0]?.petals[0]?.colorNumber ?? species.berries[0]?.colorNumber;

	return (
		<span className={styles.hotspotChip} style={{ background: colors[0] }}>
			<svg className={styles.orbSample} viewBox="0 0 28 16" aria-hidden="true">
				<path
					d="M2 13C9 13 14 11 19 6M8 12.6C7 8 9 5 12 4C13 8 11 11 8 12.6ZM13 10.6C16 13.6 19 14 22 12C19 9 16 9 13 10.6Z"
					fill={colorOf(species.leaves[0]?.colorNumber ?? 1)}
					stroke={colorOf(species.stemColorNumber)}
				/>

				{petals && <circle cx="21" cy="5" r="3.4" fill={colorOf(petals)} />}
			</svg>
		</span>
	);
};

/** What a Botanical is grown from, as a list, and the settings of the one picked. */
export const SpeciesRows = ({
	settings,
	isFolded,
	...rest
}: Pick<IOrbsProps, "settings" | "keyOf" | "onChange" | "isFolded">) => {
	const { colors, botanical } = settings;
	const { species } = botanical;

	return (
		<PlacedRows
			{...rest}
			isFolded={isFolded}
			list={speciesListOf(settings)}
			items={species}
			path="botanical.species"
			itemSettings={SPECIES_SETTINGS}
			hint="One more plant that grows here, among the others."
			nameOf={speciesNameOf}
			// All as often as each other, there's nothing to say about it.
			textOf={({ share }) =>
				species.some((one) => one.share !== share) ? `${inPercent(share)}%` : ""
			}
			sampleOf={(one) => <SpeciesSample species={one} colors={colors} />}
			onItemsChange={(next) =>
				rest.onChange({
					botanical: {
						...botanical,
						// Another plant brings its own leaves and flowers, and keeps its share and colors' place.
						species: next.map((one, i) =>
							one.plantName && one.plantName !== species[i]?.plantName
								? { ...speciesNamed(one.plantName, one.id, i), share: one.share }
								: one,
						),
					},
				})
			}
		/>
	);
};

/** The plants put on the picture by hand, as a list, and the settings of the one picked. */
export const Plants = ({ settings, ...rest }: IOrbsProps) => {
	const { colors, botanical } = settings;
	const { plants, species } = botanical;

	return (
		<PlacedRows
			{...rest}
			items={plants}
			path="botanical.plants"
			itemSettings={PLANT_SETTINGS}
			hint="Roots one plant where you want it. The rest grows round it."
			nameOf={(one) => plantNameOf(botanical, one)}
			textOf={({ sizeScale }) => `${inPercent(sizeScale)}% large`}
			sampleOf={({ speciesId }) => (
				<SpeciesSample
					species={species.find(({ id }) => id === speciesId) ?? species[0]}
					colors={colors}
				/>
			)}
			onItemsChange={(next) => rest.onChange({ botanical: { ...botanical, plants: next } })}
		/>
	);
};
